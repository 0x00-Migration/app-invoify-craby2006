import {execFileSync} from 'node:child_process';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const skillPath=execFileSync(process.platform==='win32'?'acdev.cmd':'acdev',['skills','path'],{encoding:'utf8',shell:process.platform==='win32'}).trim();
const {Acde}=await import(pathToFileURL(join(dirname(dirname(skillPath)),'dist/driver/index.js')).href);
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const project=process.cwd();const work=resolve('.acde/relaunch-check');mkdirSync(work,{recursive:true});
const storage=resolve(work,'storage');const invoice=JSON.parse(readFileSync('tests/fixtures/invoice.json','utf8'));invoice.details.invoiceNumber='RESTART-2026';
const options={dirs:[project],cwd:project,out:resolve(work,'build'),headless:true,env:{...process.env,ACDE_STORAGE:storage,XDG_DATA_HOME:resolve(work,'data')},startTimeout:120000};
let session;const result={};
try{
 session=await Acde.launch(options);
 const saved=await session.action('invoify','save_invoice',{invoice,overwrite:true});if(!saved.ok)throw new Error(JSON.stringify(saved));
 const page=session.window('invoify');await page.getByRole('button',{name:'Toggle theme',exact:true}).click();
 const before=await page.evaluate('({invoices:JSON.parse(localStorage.getItem("savedInvoices")),theme:localStorage.getItem("theme"),dark:document.documentElement.classList.contains("dark")})');
 await session.close();session=undefined;
 result.fullProcessExit=true;
 session=await Acde.launch(options);
 await session.window('invoify').getByRole('button',{name:'Toggle theme',exact:true}).waitFor({state:'visible'});
 const loaded=await session.action('invoify','load_invoice',{invoiceId:'RESTART-2026'});if(!loaded.ok)throw new Error(JSON.stringify(loaded));
 const loadedName=await session.window('invoify').getByRole('textbox',{name:'Name:',exact:true}).first().evaluate(el=>el.value);
 if(loadedName!==invoice.sender.name)throw new Error('Action returned before the invoice was loaded into the editor');
 const after=await session.window('invoify').evaluate('({invoices:JSON.parse(localStorage.getItem("savedInvoices")),theme:localStorage.getItem("theme"),dark:document.documentElement.classList.contains("dark")})');
 if(JSON.stringify(before)!==JSON.stringify(after))throw new Error('Persistence differs after full process restart: '+JSON.stringify({before,after}));
 result.status='PASS';result.before=before;result.after=after;
 const logs=await session.console({level:'errors'});if(logs.entries.length)throw new Error(JSON.stringify(logs.entries));
 writeFileSync(resolve(work,'result.json'),JSON.stringify(result,null,2));console.log('PASS: full runtime process exit/relaunch retains invoice and theme');
}finally{if(session)await session.close();}
