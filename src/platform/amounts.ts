import type {InvoiceType} from '@/types';
export const roundMoney=(n:number)=>Number.isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:0;
const safe=(n:unknown)=>Number.isFinite(Number(n)) ? Math.min(1_000_000,Math.max(0,Number(n))):0;
/** Upstream order: rounded line amounts, discount, tax, then shipping. */
export function totals(items:{quantity:unknown;unitPrice:unknown}[],discount=0,discountType='amount',tax=0,taxType='amount',shipping=0,shippingType='amount'){
 const subTotal=roundMoney(items.reduce((sum,item)=>sum+roundMoney(safe(item.quantity)*safe(item.unitPrice)),0));
 let total=roundMoney(subTotal-(discountType==='percentage'?roundMoney(subTotal*Math.min(100,safe(discount))/100):safe(discount)));
 total=roundMoney(total+(taxType==='percentage'?roundMoney(total*Math.min(100,safe(tax))/100):safe(tax)));
 total=roundMoney(total+(shippingType==='percentage'?roundMoney(total*Math.min(100,safe(shipping))/100):safe(shipping)));
 return {subTotal,totalAmount:total};
}
export function normalizeInvoice(data:InvoiceType):InvoiceType {
 const copy=structuredClone(data),d=copy.details;
 d.items=d.items.map(i=>({...i,total:roundMoney(Number(i.quantity)*Number(i.unitPrice))}));
 Object.assign(d,totals(d.items,d.discountDetails?.amount,d.discountDetails?.amountType,d.taxDetails?.amount,d.taxDetails?.amountType,d.shippingDetails?.cost,d.shippingDetails?.costType));
 return copy;
}
