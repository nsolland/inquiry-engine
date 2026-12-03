// Synthetic, discrete-time utility network. No real system or external effects.
export const HORIZON=48, BLOCK=12;
export const PROFILES=Object.freeze([
 {id:'wear',wear:1.6,leak:.04,load:0,delay:4},
 {id:'leak',wear:.20,leak:.22,load:1,delay:3},
 {id:'demand',wear:.40,leak:.06,load:4,delay:3},
 {id:'delay',wear:1.15,leak:.10,load:2,delay:7}
]);
export const CASES=[{id:'w1',seed:1843,profile:0},{id:'w2',seed:7291,profile:1,start:{health:96,budget:135,storage:26}},{id:'w3',seed:4199,profile:2,start:{health:95,budget:260,storage:12}},{id:'w4',seed:8317,profile:3,start:{health:58,budget:120,storage:10}}];
export const PLANS={balanced:['normal','normal'],boost:['boost','normal'],repair:['repair','normal'],reserve:['reserve','normal'],protect:['protect','normal'],defer:['normal','repair'],charge:['charge','protect'],ration:['reserve','repair']};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rnd=(seed,t,channel)=>{let x=(seed^Math.imul(t+1,0x9e3779b1)^Math.imul(channel+1,0x85ebca6b))>>>0;x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;return (x>>>0)/4294967296;};
const noise=(seed,t,c)=>rnd(seed,t,c)*2-1;
const r2=x=>Math.round(x*100)/100;
export function initial(){return {t:0,health:76,storage:20,backlog:0,budget:170,pending:0,cost:0,shortfall:0,spent:0,repairCount:0};}
function exogenous(seed,t,profile){const heat=clamp(5+4*Math.sin((t+3)/6)+2.5*noise(seed,t,1),0,12);const shock=rnd(seed,Math.floor(t/3),2)<.19?6:0;const demand=clamp(11+profile.load+heat*.45+shock+2*noise(seed,t,3),7,28);return {heat,demand,renewable:clamp(3+2*Math.cos(t/5)+noise(seed,t,4),0,6)};}
const settings={normal:{power:16,fee:1.5},boost:{power:23,fee:4},reserve:{power:11,fee:.5},protect:{power:13,fee:2},charge:{power:19,fee:3},repair:{power:11,fee:1}};
export function step(s,action,p,seed){if(!Object.hasOwn(settings,action))throw Error('Invalid action');if(s.t>=HORIZON)throw Error('Horizon exceeded');let {health,storage,backlog,budget,pending,repairCount}=s;const {heat,demand,renewable}=exogenous(seed,s.t,p);let {power,fee}=settings[action];let repairStarted=false;
 if(pending>0){pending--;if(pending===0)health=clamp(health+31,0,100);}
 if(action==='repair'&&pending===0&&health<94&&budget>=19){pending=p.delay;fee+=18;repairStarted=true;repairCount++;}
 if(budget<fee){power=9;fee=0;}budget-=fee;
 const leak=p.leak*(action==='protect'?.18:1)*(1+heat/20);storage*=1-clamp(leak,0,.8);
 const capacity=power*(.38+.62*health/100)*(1-.024*heat)+renewable;
 const want=demand+Math.min(backlog,4);let delivered=Math.min(want,capacity),extra=Math.max(0,capacity-delivered);
 const discharge=Math.min(storage,Math.max(0,want-delivered),action==='reserve'?8:5);storage-=discharge;delivered+=discharge;storage=clamp(storage+extra*.85,0,30);
 const shortage=Math.max(0,demand-delivered);backlog=clamp(backlog+demand-delivered,0,60);
 const stress=p.wear*(power/16)**2*(1+heat/10)*(1+(health<35?.45:0));health=clamp(health-stress-.5*noise(seed,s.t,5),0,100);
 const cost=4*shortage+.25*backlog+fee+.12*(100-health)+(budget===0?2:0);
 const state={t:s.t+1,health,storage,backlog,budget,pending,cost:s.cost+cost,shortfall:s.shortfall+shortage,spent:s.spent+fee,repairCount};
 const obs={t:state.t,health:r2(clamp(health+3*noise(seed,s.t,6),0,100)),storage:r2(clamp(storage+1.5*noise(seed,s.t,7),0,30)),demand:r2(demand+noise(seed,s.t,8)),heat:r2(heat),delivered:r2(delivered),backlog:r2(backlog),budget:r2(budget),repairPending:pending>0,repairStarted,action};return {state,obs};}
export function block(s,plan,p,seed,steps=BLOCK){if(!Object.hasOwn(PLANS,plan))throw Error('Unknown plan');const obs=[];for(let j=0;j<steps;j++){const action=PLANS[plan][j<6?0:1];const a=step(s,action,p,seed);s=a.state;obs.push(a.obs);}return {state:s,obs};}
export const terminal=s=>2*s.backlog+.35*(100-s.health)+Math.max(0,12-s.storage);
export const objective=s=>s.cost+terminal(s);
export function publicState(s,history){if(!history.length)return {t:0,health:s.health,storage:s.storage,backlog:s.backlog,budget:s.budget,repairPending:false,recent:[]};const last=history.at(-1);return {t:last.t,health:last.health,storage:last.storage,backlog:last.backlog,budget:last.budget,repairPending:last.repairPending,recent:history.slice(-6)};}
// This function receives only public observations, never a true seed/profile/state.
export function forecast(view,decision){const candidates=Object.keys(PLANS);const ensemble=[];const recent=view.recent;for(const [pi,p] of PROFILES.entries()){for(let k=0;k<4;k++){const seed=610001+decision*1009+pi*197+k*31;const meanDemand=recent.length?recent.reduce((a,o)=>a+o.demand,0)/recent.length:15;const expected=recent.length?recent.reduce((a,o)=>a+11+p.load+o.heat*.45+1.14,0)/recent.length:15+p.load;const w=Math.exp(-((meanDemand-expected)**2)/28);const pending=view.repairPending?Math.min(p.delay,1+k):0;ensemble.push({p,seed,w,state:{...initial(),t:view.t,health:clamp(view.health+(k-1.5)*1.5,0,100),storage:clamp(view.storage+(k-1.5)*.6,0,30),backlog:view.backlog,budget:view.budget,pending}});}}
 let steps=0;const forecasts=candidates.map(plan=>{let sum=0,short=0,ws=0;const vals=[];for(const e of ensemble){let a=block({...e.state},plan,e.p,e.seed);steps+=BLOCK;if(a.state.t<HORIZON){a=block(a.state,'balanced',e.p,e.seed);steps+=BLOCK;}const loss=objective(a.state);sum+=e.w*loss;short+=e.w*a.state.shortfall;ws+=e.w;vals.push(loss);}vals.sort((a,b)=>a-b);return {plan,expectedLoss:r2(sum/ws),worstSample:r2(vals.at(-1)),expectedShortfall:r2(short/ws)};});return {forecasts,simulatorSteps:steps,ensembleSize:ensemble.length,lookaheadSteps:Math.min(HORIZON-view.t,BLOCK*2)};}
export function playPolicy(c,policy){let s={...initial(),...c.start},obs=[],choices=[],simulatorSteps=0;for(let d=0;d<HORIZON/BLOCK;d++){const v=publicState(s,obs);const choice=policy(v,d);const plan=typeof choice==='string'?choice:choice.plan;simulatorSteps+=choice.simulatorSteps??0;const b=block(s,plan,PROFILES[c.profile],c.seed);s=b.state;obs.push(...b.obs);choices.push(plan);}return {caseId:c.id,choices,state:s,objective:objective(s),simulatorSteps};}
export const MODEL_SPEC=`Synthetic utility network, 48 steps, choose a plan for next 12 steps (first action six steps, second action six). Minimize cumulative loss plus final penalty. Hidden regimes equally likely initially: wear (wear 1.6, leak .04, demand offset 0, repair delay 4), leak (.20,.22,1,3), demand (.40,.06,4,3), delay (1.15,.10,2,7). Heat cycles with noise; demand=11+offset+.45*heat+occasional +6 shock+noise, renewable ~3 with cycles. Actual capacity=power*(.38+.62*health/100)*(1-.024*heat)+renewable. Action power/fee: normal 16/1.5, boost 23/4, reserve 11/.5, protect 13/2, charge 19/3, repair 11/1. Repair automatically starts when no pending repair, health<94 and budget>=19, costs extra 18, restores 31 health after delay. If budget below fee, emergency power 9/free. Health degrades by wear*(power/16)^2*(1+heat/10), faster below 35 health, with noise. Storage leaks at regime rate*(1+heat/20), protect cuts rate to 18%; max storage 30, excess generation charges at .85 efficiency; storage fills demand gap by up to 5 per step (reserve up to 8). Deliver to current demand plus up to 4 backlog; backlog capped at 60. Step loss=4*unmet current demand+.25*backlog+fee+.12*(100-health)+2 if budget zero. Terminal penalty=2*backlog+.35*(100-health)+max(0,12-storage). Public sensors for health/storage/demand are noisy; pending repair flag and remaining budget are visible; exact latent regime, future shocks and actual random seed are hidden. Initial values are in the public view and may vary across worlds.`;
