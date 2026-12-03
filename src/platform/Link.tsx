import React from 'react';
export default function Link({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>){return <a {...props} href={href === '/' ? '#' : href}>{children}</a>}
