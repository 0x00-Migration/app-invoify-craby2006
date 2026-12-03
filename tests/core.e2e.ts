import {test,expect} from 'acdev/test';
import {writeFileSync,mkdirSync} from 'node:fs';
mkdirSync('.acde/test-artifacts',{recursive:true});
import {FORM_DEFAULT_VALUES} from '../upstream/lib/variables';
const party={name:'迁移测试公司',address:'测试路 18 号',zipCode:'200000',city:'上海',country:'中国',email:'test@example.com',phone:'12345678',customInputs:[]};
const invoice={...FORM_DEFAULT_VALUES,sender:party,receiver:{...party,name:'Client Unicode café'},details:{...FORM_DEFAULT_VALUES.details,invoiceLogo:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=',signature:{data:'Signed Unicode café',fontFamily:'Dancing Script'},invoiceNumber:'INV-2026-001',invoiceDate:'2026-12-04T00:00:00.000Z',dueDate:'2026-12-10T00:00:00.000Z',items:[{name:'服务 中文 café',description:'Unicode invoice',quantity:2,unitPrice:19.99,total:39.98}],subTotal:39.98,totalAmount:39.98,totalAmountInWords:'',paymentTerms:'Net 7 days',paymentInformation:{bankName:'Local Bank',accountName:'Test Account',accountNumber:'123456'}}};
test('two full invoice workflows with saved data and genuine files', {timeout:180000,localStorage:{'invoify:invoiceDraft':JSON.stringify(invoice)}},async({app,acde})=>{
 await expect(app!.getByRole('textbox',{name:'Name:',exact:true}).first()).toHaveValue(party.name);
 for(let round=1;round<=2;round++){
  if(round===2){
   await app!.getByRole('button',{name:'More actions',exact:true}).click();
   await app!.getByRole('button',{name:'Load Invoice',exact:true}).click();
   await app!.getByRole('button',{name:'Load',exact:true}).click();
   await app!.getByRole('textbox',{name:'Name:',exact:true}).first().fill('第二轮 公司 café');
  }
  const started=Date.now();
  await app!.getByRole('button',{name:'Generate PDF',exact:true}).press('Enter');
  await expect(app!.getByRole('img',{name:'Generated PDF page 1',exact:true})).toBeVisible({timeout:30000});
  console.log(`round ${round} PDF milliseconds: ${Date.now()-started}`);
  await app!.getByRole('button',{name:'Download',exact:true}).click();
  await app!.getByRole('button',{name:'Save',exact:true}).click();
  const saved=await app!.evaluate('JSON.parse(localStorage.getItem("savedInvoices"))');
  expect(saved.length).toBe(1);expect(saved[0].details.totalAmount).toBe(39.98);expect(saved[0].details.invoiceLogo).toBe(invoice.details.invoiceLogo);expect(saved[0].details.signature.data).toBe(invoice.details.signature.data);
  expect(saved[0].sender.name).toBe(round===1?party.name:'第二轮 公司 café');
  await app!.getByRole('button',{name:'More actions',exact:true}).click();
  await app!.getByRole('button',{name:'Export Invoice',exact:true}).click();
  await app!.getByRole('button',{name:'JSON',exact:true}).click();
  await app!.getByRole('button',{name:'Close',exact:true}).click();
  await app!.getByRole('button',{name:'More actions',exact:true}).click();
  const files=await app!.evaluate(`(async()=>{const {fs}=await import('acde:fs');const {entries}=await fs.list('downloads');const out=[];for(const entry of entries){const {data}=await fs.readBytes('downloads',entry.name);let binary='';for(const byte of data)binary+=String.fromCharCode(byte);out.push({name:entry.name,base64:btoa(binary)});}return out;})()`);
  expect(files.length).toBe(round*2);
  for(const file of files){
   const bytes=Buffer.from(file.base64,'base64');
   if(file.name.endsWith('.pdf')){expect(bytes.subarray(0,5).toString()).toBe('%PDF-');writeFileSync(`.acde/test-artifacts/round-${round}-${file.name}`,bytes);}
   if(file.name.endsWith('.json')){const data=JSON.parse(bytes.toString());expect(data.details.items[0].name).toBe('服务 中文 café');expect(data.details.totalAmount).toBe(39.98);}
  }

 }
 const listed=await acde.action('invoify','list_invoices',{});expect(listed.ok).toBe(true);
 const bad=await acde.action('invoify','export_invoice_pdf',{invoiceId:'missing'});expect(bad.error.code).toBe('invoice_error');
 const json=await acde.action('invoify','export_invoice_json',{invoiceId:'INV-2026-001'});expect(json.ok).toBe(true);
 const pdf=await acde.action('invoify','export_invoice_pdf',{invoiceId:'INV-2026-001'});expect(pdf.ok).toBe(true);
 const loaded=await acde.action('invoify','load_invoice',{invoiceId:'INV-2026-001'});expect(loaded.ok).toBe(true);
 const duplicate=await acde.action('invoify','save_invoice',{invoice});expect(duplicate.error.code).toBe('invoice_error');
 await app!.screenshot({path:'.acde/test-artifacts/two-rounds.png'});
 const network=await acde.network({failed:true});expect(network.entries).toEqual([]);
 const errors=await acde.console({level:'errors'});expect(errors.entries).toEqual([]);
});


test('empty input has focused validation feedback and retains the editor',async({app,acde})=>{
 await app!.getByRole('button',{name:'Generate PDF',exact:true}).press('Enter');
 await expect(app!.getByRole('alert',{name:'Invoice validation errors'})).toBeVisible();
 expect(await app!.getByRole('alert',{name:'Invoice validation errors'}).evaluate(el=>document.activeElement===el)).toBe(true);
 await app!.resize(375,812);
 await expect(app!.getByRole('button',{name:'Toggle theme',exact:true})).toBeVisible();
 await app!.getByRole('button',{name:'Toggle theme',exact:true}).click();
 await app!.screenshot({path:'.acde/test-artifacts/mobile-dark.png'});
 await app!.resize(812,375);
 await expect(app!.getByRole('button',{name:'Toggle theme',exact:true})).toBeVisible();
 expect((await acde.console({level:'errors'})).entries).toEqual([]);
});
