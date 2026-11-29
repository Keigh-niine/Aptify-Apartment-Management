import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { groupOrder, sectionsFor, type SectionSlug, type SettingsRole } from "@/lib/settings-sections";

export type HubBadge = { text: string; tone: "green" | "gray" };

// The Settings list: one row per category, grouped by how they relate
export function SettingsHub({
  role,
  badges = {},
}: {
  role: SettingsRole;
  badges?: Partial<Record<SectionSlug, HubBadge>>; // a small status shown on a row, like "Active"
}) {
  const list = sectionsFor(role);
  const groups = groupOrder
    .map((group) => ({ group, items: list.filter((s) => s.group === group) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="flex max-w-[860px] flex-col gap-7">
      {groups.map(({ group, items }) => (
        <section key={group} className="flex flex-col gap-2.5">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{group}</h2>
          <div className="flex flex-col gap-2">
            {items.map((s) => {
              const Icon = s.icon;
              return (
                <Link
                  key={s.slug}
                  href={`/${role}/settings/${s.slug}`}
                  className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[15px] font-semibold text-slate-900">{s.title}</span>
                    <span className="truncate text-sm text-slate-500">{s.hub}</span>
                  </span>
                  {badges[s.slug] && (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        badges[s.slug]?.tone === "green"
                          ? "bg-green-100 text-green-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {badges[s.slug]?.text}
                    </span>
                  )}
                  <ChevronRight
                    className="size-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}