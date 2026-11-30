"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { LogOut } from "lucide-react";

export type MobileNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

/**
 * Phone-only navigation (hidden from md up, where the sidebar takes over):
 * a slim top bar with the logo, name and log out, plus a bottom tab bar.
 */
export function MobileNav({
  items,
  mailHref,
  unreadCount = 0,
  initials,
  firstName,
  subtitle,
  onLogOut,
}: {
  items: MobileNavItem[];
  mailHref: string;
  unreadCount?: number;
  initials: string;
  firstName: string;
  subtitle: string;
  onLogOut: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white px-4 pb-2.5 pt-[calc(env(safe-area-inset-top)+0.625rem)] md:hidden">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-sky-700 text-lg font-bold text-white">
          A
        </span>
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          <p className="truncate text-sm font-semibold text-slate-900">{firstName}</p>
          <p className="truncate text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-700">
          {initials}
        </span>
        <button
          type="button"
          onClick={onLogOut}
          aria-label="Log out"
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-slate-500 active:bg-slate-100"
        >
          <LogOut className="size-5" aria-hidden />
        </button>
      </header>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {items.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[10px] leading-tight ${
                active ? "font-semibold text-sky-700" : "font-medium text-slate-500"
              }`}
            >
              <span className="relative">
                <Icon className="size-5" aria-hidden />
                {href === mailHref && unreadCount > 0 && (
                  <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </span>
              <span className="w-full truncate text-center">{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
