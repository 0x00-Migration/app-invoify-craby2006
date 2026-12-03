import {readdirSync,readFileSync,existsSync,mkdirSync,copyFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const root='node_modules',out='third-party-licenses';mkdirSync(out,{recursive:true});let names=[];
for(const entry of readdirSync(root)){if(entry.startsWith('.'))continue;if(entry.startsWith('@'))for(const sub of readdirSync(join(root,entry)))names.push(join(entry,sub));else names.push(entry);}
const lines=['# Third-party dependency notices','','Versions and license identifiers below are taken from installed package metadata. Both runtime and build-time dependencies are included. Original notices are preserved in the adjacent files. Upstream Invoify is MIT; its original LICENSE is preserved at the repository root and in upstream/.','', '| Package | Version | License |','|---|---|---|'];
for(const name of names.sort()){
 const dir=join(root,name),file=join(dir,'package.json');if(!existsSync(file))continue;
 const pkg=JSON.parse(readFileSync(file,'utf8'));lines.push(`| ${pkg.name} | ${pkg.version} | ${typeof pkg.license==='string'?pkg.license:JSON.stringify(pkg.license||'See original notice')} |`);
 const notices=readdirSync(dir).filter(n=>/^(licen[sc]e|copying|notice|ofl)(\.|$)/i.test(n));
 for(const notice of notices){try{copyFileSync(join(dir,notice),join(out,pkg.name.replace(/[@/\\]/g,'_')+'-'+pkg.version+'-'+notice));}catch{}}
}
writeFileSync(join(out,'README.md'),lines.join('\n')+'\n');
