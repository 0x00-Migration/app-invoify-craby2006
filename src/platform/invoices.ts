import {formatPriceToString} from '@/lib/helpers';
import {InvoiceSchema} from '@/lib/schemas';
import {normalizeInvoice} from './amounts';
import type {InvoiceType} from '@/types';
export function validateInvoice(value:unknown):InvoiceType{
 if(JSON.stringify(value).length>4_000_000)throw new Error('Invoice exceeds 4 MB limit');
 const parsed=normalizeInvoice(InvoiceSchema.parse(value));
 if(parsed.details.totalAmount<0 || parsed.details.totalAmount>1_000_000_000)throw new Error('Invoice total must be between 0 and 1,000,000,000');
 if(parsed.details.totalAmountInWords)parsed.details.totalAmountInWords=formatPriceToString(parsed.details.totalAmount,parsed.details.currency);
 return parsed;
}
export function listInvoices():InvoiceType[]{
 const parsed=JSON.parse(localStorage.getItem('savedInvoices')||'[]');
 if(!Array.isArray(parsed))throw new Error('Saved invoice data is invalid; original storage was preserved');
 return parsed.map(validateInvoice);
}
export function findInvoice(id:unknown){
 if(typeof id!=='string'||!id.trim()||id.length>100)throw new Error('invoiceId must be a non-empty string of at most 100 characters');
 const invoice=listInvoices().find(i=>i.details.invoiceNumber===id);
 if(!invoice)throw new Error('Invoice not found');return invoice;
}
export function persistInvoice(value:unknown,overwrite=true){
 const invoice=validateInvoice(value),all=listInvoices();
 const index=all.findIndex(i=>i.details.invoiceNumber===invoice.details.invoiceNumber);
 if(index>=0&&!overwrite)throw new Error('Invoice already exists; set overwrite=true explicitly to replace it');
 if(index<0)all.push(invoice);else all[index]=invoice;
 localStorage.setItem('savedInvoices',JSON.stringify(all));
 window.dispatchEvent(new Event('invoify:saved'));return invoice;
}
