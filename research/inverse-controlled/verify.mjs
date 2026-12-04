import fs from 'node:fs';import assert from 'node:assert/strict';import {gunzipSync} from 'node:zlib';
import {digest} from '../../engine.mjs';import {nominateEffects,challengeEffects} from '../../structural.mjs';import {invertInformation} from '../../inverse-timewise.mjs';import {evaluateMenus} from './compare.mjs';
const rootReceipt=JSON.parse(fs.readFileSync(new URL('../structural/results/STRUCT-02.json',import.meta.url)));
const {digest:rootHash,...rootBody}=rootReceipt;assert.equal(digest(rootBody),rootHash);const root=rootReceipt.mechanism;
const folder=new URL('./results/',import.meta.url),seen=new Set();
for(const id of ['C1','C2','C3','C4']){
 const r=JSON.parse(gunzipSync(fs.readFileSync(new URL(id+'.json.gz',folder))));const {digest:hash,...body}=r;assert.equal(digest(body),hash);assert.equal(r.status,'COMPLETED');assert.equal(r.runs,56);
 for(let i=0;i<r.events.length;i++){const {digest:h,...p}=r.events[i];assert.equal(digest(p),h);assert.equal(p.previous,r.events[i-1]?.digest??null);assert.equal(p.index,i);}
 assert.equal(r.events.filter(x=>x.type==='OBSERVATION').length,56);
 for(const seed of Object.values(r.seeds).flat()){assert.ok(!seen.has(seed));seen.add(seed);}
 assert.deepEqual(nominateEffects(r.initial.discovery),r.initial.nominations);assert.deepEqual(challengeEffects(r.initial.nominations,r.initial.holdout),r.initial.validation);
 assert.deepEqual(invertInformation({mechanism:root,observations:r.initial.validation,limit:2}),r.inverse);
 assert.deepEqual(evaluateMenus({discovery:r.discovery,holdout:r.holdout,selected:r.selected,sourceMetric:r.sourceMetric}),r.evaluation);
 assert.ok(r.events.findIndex(e=>e.type==='CHOICES_FROZEN')<r.events.findIndex(e=>e.type==='OBSERVATION'&&r.seeds.holdout.includes(e.data.seed)));
 console.log(id,'verified',r.runs,'observations');
}
console.log('224 simulator receipts; 40 disjoint seed identifiers; selections and evaluations recomputed.');
