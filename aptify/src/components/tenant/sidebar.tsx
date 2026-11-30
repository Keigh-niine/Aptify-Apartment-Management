"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Mail,
  Receipt,
  Settings as SettingsIcon,
  Wrench,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { MobileNav } from "@/components/mobile-nav";

const nav = [
  { href: "/landlord", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/landlord/rent-ledger", label: "Rent ledger", icon: Receipt },
  { href: "/landlord/maintenance", label: "Maintenance", icon: Wrench },
  { href: "/landlord/mail", label: "Mail", icon: Mail },
  { href: "/landlord/units", label: "Units and invites", icon: Building2 },
  { href: "/landlord/settings", label: "Settings", icon: SettingsIcon },
];

export function Sidebar({
  initials,
  firstName,
  propertyName,
  unreadCount = 0,
}: {
  initials: string;
  firstName: string;
  propertyName: string;
  unreadCount?: number;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  // Labels fade out right away when collapsing, and fade in a beat after the
  // width has started growing when expanding. On phones the sidebar stays narrow.
  const label = `whitespace-nowrap transition-opacity duration-200 motion-reduce:transition-none ${
    collapsed ? "opacity-0" : "opacity-100 delay-100"
  }`;

  async function logOut() {
    try {
      await createClient().auth.signOut({ scope: "local" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <>
    <MobileNav
      items={nav}
      mailHref="/landlord/mail"
      unreadCount={unreadCount}
      initials={initials}
      firstName={firstName}
      subtitle={propertyName}
      onLogOut={logOut}
    />
    <aside
      className={`sticky top-0 flex h-screen max-md:hidden shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white px-5 py-6 transition-[width] duration-300 ease-in-out motion-reduce:transition-none ${
        collapsed ? "w-[77px]" : "w-[241px]"
      }`}
    >
      {/* Clicking the logo collapses or expands the sidebar */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="mb-5 flex cursor-pointer items-center gap-2.5 rounded-[10px] text-left outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-sky-700 text-xl font-bold text-white">
          A
        </span>
        <span className={`text-[22px] font-bold text-slate-900 ${label}`}>Aptify</span>
      </button>

      <nav className="flex flex-col gap-1.5">
        {nav.map(({ href, label: text, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? text : undefined}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-[10px] px-2 py-2.5 text-[15px] transition-colors ${
                active
                  ? "bg-sky-100 font-semibold text-sky-700"
                  : "font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span className="relative shrink-0">
                <Icon className="size-5" aria-hidden />
                {href === "/landlord/mail" && unreadCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </span>
              <span className={label}>{text}</span>
            </Link>
          );
        })}
      </nav>

      <div className="flex-1" />

      <button
        type="button"
        onClick={logOut}
        title={collapsed ? "Log out" : undefined}
        className="mb-3 flex cursor-pointer items-center gap-3 rounded-[10px] px-2 py-2.5 text-[15px] font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900"
      >
        <LogOut className="size-5 shrink-0" aria-hidden />
        <span className={label}>Log out</span>
      </button>

      <div className="flex items-center gap-2.5" title={collapsed ? firstName : undefined}>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[13px] font-bold text-sky-700">
          {initials}
        </span>
        <div className={`flex min-w-0 flex-col ${label}`}>
          <p className="max-w-[140px] truncate text-sm font-semibold text-slate-900">{firstName}</p>
          <p className="max-w-[140px] truncate text-xs text-slate-500">{propertyName}</p>
        </div>
      </div>
    </aside>
    </>
  );
}