import { notFound } from "next/navigation";
import { ProfileSection, SecuritySection, TranslationLanguageSection } from "@/components/settings/account-sections";
import { PropertyInfo } from "@/components/settings/property-info";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsSubpage } from "@/components/settings/settings-subpage";
import { getTenantContext } from "@/lib/tenant";
import { isSection } from "@/lib/settings-sections";
import type { TenantPropertyInfo } from "@/lib/tenant-property";

export const instant = false;

export default async function TenantSettingsSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isSection("tenant", section)) notFound();

  const { supabase, user } = await getTenantContext();
  const email = user.email ?? "";

  let propertyInfo: TenantPropertyInfo | null = null;
  if (section === "property-info") {
    const { data } = await supabase.rpc("tenant_property_info");
    propertyInfo = (data ?? null) as TenantPropertyInfo | null;
  }

  return (
    <SettingsSubpage role="tenant" slug={section}>
      {section === "profile" ? (
        <ProfileSection supabase={supabase} userId={user.id} email={email} />
      ) : section === "translation-language" ? (
        <TranslationLanguageSection supabase={supabase} userId={user.id} />
      ) : section === "property-info" ? (
        propertyInfo ? (
          <PropertyInfo info={propertyInfo} />
        ) : (
          <SettingsCard title="Couldn't load your property information">
            <p className="text-sm text-slate-500">Something went wrong. Please refresh the page and try again.</p>
          </SettingsCard>
        )
      ) : (
        <SecuritySection role="tenant" email={email} />
      )}
    </SettingsSubpage>
  );
}
