import React from 'react';
export default function Image({priority,fill,src,...props}:any){return <img {...props} src={typeof src === 'string'?src:src.src} />}
