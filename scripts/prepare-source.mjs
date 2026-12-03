import {readFileSync,readdirSync,existsSync,mkdirSync,copyFileSync,writeFileSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const manifest=JSON.parse(readFileSync(join(root,'patches/manifest.json'),'utf8'));
const stage=join(root,'.invoify-src');
function copy(source,destination){
 const files=readdirSync(source,{withFileTypes:true});mkdirSync(destination,{recursive:true});
 for(const file of files){const a=join(source,file.name),b=join(destination,file.name);if(file.isDirectory())copy(a,b);else copyFileSync(a,b);}
}
// An exact input fingerprint prevents unnecessary writes and watch loops.
import {createHash} from 'node:crypto';
const hash=createHash('sha256');
hash.update(JSON.stringify(manifest));for(const patch of manifest.patches)hash.update(readFileSync(join(root,'patches',patch.patch)));
const fingerprint=hash.digest('hex'),stamp=join(stage,'.prepared');
if(!existsSync(stamp)||readFileSync(stamp,'utf8')!==fingerprint){
 mkdirSync(stage,{recursive:true});
 for(const part of manifest.parts){const a=join(root,'upstream',part),b=join(stage,part);if(!existsSync(a))throw new Error(`Missing upstream source ${part}`);if(part==='types.ts'||part.endsWith('.css')){mkdirSync(dirname(b),{recursive:true});copyFileSync(a,b);}else copy(a,b);}
 for(const patch of manifest.patches)execFileSync('git',['apply','--whitespace=nowarn','--directory=.invoify-src',join('patches',patch.patch)],{cwd:root,stdio:'pipe'});
 writeFileSync(stamp,fingerprint);
}
