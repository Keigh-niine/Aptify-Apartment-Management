import { notFound } from "next/navigation";
import { ProfileSection, SecuritySection } from "@/components/settings/account-sections";
import { SettingsSubpage } from "@/components/settings/settings-subpage";
import { getTenantContext } from "@/lib/tenant";
import { isSection } from "@/lib/settings-sections";

export const instant = false;

export default async function TenantSettingsSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isSection("tenant", section)) notFound();

  const { supabase, user } = await getTenantContext();
  const email = user.email ?? "";

  return (
    <SettingsSubpage role="tenant" slug={section}>
      {section === "profile" ? (
        <ProfileSection supabase={supabase} userId={user.id} email={email} />
      ) : (
        <SecuritySection role="tenant" email={email} />
      )}
    </SettingsSubpage>
  );
}
