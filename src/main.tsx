import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {IntlProvider} from 'use-intl';
import Providers from '@/contexts/Providers';
import {WizardProvider} from '@/contexts/WizardContext';
import {InvoiceMain,BaseNavbar} from '@/app/components';
import {Toaster} from '@/components/ui/toaster';
import {getMessages} from '@/i18n/messages';
import {dirForLocale} from '@/lib/variables';
import '@/app/globals.css';
import './fonts.css';
import {registerActions} from './platform/actions';

class ErrorBoundary extends React.Component<React.PropsWithChildren,{error:string}> {
  state={error:''};
  static getDerivedStateFromError(error:Error){return {error:error.message};}
  render(){return this.state.error ? <main role="alert" className="p-8"><h1>Invoify could not open</h1><p>{this.state.error}</p><p>Your stored data has not been deleted. Export a backup before clearing application storage.</p><button onClick={()=>location.reload()}>Retry</button></main>:this.props.children;}
}
function App(){
  useEffect(()=>{const off=registerActions();return ()=>off.forEach(fn=>fn());},[]);
  const [locale,setLocale]=useState(localStorage.getItem('invoify:locale')||'en');
  const [error,setError]=useState('');
  useEffect(()=>{const report=(e:Event)=>setError((e as CustomEvent).detail);window.addEventListener('invoify:error',report);return ()=>window.removeEventListener('invoify:error',report);},[]);
  const [messages,setMessages]=useState<any>();
  useEffect(()=>{const change=()=>setLocale(localStorage.getItem('invoify:locale')||'en');window.addEventListener('invoify:locale',change);return ()=>window.removeEventListener('invoify:locale',change);},[]);
  useEffect(()=>{let active=true;getMessages(locale).then(m=>{if(active){setMessages(m);document.documentElement.lang=locale;document.documentElement.dir=dirForLocale(locale);}}).catch(error=>setError(error.message));return ()=>{active=false};},[locale]);
  if(!messages)return <p role="status">Loading Invoify…</p>;
  return <IntlProvider locale={locale} messages={messages}><Providers><BaseNavbar/>{error && <div role="alert" className="p-4 bg-destructive text-white">{error}<button className="ml-4 underline" onClick={()=>setError('')}>Dismiss</button></div>}<main className="container py-6 pb-28 md:py-10 xl:pb-10 shell:max-w-none shell:px-0 shell:py-0 shell:pb-0"><WizardProvider><InvoiceMain/></WizardProvider></main><Toaster/></Providers></IntlProvider>;
}
createRoot(document.getElementById('root')!).render(<ErrorBoundary><App/></ErrorBoundary>);
