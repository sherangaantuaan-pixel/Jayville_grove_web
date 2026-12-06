"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AdminNavLinks({ items, groups }: { items: { href: string; label: string; group: string }[]; groups: string[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <>
      {groups.map((g) => (
        <div key={g} className="mt-3 first:mt-0">
          <p className="px-3 pb-1 font-label text-[0.62rem] tracking-[0.2em] text-gold-ink uppercase">{g}</p>
          <ul>
            {items
              .filter((i) => i.group === g)
              .map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={active(i.href) ? "page" : undefined}
                    className={`flex min-h-10 items-center rounded-sm px-3 text-sm transition-colors ${active(i.href) ? "bg-palm text-ivory" : "text-ink/85 hover:bg-sand/60"}`}
                  >
                    {i.label}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </>
  );
}
