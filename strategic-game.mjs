// Finite repeated strategic game: decentralized learning from observed realized payoffs.
// The designer knows the action registry; players can only choose actions in their own awareness set.
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const random=(seed,t,i,k)=>{let x=(seed^Math.imul(t+1,0x9e3779b1)^Math.imul(i+1,0x85ebca6b)^Math.imul(k+1,0xc2b2ae35))>>>0;x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;return (x>>>0)/4294967296;};
export function createGame({seed,players=4,mode='discover',actions,initialActions,discoveryAfter=6,exploration=.15}){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(players)||players<2||players>100||!['fixed','learn','discover','full','invent'].includes(mode)||!Array.isArray(actions)||actions.length<2||actions.length>10||actions.some(a=>typeof a.id!=='string'||!a.id||!Number.isFinite(a.scale))||new Set(actions.map(a=>a.id)).size!==actions.length||!Array.isArray(initialActions)||!initialActions.length||initialActions.some(id=>!actions.some(a=>a.id===id))||new Set(initialActions).size!==initialActions.length||!Number.isInteger(discoveryAfter)||discoveryAfter<1||!Number.isFinite(exploration)||exploration<0||exploration>1)throw Error('Invalid game');
 const registry=new Map(actions.map(a=>[a.id,structuredClone(a)])),agents=Array.from({length:players},(_,i)=>({id:i,aware:new Set(mode==='full'?registry.keys():initialActions),values:new Map(),counts:new Map(),last:null,reward:null})),trace=[];let pending=null;
 function choose(t){if(pending!==null)throw Error('Observe rewards before next round');if(!Number.isInteger(t)||t<1)throw Error('Invalid period');
 const previous=agents.map(a=>a.last),snapshot=agents.map(a=>({last:a.last,reward:a.reward})),choices=agents.map(a=>{const newly=[];
 // Surprise/stagnation triggers exploration of a hidden affordance; peers can subsequently learn it.
 if(mode==='discover'&&t>=discoveryAfter){const hidden=[...registry.keys()].filter(x=>!a.aware.has(x));const peer=previous.find(x=>x&&!a.aware.has(x));const trigger=a.reward!==null&&a.reward<.25;
 if(peer){a.aware.add(peer);newly.push({id:peer,reason:'PEER_EXPOSURE'});}else if(hidden.length&&trigger){const x=hidden[Math.floor(random(seed,t,a.id,4)*hidden.length)];a.aware.add(x);newly.push({id:x,reason:'LOW_REALIZED_PAYOFF'});}}
 // A new action is composed from realized own/peer behavior, not revealed from the original registry.
 if(mode==='invent'&&t>=discoveryAfter&&a.reward!==null&&a.reward<.25&&!a.aware.has('invented_'+a.id)){
  const own=registry.get(a.last),peer=snapshot.filter((x,i)=>i!==a.id&&x.last!==null).sort((x,y)=>y.reward-x.reward)[0];const peerScale=peer?registry.get(peer.last).scale:own.scale;
  const target=own.scale===peerScale?own.scale*.5:(own.scale+peerScale)/2;
  const used=[...registry.values()].map(x=>x.scale);
  const scale=Array.from({length:20},(_,i)=>(i+1)/20).filter(x=>used.every(y=>Math.abs(x-y)>1e-9)).sort((x,y)=>Math.abs(x-target)-Math.abs(y-target)||x-y)[0];
  if(scale!==undefined){const id='invented_'+a.id;if(registry.has(id))throw Error('Reserved generated action identifier');registry.set(id,{id,scale});a.aware.add(id);newly.push({id,reason:'COMPOSED_FROM_REALIZED_ACTIONS',parents:[a.last,peer?.last??a.last],ownReward:a.reward,peerReward:peer?.reward??null,scale});}
 }
 if(mode==='invent'){const peer=previous.find(x=>x?.startsWith('invented_')&&!a.aware.has(x));if(peer){a.aware.add(peer);newly.push({id:peer,reason:'PEER_EXPOSURE'});}}
 const ids=[...a.aware];let id=initialActions[0];
 if(mode!=='fixed'){const untried=ids.filter(x=>!a.counts.has(x));if(untried.length)id=untried[Math.floor(random(seed,t,a.id,1)*untried.length)];else if(random(seed,t,a.id,2)<exploration)id=ids[Math.floor(random(seed,t,a.id,3)*ids.length)];else id=ids.reduce((b,x)=>(a.values.get(x)??0)>(a.values.get(b)??0)?x:b,ids[0]);}
 return {player:a.id,action:id,aware:ids,discovered:newly,scale:registry.get(id).scale};});pending={t,choices};return structuredClone(choices);}
 function observe(rewards){if(!pending||!Array.isArray(rewards)||rewards.length!==players||rewards.some(x=>!Number.isFinite(x)))throw Error('Invalid game reward');for(const [i,a] of agents.entries()){const id=pending.choices[i].action,n=(a.counts.get(id)??0)+1;a.counts.set(id,n);a.values.set(id,(a.values.get(id)??0)+(rewards[i]-(a.values.get(id)??0))/n);a.last=id;a.reward=rewards[i];}trace.push({...pending,rewards:[...rewards]});pending=null;}
 return {choose,observe,trace,summary(){return {rounds:trace.length,meanPayoff:avg(trace.flatMap(t=>t.rewards)),discoveries:trace.flatMap(t=>t.choices.flatMap(c=>c.discovered)).length,actionsUsed:[...new Set(trace.flatMap(t=>t.choices.map(c=>c.action)))],finalAwareness:agents.map(a=>[...a.aware])};}};
}
