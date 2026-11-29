import { SettingsHub, type HubBadge } from "@/components/settings/settings-hub";
import { getLandlordContext } from "@/lib/landlord";
import type { SectionSlug } from "@/lib/settings-sections";

export const instant = false;

export default async function SettingsPage() {
  const { supabase, user } = await getLandlordContext();

  // Which online payment methods are set up
  const { data: accounts } = await supabase.from("payment_accounts").select("method").eq("owner_id", user.id);
  const setUp = new Set((accounts ?? []).map((a) => a.method as string));

  const badge = (method: "gcash" | "maya"): HubBadge =>
    setUp.has(method) ? { text: "Active", tone: "green" } : { text: "Not set up", tone: "gray" };
  const badges: Partial<Record<SectionSlug, HubBadge>> = { gcash: badge("gcash"), maya: badge("maya") };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold text-slate-900">Settings</h1>
        <p className="text-[15px] text-slate-500">Manage your account, property and online payment</p>
      </div>
      <SettingsHub role="landlord" badges={badges} />
    </div>
  );
}