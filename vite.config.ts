import './scripts/prepare-source.mjs';
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath, URL} from 'node:url';
export default defineConfig({plugins:[react(),{name:'dopame-canvas-without-iframe',enforce:'pre',transform(code,id){
 if(!id.includes('/html2canvas/dist/html2canvas.esm.js'))return;
 const original='this.documentElement = this.cloneNode(element.ownerDocument.documentElement, false);';
 if(!code.includes(original))throw new Error('html2canvas adaptation no longer matches pinned dependency');
 code=code.replace(original,'this.documentElement = element.ownerDocument.documentElement; this.clonedReferenceElement = element;');
 code=code.replace('DocumentCloner.prototype.toIFrame = function (ownerDocument, windowSize) {','DocumentCloner.prototype.toIFrame = function (ownerDocument, windowSize) { return Promise.resolve(ownerDocument.createElement("div"));');
 return code;
 }}],base:'./',publicDir:'upstream/public',resolve:{alias:{'@/src':fileURLToPath(new URL('./src',import.meta.url)),'@':fileURLToPath(new URL('./.invoify-src',import.meta.url)),'next/navigation':fileURLToPath(new URL('./src/platform/navigation.ts',import.meta.url)),'next/link':fileURLToPath(new URL('./src/platform/Link.tsx',import.meta.url)),'next/image':fileURLToPath(new URL('./src/platform/Image.tsx',import.meta.url)),'next/dynamic':fileURLToPath(new URL('./src/platform/dynamic.tsx',import.meta.url))}},define:{'process.env':JSON.stringify({NODE_ENV:'production'})},build:{rollupOptions:{external:[/^acde:/]}}});
