import {readdirSync,readFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const sources=['server.js','http-app.js','socket-hub.js'];
for(const dir of ['public','scripts','tests','api','lib']){
 for(const name of readdirSync(dir))if(name.endsWith('.js'))sources.push(join(dir,name));
}
let failed=false;
for(const file of sources){
 const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});
 if(result.status!==0){console.error(file,result.stderr||result.error);failed=true}
}
const html=readFileSync('public/index.html','utf8');
for(const match of html.matchAll(/(?:src|href)="(\/[\w./-]+)"/g)){
 const path=resolve('public','.'+match[1]);
 if(!existsSync(path)){console.error('Missing page asset:',match[1]);failed=true}
}
if(failed)process.exitCode=1;
else console.log('Syntax and page assets checked ('+sources.length+' JavaScript files).');
