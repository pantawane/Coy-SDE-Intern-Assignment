"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {House,Compass,Heart,LockKeyhole} from "lucide-react";
export function Navigation(){
 const path=usePathname();
 return <header className="site-head"><div className="head-inner">
   <Link href="/discover" className="wordmark" aria-label="Coy Discover"><Heart aria-hidden="true" fill="currentColor"/>coy</Link>
   <nav className="primary" aria-label="Main navigation">{[[House,"Home","/home"],[Compass,"Discover","/discover"]].map(([IconRaw,label,url])=>{
    const Icon=IconRaw as typeof House;const active=path.startsWith(String(url));
    return <Link key={String(url)} href={String(url)} aria-current={active?"page":undefined}><Icon size={17}/>{String(label)}</Link>;
   })}</nav>
   <span className="private-note"><LockKeyhole size={14}/> Private likes</span>
 </div></header>;
}
