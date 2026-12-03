import React,{lazy,Suspense} from 'react';
export default function dynamic<P extends object = any>(load:()=>Promise<any>,options:any={}){const C=lazy(load);return function Dynamic(props:P){return <Suspense fallback={options.loading ? options.loading():null}><C {...props}/></Suspense>}}
