import {test,expect} from 'bun:test';
import {roundMoney,totals} from '../../src/platform/amounts';
import {InvoiceSchema} from '../../lib/schemas';
test('currency rounding and upstream charge order',()=>{
 expect(roundMoney(1.005)).toBe(1.01);
 expect(totals([{quantity:3,unitPrice:0.1},{quantity:2,unitPrice:19.99}],10,'percentage',13,'percentage',5,'amount')).toEqual({subTotal:40.28,totalAmount:45.96});
});
test('fractional quantities and empty input remain finite',()=>{
 expect(totals([{quantity:0.5,unitPrice:9.99}]).totalAmount).toBe(5);
 expect(totals([{quantity:'',unitPrice:''}]).totalAmount).toBe(0);
 expect(totals([{quantity:NaN,unitPrice:Infinity}]).totalAmount).toBe(0);
});
test('100 percent discount gives zero before fixed shipping',()=>{
 expect(totals([{quantity:1,unitPrice:99}],100,'percentage',0,'amount',5,'amount').totalAmount).toBe(5);
});

import {validateInvoice} from '../../src/platform/invoices';
import fixture from '../fixtures/invoice.json';
test('untrusted derived totals are recalculated',()=>{
 const invoice=structuredClone(fixture);invoice.details.totalAmount=9999;
 expect(validateInvoice(invoice).details.totalAmount).toBe(39.98);
});
test('invalid rates, non-finite amounts and empty item lists are rejected',()=>{
 for(const rate of [-1,101,Infinity]){
  const invoice=structuredClone(fixture);invoice.details.taxDetails={amount:rate,amountType:'percentage',taxID:''} as any;
  expect(()=>validateInvoice(invoice)).toThrow();
 }
 const empty=structuredClone(fixture);empty.details.items=[];
 expect(()=>validateInvoice(empty)).toThrow();
});

test('schema-minimal invoice omitting derived fields is accepted and recalculated',()=>{
 const minimal=structuredClone(fixture) as any;
 delete minimal.details.subTotal;
 delete minimal.details.totalAmount;
 delete minimal.details.totalAmountInWords;
 for(const item of minimal.details.items){
  delete item.total;
 }
 const validated=validateInvoice(minimal);
 expect(validated.details.items[0].total).toBe(39.98);
 expect(validated.details.subTotal).toBe(39.98);
 expect(validated.details.totalAmount).toBe(39.98);
 expect(validated.details.totalAmountInWords).toBe('');
});

test('explicitly invalid derived fields are still rejected',()=>{
 const badTotal=structuredClone(fixture) as any;
 badTotal.details.items[0].total='not-a-number';
 expect(()=>validateInvoice(badTotal)).toThrow();
 const badInvoiceTotal=structuredClone(fixture) as any;
 badInvoiceTotal.details.totalAmount=-5;
 expect(()=>validateInvoice(badInvoiceTotal)).toThrow();
});
