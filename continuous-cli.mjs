#!/usr/bin/env node
import {readFile,mkdir,appendFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {digest} from './engine.mjs';
import {runContinuousInquiry} from './continuous-inquiry.mjs';
const [config,out]=process.argv.slice(2);
if(!config||!out)throw Error('Usage: inquiry-continuous config.json output-dir');
const c=JSON.parse(await readFile(config,'utf8'));
if(typeof c.adapterModule!=='string'||!c.adapterModule.endsWith('.mjs'))throw Error('Trusted adapter required');
const {adapter}=await import(pathToFileURL(resolve(c.adapterModule)));const a=await adapter(c.source);
let mechanism=c.mechanism,sourceDigest=null;
if(c.structuralReceipt){if(mechanism)throw Error('Specify exactly one mechanism source');const r=JSON.parse(await readFile(c.structuralReceipt,'utf8'));const {digest:hash,...payload}=r;if(digest(payload)!==hash||r.status!=='COMPLETED'||!r.rounds?.length)throw Error('Invalid structural receipt');const m=r.rounds.at(-1);mechanism=m.mechanism;if(digest(mechanism)!==m.mechanismDigest)throw Error('Invalid mechanism identity');sourceDigest=hash;}
await mkdir(out,{mode:0o700});const journal=join(out,'events.jsonl');await writeFile(journal,'',{flag:'wx'});
const run=await runContinuousInquiry({adapter:a,mechanism,policy:c.policy,seedSets:c.seedSets,maxRuns:c.maxRuns,onEvent:async e=>{await appendFile(journal,JSON.stringify(e)+'\n');if(e.type==='ROUND_FROZEN')console.log('ROUND',e.data.round,e.data.allocation.id);else if(e.type==='VALIDATION')console.log('VALIDATION',e.data.round,e.data.novelFamilies,e.data.ruleValidation.filter(x=>x.pass).length);else if(e.type==='FAILED')console.log(e.data.error);}});
await writeFile(join(out,'run.json'),JSON.stringify(run,null,2)+'\n',{flag:'wx'});await writeFile(join(out,'source.json'),JSON.stringify({sourceDigest,policy:c.policy},null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({status:run.status,runs:run.runs,branches:run.rounds.map(x=>x.allocation.id),distinctMetricFamilies:run.distinctMetricFamilies,digest:run.digest}));if(run.status!=='COMPLETED')process.exitCode=1;
