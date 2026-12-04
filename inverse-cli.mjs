#!/usr/bin/env node
import {readFile,mkdir,appendFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {digest} from './engine.mjs';
import {runInverseInquiry} from './inverse-timewise.mjs';
const [config,out]=process.argv.slice(2);
if(!config||!out)throw Error('Usage: inquiry-inverse config.json new-output-directory');
const c=JSON.parse(await readFile(config,'utf8'));
if(typeof c.adapterModule!=='string'||!c.adapterModule.endsWith('.mjs'))throw Error('Trusted adapter required');
const {adapter}=await import(pathToFileURL(resolve(c.adapterModule)));const a=await adapter(c.source);
let mechanism=c.mechanism,sourceDigest=null;
if(c.structuralReceipt){if(mechanism)throw Error('Specify exactly one mechanism source');const r=JSON.parse(await readFile(c.structuralReceipt,'utf8'));const {digest:hash,...payload}=r;if(r.schemaVersion!=='structural-inquiry.v1'||digest(payload)!==hash||r.status!=='COMPLETED'||!r.rounds?.length)throw Error('Invalid structural receipt');const m=r.rounds.at(-1);mechanism=m.mechanism;if(digest(mechanism)!==m.mechanismDigest)throw Error('Invalid mechanism identity');sourceDigest=hash;}
await mkdir(out,{mode:0o700});const journal=join(out,'events.jsonl');await writeFile(journal,'',{flag:'wx'});
const run=await runInverseInquiry({adapter:a,mechanism,seedSets:c.seedSets,maxRuns:c.maxRuns,onEvent:async e=>{await appendFile(journal,JSON.stringify(e)+'\n');if(e.type!=='OBSERVATION')console.log(e.type,JSON.stringify(e.type==='DECISION_SPACE_EXPANDED'?e.data.candidates.map(x=>({id:x.id,metric:x.sourceMetric,effect:x.sourceEffect})):e.type==='FOLLOWUP_VALIDATION'?{policy:e.data.policy,families:e.data.families}:e.type==='FOLLOWUP_HYPOTHESES_FROZEN'?{policy:e.data.policy}:e.data));}});
await writeFile(join(out,'run.json'),JSON.stringify(run,null,2)+'\n',{flag:'wx'});await writeFile(join(out,'source.json'),JSON.stringify({sourceDigest},null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({status:run.status,runs:run.runs,digest:run.digest}));if(run.status!=='COMPLETED')process.exitCode=1;
