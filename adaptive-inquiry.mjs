import {digest} from './engine.mjs';
import {selectInquiry} from './inquiry-value.mjs';
import {validateMechanism,nominateEffects,challengeEffects} from './structural.mjs';
const seal=p=>({...p,digest:digest(p)});
// The decision model is supplied separately; its subjective assumptions are never represented as measured facts.
export async function runAdaptiveInquiry({adapter,mechanism,candidates,slots,explorationSlots,seedSets,onEvent=()=>{},maxRuns=24,structuralReceiptDigest=null}){
 const m=validateMechanism(mechanism),allocation=selectInquiry({candidates,slots,explorationSlots}),events=[],results=[];
 if(!adapter?.id||typeof adapter.simulate!=='function'||!Array.isArray(adapter.metrics)||!Number.isInteger(maxRuns)||maxRuns<1||maxRuns>100)throw Error('Invalid adapter or run budget');
 const ids=new Set(),seeds=new Set();let planned=0;
 for(const c of candidates){if(!Array.isArray(c.modes)||c.modes.length!==2||new Set(c.modes).size!==2||c.modes.some(x=>!['fixed','learn','discover','full','variant'].includes(x)))throw Error('Invalid comparison modes');if(c.kind==='unknown'&&c.modes[1]!=='discover')throw Error('Open exploration must expand actor awareness');ids.add(c.id);}
 for(const a of allocation.selected){const s=seedSets[a.id];if(!s||!Array.isArray(s.discovery)||!Array.isArray(s.holdout)||s.discovery.length<2||s.holdout.length<2)throw Error('Missing independent seeds');for(const n of [...s.discovery,...s.holdout]){if(!Number.isSafeInteger(n)||seeds.has(n))throw Error('Overlapping seeds');seeds.add(n);}planned+=2*(s.discovery.length+s.holdout.length);}
 if(planned>maxRuns)throw Error('Run budget insufficient');
 let runs=0;
 const emit=async(type,data)=>{const e=seal({index:events.length,type,data:structuredClone(data),previous:events.at(-1)?.digest??null});events.push(e);await onEvent(e);};
 await emit('ALLOCATION_FROZEN',{allocation,candidates,seedSets,mechanismDigest:digest(m),structuralReceiptDigest,planned,maxRuns});
 const pair=async(c,seeds)=>{const out=[];for(const seed of seeds){const rows=[];for(const mode of c.modes){runs++;const r=await adapter.simulate(seed,m,mode);if(r.seed!==seed||r.mode!==mode||Object.keys(r.metrics).sort().join('|')!==[...adapter.metrics].sort().join('|')||Object.values(r.metrics).some(x=>!Number.isFinite(x)))throw Error('Invalid simulation receipt');rows.push(r);await emit('SIMULATION',{id:c.id,seed,mode,metrics:r.metrics,game:r.game,trajectoryHash:r.trajectoryHash,gameTraceDigest:digest(r.gameTrace??[])});}out.push({seed,baseline:rows[0].metrics,variant:rows[1].metrics,rows});}return out;};
 try{for(const a of allocation.selected){const c=candidates.find(x=>x.id===a.id),s=seedSets[a.id];const discovery=await pair(c,s.discovery),nominations=nominateEffects(discovery);await emit('HYPOTHESES_FROZEN',{id:c.id,nominations});const holdout=await pair(c,s.holdout),validation=challengeEffects(nominations,holdout);await emit('VALIDATION',{id:c.id,validation});results.push({id:c.id,reason:a.reason,modes:c.modes,discovery,nominations,holdout,validation});}}
 catch(e){await emit('FAILED',{error:String(e)});return seal({schemaVersion:'adaptive-inquiry.v1',status:'FAILED_INCOMPLETE',adapterId:adapter.id,structuralReceiptDigest,mechanism:m,allocation,results,runs,events,externalValidation:'NOT_PERFORMED'});}
 return seal({schemaVersion:'adaptive-inquiry.v1',status:'COMPLETED',adapterId:adapter.id,structuralReceiptDigest,mechanism:m,allocation,results,runs,events,externalValidation:'NOT_PERFORMED'});
}
