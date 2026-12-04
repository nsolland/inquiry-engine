import {digest} from './engine.mjs';
import {assessInformation} from './inquiry-value.mjs';
import {validateMechanism,nominateEffects,challengeEffects} from './structural.mjs';
const seal=x=>({...x,digest:digest(x)});
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
// Functional inverse: information -> new executable decision alternatives, not a mathematical inverse of EVSI.
export function invertInformation({mechanism,observations,known=[],limit=2}){
 const root=validateMechanism(mechanism);
 if(!Array.isArray(observations)||!observations.length||!Number.isInteger(limit)||limit<1||limit>3)throw Error('Invalid inversion input');
 const valid=observations.filter(x=>x.pass===true&&typeof x.metric==='string'&&Number.isFinite(x.holdout?.effect)&&Math.abs(x.holdout.effect)>1e-9);
 const knownSet=new Set(known.map(x=>digest(validateMechanism(x))));
 // Adapter-specific causal hooks; mappings are hypotheses, not identified causes.
 const mappings={output:['effort','acceptance','success'],projectSuccess:['success','effort','acceptance'],blocked:['acceptance','effort','success'],treasury:['effort','success','acceptance'],coverage:['effort','acceptance','success'],trust:['acceptance','success','effort']};
 const candidates=[];
 for(const o of valid){
  const family=o.metric.split(':')[0];const hooks=mappings[family]??Object.keys(root.effects);
  for(const hook of hooks){
   if(root.effects[hook]===0)continue;
   const m=structuredClone(root);m.effects[hook]=0;validateMechanism(m);const hash=digest(m);
   if(hash===digest(root)||knownSet.has(hash))continue;
   knownSet.add(hash);candidates.push({id:'isolate_'+hook,mechanism:m,mechanismDigest:hash,parentDigest:digest(root),question:'Does removing '+hook+' change the observed '+family+' relationship?',sourceMetric:o.metric,sourceEffect:o.holdout.effect,sourceObservationDigest:digest(o),status:'UNPRICED_HYPOTHESIS',prior:null,utility:null});
   if(candidates.length===limit)return seal({schemaVersion:'inverse-information.v1',observationDigest:digest(observations),candidates});
  }
 }
 return seal({schemaVersion:'inverse-information.v1',observationDigest:digest(observations),candidates});
}
// Once a utility model actually exists, the same forward function evaluates an expanded action set.
export function assessExpandedSpace({scenario,newUtilities}){
 if(!newUtilities||typeof newUtilities!=='object'||Array.isArray(newUtilities)||Object.keys(newUtilities).some(k=>Object.hasOwn(scenario.utilities,k)||k==='ABSTAIN'))throw Error('New action names required');
 const before=assessInformation(scenario),after=assessInformation({...scenario,utilities:{...scenario.utilities,...newUtilities}});
 return {before,after,actionExpansionValue:after.immediateExpectedUtility-before.immediateExpectedUtility,changeInGrossEvsi:after.grossEvsi-before.grossEvsi,status:'CONDITIONAL_ON_DECLARED_UTILITIES'};
}
export async function runInverseInquiry({adapter,mechanism,seedSets,onEvent=()=>{},maxRuns=32}){
 if(!adapter?.id||typeof adapter.simulate!=='function'||!Array.isArray(adapter.metrics)||!seedSets)throw Error('Invalid adapter');
 const root=validateMechanism(mechanism),all=[...seedSets.initialDiscovery,...seedSets.initialHoldout,...seedSets.discovery,...seedSets.holdout];
 if(Object.values(seedSets).some(s=>!Array.isArray(s)||s.length<2)||all.some(s=>!Number.isSafeInteger(s))||new Set(all).size!==all.length)throw Error('Invalid disjoint seeds');
 const planned=2*(seedSets.initialDiscovery.length+seedSets.initialHoldout.length)+5*(seedSets.discovery.length+seedSets.holdout.length);
 if(!Number.isInteger(maxRuns)||planned>maxRuns||maxRuns>100)throw Error('Budget exceeded');
 const events=[],rounds=[],cache=new Map();let runs=0;
 const emit=async(type,data)=>{const e=seal({index:events.length,type,data:structuredClone(data),previous:events.at(-1)?.digest??null});events.push(e);await onEvent(structuredClone(e));};
 const run=async(seed,m,mode)=>{const key=digest({seed,m,mode});if(cache.has(key))return cache.get(key);runs++;const x=await adapter.simulate(seed,m,mode);if(x.seed!==seed||x.mode!==mode||Object.keys(x.metrics).sort().join('|')!==[...adapter.metrics].sort().join('|')||Object.values(x.metrics).some(v=>!Number.isFinite(v)))throw Error('Invalid simulator observation');const row={seed,mode,mechanismDigest:digest(m),metrics:x.metrics,trajectoryHash:x.trajectoryHash,traceDigest:digest(x.trace??[])};cache.set(key,row);await emit('OBSERVATION',row);return row;};
 const pairs=async(seeds,c)=>{const out=[];for(const seed of seeds){const a=await run(seed,root,'learn'),b=await run(seed,c.mechanism,c.mode);out.push({seed,baseline:a.metrics,variant:b.metrics,control:a,alternative:b});}return out;};
 await emit('START',{adapterId:adapter.id,seedSets,planned,rootDigest:digest(root)});
 try{
 const initial=async seeds=>{const out=[];for(const seed of seeds){const a=await run(seed,root,'fixed'),b=await run(seed,root,'learn');out.push({seed,baseline:a.metrics,variant:b.metrics,control:a,alternative:b});}return out;};
 const d=await initial(seedSets.initialDiscovery),n=nominateEffects(d);await emit('INITIAL_HYPOTHESES_FROZEN',n);const h=await initial(seedSets.initialHoldout),v=challengeEffects(n,h);await emit('INITIAL_VALIDATION',v);
 const inversion=invertInformation({mechanism:root,observations:v,limit:2});await emit('DECISION_SPACE_EXPANDED',inversion);
 if(inversion.candidates.length!==2)throw Error('Insufficient observation-grounded candidates; no imputation');
 const fixed=[{id:'discover',mechanism:root,mode:'discover'},{id:'invent',mechanism:root,mode:'invent'}];
 const expanded=inversion.candidates.map(c=>({...c,mode:'learn'}));await emit('FOLLOWUP_FROZEN',{fixed,expanded});
 for(const [policy,candidates] of [['fixed',fixed],['inverse',expanded]]){
  const discovery=[];for(const c of candidates){const p=await pairs(seedSets.discovery,c);discovery.push({candidate:c,pairs:p,nominations:nominateEffects(p)});}
  await emit('FOLLOWUP_HYPOTHESES_FROZEN',{policy,nominations:discovery.map(x=>({id:x.candidate.id,nominations:x.nominations}))});
  const results=[];for(const x of discovery){const holdout=await pairs(seedSets.holdout,x.candidate);const validation=challengeEffects(x.nominations,holdout);results.push({...x,holdout,validation});}
  const families=[...new Set(results.flatMap(x=>x.validation.filter(v=>v.pass).map(v=>v.metric.split(':')[0])))];rounds.push({policy,results,families});await emit('FOLLOWUP_VALIDATION',{policy,families,results:results.map(x=>({id:x.candidate.id,validation:x.validation}))});
 }
 // All metrics retained; utility is deliberately a separate, explicitly illustrative decision problem.
 const decisions={};
 for(const [objective,direction] of [['output:late',1],['treasury:late',1],['blocked:late',-1]]){
  const utilities={retain:seedSets.discovery.map(()=>0)};
  for(const r of rounds)for(const x of r.results)utilities[x.candidate.id]=x.pairs.map(p=>direction*(p.variant[objective]-p.baseline[objective]));
  const fixedIds=['retain',...rounds[0].results.map(x=>x.candidate.id)],pick=ids=>ids.reduce((a,b)=>avg(utilities[b])>avg(utilities[a])?b:a,ids[0]);
  const evaluate=id=>id==='retain'?0:avg(rounds.flatMap(r=>r.results).find(x=>x.candidate.id===id).holdout.map(p=>direction*(p.variant[objective]-p.baseline[objective])));
  const fixedAction=pick(fixedIds),inverseAction=pick(['retain',...rounds[1].results.map(x=>x.candidate.id)]),expandedAction=pick(Object.keys(utilities));
  const states=seedSets.discovery.map(x=>String(x)),prior=states.map(()=>1/states.length),likelihoods=states.map((_,i)=>states.map((_,j)=>+(i===j)));
  const scenario={states,prior,utilities:Object.fromEntries(fixedIds.map(k=>[k,utilities[k]])),signals:states,likelihoods,deadlineMinutes:1,observationMinutes:1};
  const value=assessExpandedSpace({scenario,newUtilities:Object.fromEntries(rounds[1].results.map(x=>[x.candidate.id,utilities[x.candidate.id]]))});
  decisions[objective]={fixedAction,inverseAction,expandedAction,fixedHoldoutUtility:evaluate(fixedAction),inverseHoldoutUtility:evaluate(inverseAction),expandedHoldoutUtility:evaluate(expandedAction),conditionalExpansionValue:value.actionExpansionValue,conditionalGrossEvsiChange:value.changeInGrossEvsi,assumption:'Equal-weight discovery scenarios; perfect state signal is hypothetical, not calibrated. Expanded menu pools both follow-up arms and is not an equal-budget policy comparison.'};
 }
 await emit('DECISION_EVALUATION',decisions);
 return seal({schemaVersion:'inverse-inquiry.v1',status:'COMPLETED',adapterId:adapter.id,runs,planned,initial:{discovery:d,nominations:n,holdout:h,validation:v},inversion,rounds,decisions,events,externalValidation:'NOT_PERFORMED'});
 }catch(e){await emit('FAILED',{error:String(e)});return seal({schemaVersion:'inverse-inquiry.v1',status:'FAILED_INCOMPLETE',adapterId:adapter.id,runs,planned,rounds,events,externalValidation:'NOT_PERFORMED'});}
}
