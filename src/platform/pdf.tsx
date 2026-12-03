import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import html2canvas from 'html2canvas';
import {jsPDF} from 'jspdf';
import {getInvoiceTemplate} from '@/lib/helpers';
import {buildInvoiceLabels} from '@/app/components/templates/invoice-pdf/invoiceLabels';
import {getMessages} from '@/i18n/messages';
import type {InvoiceType} from '@/types';

/** Render the same upstream template, fonts and values as live preview.
 * Raster PDF avoids Chromium and retains rendered Unicode glyphs. */
let rendering=false;
export async function generateLocalPdf(data: InvoiceType, locale: string) {
  if(rendering)throw new Error('A PDF export is already running; try again when it finishes');
  const Template = await getInvoiceTemplate(data.details.pdfTemplate);
  if (!Template) throw new Error('Unknown invoice template');
  if(rendering)throw new Error('A PDF export is already running; try again when it finishes');
  rendering=true;
  const host = document.createElement('div');
  host.style.cssText='position:absolute;left:-10000px;top:0;width:794px;background:white;pointer-events:none';
  host.className='pdf-capture';document.body.append(host);
  const root=createRoot(host);
  try {
    const labels=buildInvoiceLabels(await getMessages(locale));
    flushSync(()=>root.render(<Template {...data} locale={locale} labels={labels}/>));
    await document.fonts.ready;
    await Promise.all(Array.from(host.querySelectorAll('img')).map(img=>img.complete ? Promise.resolve():new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(new Error('Invoice image could not load'));})));
    if(host.scrollHeight>18000) throw new Error('Invoice is too long; split it into smaller invoices.');
    console.info('PDF: drawing template');
    const canvas=await html2canvas(host,{scale:1.5,backgroundColor:'#ffffff',logging:false,windowWidth:1280,removeContainer:false});
    if(!canvas.width || !canvas.height) throw new Error('PDF renderer returned an empty image');
    const pdf=new jsPDF({unit:'mm',format:'a4',compress:true});
    const pageHeight=Math.ceil(canvas.width*297/210);
    const images:string[]=[];
    for(let y=0;y<canvas.height;y+=pageHeight){
      const part=document.createElement('canvas');part.width=canvas.width;part.height=Math.min(pageHeight,canvas.height-y);
      const ctx=part.getContext('2d');if(!ctx) throw new Error('Canvas unavailable');
      ctx.drawImage(canvas,0,y,part.width,part.height,0,0,part.width,part.height);
      const image=part.toDataURL('image/png');if(image==='data:,') throw new Error('Image encoding failed');
      images.push(image);if(y)pdf.addPage();pdf.addImage(image,'PNG',0,0,210,part.height*210/part.width);
    }
    pdf.setProperties({title:`Invoice ${data.details.invoiceNumber}`,creator:'Invoify for Dopame OS'});
    return {blob:pdf.output('blob'),images};
  } finally {root.unmount();host.remove();rendering=false;}
}
