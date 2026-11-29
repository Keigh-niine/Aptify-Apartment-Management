import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { relatedFor, sections, type SectionSlug, type SettingsRole } from "@/lib/settings-sections";

// The page a Settings row opens: breadcrumb, description, the settings, then related settings
export function SettingsSubpage({
  role,
  slug,
  children,
}: {
  role: SettingsRole;
  slug: SectionSlug;
  children: React.ReactNode;
}) {
  const section = sections[slug];
  const related = relatedFor(role, slug);

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[28px] font-bold leading-tight">
        <Link href={`/${role}/settings`} className="text-slate-400 transition-colors hover:text-slate-700">
          Settings
        </Link>
        <ChevronRight className="size-6 text-slate-400" aria-hidden />
        <h1 className="text-slate-900">{section.title}</h1>
      </nav>

      <p className="max-w-[720px] text-[15px] leading-[22px] text-slate-500">{section.intro}</p>

      <div className="flex max-w-[860px] flex-col gap-5">{children}</div>

      {related.length > 0 && (
        <section className="flex max-w-[860px] flex-col gap-2.5 pt-2">
          <h2 className="text-base font-semibold text-slate-900">Related settings</h2>
          <div className="flex flex-col gap-2">
            {related.map((r) => {
              const Icon = r.icon;
              return (
                <Link
                  key={r.slug}
                  href={`/${role}/settings/${r.slug}`}
                  className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[15px] font-semibold text-slate-900">{r.title}</span>
                    <span className="truncate text-sm text-slate-500">{r.hub}</span>
                  </span>
                  <ChevronRight
                    className="size-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
