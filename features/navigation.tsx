"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Compass, Heart, LockKeyhole } from "lucide-react";
const tabs = [
  { icon: House, label: "Home", href: "/home" },
  { icon: Compass, label: "Discover", href: "/discover" },
];
export function Navigation() {
  const path = usePathname();
  return (
    <header className="site-head">
      <div className="head-inner">
        <Link href="/discover" className="wordmark" aria-label="Coy Discover">
          <Heart aria-hidden="true" fill="currentColor" />
          coy
        </Link>
        <nav className="primary" aria-label="Main navigation">
          {tabs.map(({ icon: Icon, label, href }) => {
            const active = path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={17} />
                {label}
              </Link>
            );
          })}
        </nav>
        <span className="private-note">
          <LockKeyhole size={14} /> Private likes
        </span>
      </div>
    </header>
  );
}
