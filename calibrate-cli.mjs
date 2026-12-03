#!/usr/bin/env node
import {readFile,writeFile} from 'node:fs/promises';import {freezePredictions,calibrate} from './calibration.mjs';
const [command,first,second,out]=process.argv.slice(2);if(!['freeze','compare'].includes(command)||!first||!second||!out)throw Error('Usage: node calibrate-cli.mjs freeze|compare input.json rows.json new-output.json');
const read=async p=>JSON.parse(await readFile(p,'utf8'));const a=await read(first),b=await read(second);const r=command==='freeze'?freezePredictions(a,b):calibrate(a,b);await writeFile(out,JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log(r.registrationDigest??r.calibrationDigest);
