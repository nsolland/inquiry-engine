import {digest} from './engine.mjs';
import {assessInformation} from './inquiry-value.mjs';
import {validateMechanism,nominateEffects,challengeEffects} from './structural.mjs';
const seal=x=>({...x,digest:digest(x)});
const branches=[
 {id:'learning',modes:['fixed','learn'],accuracy:.85,cost:1},
 {id:'awareness',modes:['learn','discover'],accuracy:.80,cost:1.5},
 {id:'invention',modes:['learn','invent'],open:true}
];
export function allocateBranch(counts,round,policy){
 if(round%3===1)return {id:'invention',reason:'PROTECTED_OPEN_EXPLORATION',assessments:[]};
 const assessments=branches.filter(b=>!b.open).map(b=>{
  const c=policy==='fixed'?{success:0,failure:0}:counts[b.id]??{success:0,failure:0};
  const p=(1+c.success)/(2+c.success+c.failure);
  const assessment=assessInformation({states:['useful','not_useful'],prior:[p,1-p],utilities:{pursue:[10,-10],defer:[-10,10]},signals:['positive','negative'],likelihoods:[[b.accuracy,1-b.accuracy],[1-b.accuracy,b.accuracy]],deadlineMinutes:10,observationMinutes:1,observationCost:b.cost});
  return {id:b.id,prior:p,netEvsi:assessment.netEvsi,choice:assessment.choice,source:'Beta(1,1) plus observed binary branch outcomes; stipulated likelihoods, cost and utility'};
 }).sort((a,b)=>b.netEvsi-a.netEvsi||a.id.localeCompare(b.id));
 const chosen=assessments.find(x=>x.choice==='INVESTIGATE');return {id:chosen?.id??'invention',reason:chosen?'POSITIVE_NET_EVSI':'UNPRICED_EXPLORATION_FALLBACK',assessments};
}
export function reviseMechanism(root,previous,validation,round){
 const candidate=structuredClone(root);
 if(candidate.state.length>=4||candidate.state.some(s=>s.name==='inquiry_feedback'))throw Error('No state capacity for feedback');
 const failures=validation.filter(x=>!x.pass).length;
 const adverse=validation.some(x=>x.pass&&((x.metric.startsWith('projectSuccess:')&&x.holdout.effect<0)||(x.metric.startsWith('blocked:')&&x.holdout.effect>0)));
 // Negative or nonreplicating evidence motivates a competing friction-sensitive rule; otherwise test success feedback.
 const source=adverse||failures>0?'previous_blocked':'previous_success';
 const memory=round%2===0?.6:.8;
 candidate.state.push({name:'inquiry_feedback',initial:.5,update:['add',['mul',memory,'inquiry_feedback'],['mul',(1-memory)/4,source]]});
 for(const key of Object.keys(candidate.effects))candidate.effects[key]=['mul',candidate.effects[key],['add',.5,['mul',.5,'inquiry_feedback']]];
 const m=validateMechanism(candidate);
 return {mechanism:m,parentDigest:digest(previous),digest:digest(m),source,reason:adverse?'ADVERSE_REPLICATED_EFFECT':failures?'FAILED_REPLICATION':'ALTERNATIVE_SUCCESS_FEEDBACK',failedNominations:failures,status:'PROPOSED_NOT_VERIFIED'};
}
export async function runContinuousInquiry({adapter,mechanism,policy='adaptive',seedSets,onEvent=()=>{},maxRuns=40}){
 if(!['fixed','adaptive'].includes(policy)||!adapter?.id||typeof adapter.simulate!=='function'||!Array.isArray(adapter.metrics)||!Array.isArray(seedSets)||seedSets.length<2||seedSets.length>6)throw Error('Invalid continuous config');
 const seeds=seedSets.flatMap(s=>[...s.discovery,...s.holdout]);if(seedSets.some(s=>s.discovery.length<2||s.holdout.length<2)||seeds.some(s=>!Number.isSafeInteger(s))||new Set(seeds).size!==seeds.length)throw Error('Require disjoint seed sets');
 const budget=seedSets.reduce((n,s,i)=>n+(i?3:2)*(s.discovery.length+s.holdout.length),0);if(!Number.isInteger(maxRuns)||budget>maxRuns||maxRuns>100)throw Error('Budget exceeded');
 const root=validateMechanism(mechanism);let current=root,parent=null,proposal=null,runs=0;const rounds=[],events=[],counts={},families=new Set();
 const emit=async(type,data)=>{const e=seal({index:events.length,type,data:structuredClone(data),previous:events.at(-1)?.digest??null});events.push(e);await onEvent(structuredClone(e));};
 const simulate=async(seed,m,mode,role)=>{runs++;const r=await adapter.simulate(seed,m,mode);if(r.seed!==seed||r.mode!==mode||Object.keys(r.metrics).sort().join('|')!==[...adapter.metrics].sort().join('|')||Object.values(r.metrics).some(x=>!Number.isFinite(x)))throw Error('Invalid observation');const compact={seed,mode,role,mechanismDigest:digest(m),metrics:r.metrics,game:r.game??null,trajectoryHash:r.trajectoryHash,gameTraceDigest:digest(r.gameTrace??[]),generatedActions:(r.gameTrace??[]).flatMap(x=>x.choices.flatMap(c=>c.discovered)).filter(x=>x.reason==='COMPOSED_FROM_REALIZED_ACTIONS')};await emit('OBSERVATION',compact);return compact;};
 const pairs=async(ss,b)=>{const outcomes=[];for(const seed of ss){const a=await simulate(seed,current,b.modes[0],'control'),v=await simulate(seed,current,b.modes[1],'variant'),p=parent?await simulate(seed,parent,b.modes[1],'parent_rule'):null;outcomes.push({seed,baseline:a.metrics,variant:v.metrics,observations:[a,v,...(p?[p]:[])],ruleContrast:p?{seed,baseline:p.metrics,variant:v.metrics}:null});}return outcomes;};
 await emit('START',{adapterId:adapter.id,policy,seedSets,budget,rootDigest:digest(root),assumption:'Branch utility/likelihood/cost stipulated; empirical binary updates are heuristic across changing mechanisms.'});
 try{for(let i=0;i<seedSets.length;i++){
 const allocation=allocateBranch(counts,i,policy),branch=branches.find(b=>b.id===allocation.id),s=seedSets[i];await emit('ROUND_FROZEN',{round:i,allocation,mechanism:current,mechanismDigest:digest(current),proposal,counts,seedSet:s});
 const discovery=await pairs(s.discovery,branch),nominations=nominateEffects(discovery),ruleNominations=parent?nominateEffects(discovery.map(x=>x.ruleContrast)):[];
 await emit('HYPOTHESES_FROZEN',{round:i,nominations,ruleNominations});
 const holdout=await pairs(s.holdout,branch),validation=challengeEffects(nominations,holdout),ruleValidation=parent?challengeEffects(ruleNominations,holdout.map(x=>x.ruleContrast)):[];
 const replicatedFamilies=[...new Set(validation.filter(x=>x.pass).map(x=>x.metric.split(':')[0]))],novelFamilies=replicatedFamilies.filter(x=>!families.has(x));for(const x of replicatedFamilies)families.add(x);
 const c=counts[branch.id]??{success:0,failure:0};c[novelFamilies.length?'success':'failure']++;counts[branch.id]=c;
 await emit('VALIDATION',{round:i,validation,ruleValidation,replicatedFamilies,novelFamilies,counts});
 rounds.push({round:i,allocation,mechanism:current,proposal,discovery,nominations,holdout,validation,ruleNominations,ruleValidation,replicatedFamilies,novelFamilies});
 if(i+1<seedSets.length){proposal=reviseMechanism(root,current,[...validation,...ruleValidation],i);parent=current;current=proposal.mechanism;await emit('RULE_REVISED',proposal);}
 }}catch(e){await emit('FAILED',{error:String(e)});return seal({schemaVersion:'continuous-inquiry.v1',status:'FAILED_INCOMPLETE',policy,rounds,events,runs,counts,externalValidation:'NOT_PERFORMED'});}
 return seal({schemaVersion:'continuous-inquiry.v1',status:'COMPLETED',policy,rounds,events,runs,counts,distinctMetricFamilies:[...families],externalValidation:'NOT_PERFORMED'});
}
