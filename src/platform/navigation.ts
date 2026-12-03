export const useParams = () => ({locale:localStorage.getItem('invoify:locale') || 'en'});
export const usePathname = () => '/';
export const useRouter = () => ({refresh:()=>{},replace:(_path:unknown, options?:{locale?:string})=>{if(options?.locale){localStorage.setItem('invoify:locale',options.locale);window.dispatchEvent(new Event('invoify:locale'));}},push:()=>{}});
