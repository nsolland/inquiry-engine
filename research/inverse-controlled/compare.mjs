import {digest} from '../../engine.mjs';
import {invertInformation} from '../../inverse-timewise.mjs';
import {validateMechanism,nominateEffects,challengeEffects} from '../../structural.mjs';
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
const hooks=['effort','acceptance','success'];
const menus=[['effort','acceptance'],['effort','success'],['acceptance','success']];
const objectives={'output:late':1,'treasury:late':1,'blocked:late':-1,'coverage:late':1};
const seal=x=>({...x,digest:digest(x)});
export function evaluateMenus({discovery,holdout,selected,sourceMetric}){
 const score=(rows,hook,metric,sign,interaction=false)=>avg(rows.map(r=>{
 if(hook==='retain')return 0;
 const a=r.worlds[hook],b=r.worlds.root;
 const delta=a.learn[metric]-b.learn[metric];
 return interaction?Math.abs(delta-(a.fixed[metric]-b.fixed[metric])):sign*delta;
 }));
 const pick=(menu,metric,sign,interaction=false)=>['retain',...menu].reduce((a,b)=>score(discovery,b,metric,sign,interaction)>score(discovery,a,metric,sign,interaction)?b:a,'retain');
 const result={};
 for(const [metric,sign] of Object.entries(objectives)){
  const evaluate=menu=>{const choice=pick(menu,metric,sign);return {menu,choice,holdout:score(holdout,choice,metric,sign)};};
  const blind=menus.map(evaluate),oracle=evaluate(hooks);
  result[metric]={inverse:selected.length===2?evaluate(selected):null,prior:blind[0],blind,blindMean:avg(blind.map(x=>x.holdout)),fullMenu:oracle};
 }
 let diagnostic=null;
 if(sourceMetric&&selected.length===2){
  // Select the largest absolute interaction on discovery; measure the SAME signed contrast on holdout.
  const interaction=(rows,hook)=>avg(rows.map(r=>(r.worlds[hook].learn[sourceMetric]-r.worlds[hook].fixed[sourceMetric])-(r.worlds.root.learn[sourceMetric]-r.worlds.root.fixed[sourceMetric])));
  const evaluate=menu=>{const choice=menu.reduce((a,b)=>Math.abs(interaction(discovery,b))>Math.abs(interaction(discovery,a))?b:a);const d=interaction(discovery,choice),h=interaction(holdout,choice);return {menu,choice,discovery:d,holdout:h,directionalHoldout:Math.sign(d)*h};};
  const blind=menus.map(evaluate);diagnostic={metric:sourceMetric,inverse:evaluate(selected),prior:blind[0],blind,blindMean:avg(blind.map(x=>x.directionalHoldout)),fullMenu:evaluate(hooks)};
 }
 return {decisions:result,diagnostic};
}
export async function campaign({adapter,mechanism,seeds,onEvent=()=>{}}){
 const root=validateMechanism(mechanism),variants=Object.fromEntries(hooks.map(h=>{const m=structuredClone(root);if(m.effects[h]===0)throw Error('Inactive hook');m.effects[h]=0;return [h,validateMechanism(m)];}));
 const all=Object.values(seeds).flat();if(Object.values(seeds).some(x=>!Array.isArray(x)||x.length<2)||new Set(all).size!==all.length||all.some(x=>!Number.isSafeInteger(x)))throw Error('Seed separation');
 let runs=0;const events=[];
 const emit=async(type,data)=>{const e=seal({index:events.length,type,data:structuredClone(data),previous:events.at(-1)?.digest??null});events.push(e);await onEvent(e);};
 const sim=async(seed,m,mode)=>{runs++;const r=await adapter.simulate(seed,m,mode);if(r.seed!==seed||r.mode!==mode||Object.keys(r.metrics).sort().join('|')!==[...adapter.metrics].sort().join('|')||Object.values(r.metrics).some(x=>!Number.isFinite(x)))throw Error('Invalid observations');await emit('OBSERVATION',{seed,mode,mechanismDigest:digest(m),metrics:r.metrics,trajectoryHash:r.trajectoryHash});return r.metrics;};
 const initial=async ss=>{const out=[];for(const seed of ss)out.push({seed,baseline:await sim(seed,root,'fixed'),variant:await sim(seed,root,'learn')});return out;};
 const factorial=async ss=>{const out=[];for(const seed of ss){const worlds={};for(const [h,m] of Object.entries({root,...variants}))worlds[h]={fixed:await sim(seed,m,'fixed'),learn:await sim(seed,m,'learn')};out.push({seed,worlds});}return out;};
 await emit('START',{seeds,rootDigest:digest(root),menus});
 try{
 const d=await initial(seeds.initialDiscovery),n=nominateEffects(d);await emit('INITIAL_FROZEN',n);const h=await initial(seeds.initialHoldout),v=challengeEffects(n,h);
 const inverse=invertInformation({mechanism:root,observations:v,limit:2});const selected=inverse.candidates.map(x=>x.id.replace('isolate_',''));const sourceMetric=inverse.candidates[0]?.sourceMetric??null;
 await emit('MENUS_FROZEN',{inverse,selected,sourceMetric,blind:menus});
 const discovery=await factorial(seeds.discovery);
 // Freeze choices from discovery before holdout. Reusing discovery as the unused holdout placeholder does not enter selection.
 const provisional=evaluateMenus({discovery,holdout:discovery,selected,sourceMetric});await emit('CHOICES_FROZEN',provisional);
 const holdout=await factorial(seeds.holdout),evaluation=evaluateMenus({discovery,holdout,selected,sourceMetric});
 await emit('EVALUATION',evaluation);
 return seal({status:'COMPLETED',seeds,runs,initial:{discovery:d,nominations:n,holdout:h,validation:v},inverse,selected,sourceMetric,discovery,holdout,evaluation,events});
 }catch(e){await emit('FAILED',{error:String(e)});return seal({status:'FAILED_INCOMPLETE',seeds,runs,events});}
}
