import {actions} from 'acde:actions';
import {findInvoice,listInvoices,persistInvoice} from './invoices';
import {generateLocalPdf} from './pdf';
import {download} from './files';
export function registerActions(){
 const handlers={
  list_invoices:async()=>({invoices:listInvoices().map(i=>({invoiceId:i.details.invoiceNumber,sender:i.sender.name,total:i.details.totalAmount,currency:i.details.currency}))}),
  save_invoice:async(args:any)=>{const i=persistInvoice(args.invoice,args.overwrite===true);return {invoiceId:i.details.invoiceNumber,total:i.details.totalAmount};},
  load_invoice:async(args:any)=>{const invoice=findInvoice(args.invoiceId);window.dispatchEvent(new CustomEvent('invoify:load',{detail:invoice}));return {invoice};},
  export_invoice_pdf:async(args:any,call:any)=>{const invoice=findInvoice(args.invoiceId);if(call.signal.aborted)throw new Error('Cancelled');const {blob}=await generateLocalPdf(invoice,localStorage.getItem('invoify:locale')||'en');if(call.signal.aborted)throw new Error('Cancelled');return {root:'downloads',path:await download(blob,'pdf',invoice.details.invoiceNumber)};},
  export_invoice_json:async(args:any)=>{const invoice=findInvoice(args.invoiceId);return {root:'downloads',path:await download(new Blob([JSON.stringify(invoice,null,2)],{type:'application/json'}),'json',invoice.details.invoiceNumber)};},
 };
 return Object.entries(handlers).map(([name,handler])=>actions.handle(name,async(args,call)=>{
  try{return {ok:true,output:await handler(args,call)};}
  catch(error){return {error:{code:'invoice_error',message:(error as Error).message}};}
 }));
}
