// Port of TIMEWISE engine/evsi.py, canonical revision 7a7871d289c4337dd6d14da5707e0dc7b243ac33.
// Expected value of sample information conditional on explicitly supplied model assumptions.
const finite=Number.isFinite;
const sum=a=>a.reduce((s,x)=>s+x,0);
const entropy=p=>-sum(p.filter(x=>x>0).map(x=>x*Math.log2(x)));
const distribution=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(x=>finite(x)&&x>=0&&x<=1)&&Math.abs(sum(p)-1)<1e-9;
const unique=a=>Array.isArray(a)&&a.length>0&&a.every(x=>typeof x==='string'&&x)&&new Set(a).size===a.length;
export function assessInformation(s){
 const {states,prior,utilities,signals,likelihoods,deadlineMinutes,observationMinutes,observationCost=0,delayCostPerMinute=0,abstainUtility=0,hardBlockedActions=[]}=s;
 if(!unique(states)||!distribution(prior,states.length)||!unique(signals)||!Array.isArray(likelihoods)||likelihoods.length!==states.length||likelihoods.some(p=>!distribution(p,signals.length)))throw Error('Invalid probability model');
 if(!utilities||typeof utilities!=='object'||Array.isArray(utilities)||!Object.keys(utilities).length||Object.hasOwn(utilities,'ABSTAIN')||Object.values(utilities).some(a=>!Array.isArray(a)||a.length!==states.length||a.some(x=>!finite(x))))throw Error('Invalid utilities');
 if([deadlineMinutes,observationMinutes,observationCost,delayCostPerMinute].some(x=>!finite(x)||x<0)||!finite(abstainUtility)||!Array.isArray(hardBlockedActions)||hardBlockedActions.some(a=>!Object.hasOwn(utilities,a)))throw Error('Invalid costs or actions');
 const best=p=>{let action='ABSTAIN',value=abstainUtility;for(const [a,u] of Object.entries(utilities)){if(hardBlockedActions.includes(a))continue;const v=sum(p.map((x,i)=>x*u[i]));if(v>value){action=a;value=v;}}return {action,value};};
 const base=best(prior);let after=0,remaining=0;
 const posteriorChoices=signals.map((signal,j)=>{const w=prior.map((p,i)=>p*likelihoods[i][j]),probability=sum(w),posterior=probability?w.map(x=>x/probability):[...prior],b=best(posterior);after+=probability*b.value;remaining+=probability*entropy(posterior);return {signal,probability,posterior,action:b.action};});
 const grossEvsi=after-base.value,netEvsi=grossEvsi-observationCost-observationMinutes*delayCostPerMinute,informationFeasible=observationMinutes<=deadlineMinutes;
 return {choice:informationFeasible&&netEvsi>1e-10?'INVESTIGATE':base.action,immediateChoice:base.action,immediateExpectedUtility:base.value,grossEvsi,netEvsi,informationGainBits:entropy(prior)-remaining,informationFeasible,posteriorChoices,status:'CONDITIONAL_ON_DECLARED_ASSUMPTIONS',executionAuthorized:false};
}
// Unknown alternatives deliberately have no fabricated prior/utility. A reserved slot cannot be taken by EVSI.
export function selectInquiry({candidates,slots,explorationSlots=1}){
 if(!Array.isArray(candidates)||!candidates.length||new Set(candidates.map(c=>c.id)).size!==candidates.length||candidates.some(c=>typeof c.id!=='string'||!['known','unknown'].includes(c.kind))||!Number.isInteger(slots)||slots<1||!Number.isInteger(explorationSlots)||explorationSlots<0||explorationSlots>slots)throw Error('Invalid inquiry budget');
 const unknown=candidates.filter(c=>c.kind==='unknown'),known=candidates.filter(c=>c.kind==='known').map(c=>{if(typeof c.assumptionSource!=='string'||!c.assumptionSource.trim())throw Error('Explicit assumption source required');return {id:c.id,assumptionSource:c.assumptionSource,assessment:assessInformation(c.scenario)};});
 const eligible=known.filter(c=>c.assessment.choice==='INVESTIGATE').sort((a,b)=>b.assessment.netEvsi-a.assessment.netEvsi||a.id.localeCompare(b.id));
 const selected=[...eligible.slice(0,slots-explorationSlots).map(c=>({id:c.id,reason:'POSITIVE_NET_EVSI'})),...unknown.slice(0,explorationSlots).map(c=>({id:c.id,reason:'PROTECTED_OPEN_EXPLORATION'}))];
 return {selected,known,unknown:unknown.map(c=>({id:c.id,value:null})),unusedSlots:slots-selected.length,status:'RESEARCH_ALLOCATION_ONLY',executionAuthorized:false};
}
