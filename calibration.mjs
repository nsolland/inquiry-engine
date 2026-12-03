import {digest} from './engine.mjs';
const text=(x,n)=>{if(typeof x!=='string'||!x.trim())throw Error('Invalid '+n);return x.trim()};
const finite=(x,n)=>{if(typeof x!=='number'||!Number.isFinite(x))throw Error('Invalid '+n);return x};
const verify=(artifact,field,schema)=>{const {[field]:hash,...p}=artifact;if(p.schemaVersion!==schema||hash!==digest(p))throw Error('Invalid '+schema);return p};
export function freezePredictions(run,predictions,registeredAt=new Date().toISOString()){
 verify(run,'receiptDigest','inquiry-run.v1');if(run.mode!=='live')throw Error('Fixture cannot register empirical predictions');
 if(!Array.isArray(predictions)||!predictions.length)throw Error('Predictions required');
 if(!Number.isFinite(Date.parse(registeredAt))||Date.parse(registeredAt)<Date.parse(run.completedAt))throw Error('Invalid registration date');
 const tests=new Set(run.rounds.flatMap(r=>r.testPlans.map(t=>t.id))),seen=new Set();
 const rows=predictions.map(p=>{const testId=text(p.testId,'testId');if(!tests.has(testId)||seen.has(testId))throw Error('Unknown or repeated test');seen.add(testId);return {testId,metric:text(p.metric,'metric'),unit:text(p.unit,'unit'),predicted:finite(p.predicted,'predicted'),tolerance:finite(p.tolerance,'tolerance')};});
 if(rows.some(r=>r.tolerance<0))throw Error('Negative tolerance');
 const p={schemaVersion:'inquiry-predictions.v1',runDigest:run.receiptDigest,registeredAt,predictions:rows};return {...p,registrationDigest:digest(p)};
}
export function calibrate(registration,observations){
 const p=verify(registration,'registrationDigest','inquiry-predictions.v1');if(!Array.isArray(observations)||!observations.length)throw Error('Observations required');
 const seen=new Set();const comparisons=observations.map(o=>{const pred=p.predictions.find(x=>x.testId===o.testId);if(!pred||seen.has(o.testId)||pred.metric!==o.metric||pred.unit!==o.unit)throw Error('Unmatched or duplicate measurement');seen.add(o.testId);const observedAt=text(o.observedAt,'observedAt');if(!Number.isFinite(Date.parse(observedAt))||Date.parse(observedAt)<=Date.parse(p.registeredAt))throw Error('Measurement must postdate registration');const measured=finite(o.measured,'measured'),signedError=measured-pred.predicted;if(!Number.isFinite(signedError))throw Error('Nonfinite error');return {...pred,measured,source:text(o.source,'source'),observedAt,signedError,absoluteError:Math.abs(signedError),withinTolerance:Math.abs(signedError)<=pred.tolerance,evidenceStatus:'USER_SUPPLIED_UNVERIFIED'};});
 const result={schemaVersion:'inquiry-calibration.v1',registrationDigest:registration.registrationDigest,comparisons,missingTestIds:p.predictions.filter(x=>!seen.has(x.testId)).map(x=>x.testId),validation:'NOT_INDEPENDENTLY_VERIFIED'};return {...result,calibrationDigest:digest(result)};
}
