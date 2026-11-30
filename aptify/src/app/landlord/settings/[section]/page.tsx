import { notFound } from "next/navigation";
import { ProfileSection, SecuritySection, TranslationLanguageSection } from "@/components/settings/account-sections";
import { PaymentMethodCard } from "@/components/settings/payment-method-card";
import { PropertyCard } from "@/components/settings/property-card";
import { SettingsSubpage } from "@/components/settings/settings-subpage";
import { UnitsCard } from "@/components/settings/units-card";
import { getLandlordContext } from "@/lib/landlord";
import type { PaymentAccountView } from "@/lib/payments";
import { isSection } from "@/lib/settings-sections";
import type { PropertyType } from "@/lib/signup";
import type { UnitRow } from "@/lib/units";

export const instant = false;

export default async function LandlordSettingsSection({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isSection("landlord", section)) notFound();

  const { supabase, user, property } = await getLandlordContext();
  const email = user.email ?? "";

  let content: React.ReactNode = null;

  if (section === "profile") {
    content = <ProfileSection supabase={supabase} userId={user.id} email={email} />;
  }

  if (section === "security") {
    content = <SecuritySection role="landlord" email={email} />;
  }

  if (section === "translation-language") {
    content = <TranslationLanguageSection supabase={supabase} userId={user.id} />;
  }

  if (section === "property") {
    const { data } = await supabase
      .from("properties")
      .select("id, name, street_address, city, province, property_type")
      .eq("id", property.id)
      .single();

    content = data ? (
      <PropertyCard
        propertyId={data.id}
        initial={{
          name: data.name,
          street: data.street_address,
          city: data.city,
          province: data.province,
          type: data.property_type as PropertyType,
        }}
      />
    ) : (
      <p className="rounded-xl bg-red-100 p-4 text-sm font-medium text-red-800">
        Couldn&apos;t load your property. Please refresh and try again.
      </p>
    );
  }

  if (section === "units") {
    const { data, error } = await supabase.rpc("landlord_units", { p_property: property.id });
    if (error) console.error("landlord_units failed:", error.message);
    content = (
      <UnitsCard
        propertyId={property.id}
        units={(data ?? []) as UnitRow[]}
        loadError={error ? "Couldn't load your units. Please refresh and try again." : undefined}
      />
    );
  }

  if (section === "gcash" || section === "maya") {
    const { data: row, error } = await supabase
      .from("payment_accounts")
      .select("method, account_name, account_number, qr_path")
      .eq("owner_id", user.id)
      .eq("method", section)
      .maybeSingle();

    // The QR bucket is private, so the image needs a temporary link
    let qrUrl: string | null = null;
    if (row?.qr_path) {
      const { data: signed } = await supabase.storage.from("payment-qr").createSignedUrl(row.qr_path, 3600);
      qrUrl = signed?.signedUrl ?? null;
    }

    const account: PaymentAccountView | undefined = row
      ? {
          method: row.method,
          account_name: row.account_name,
          account_number: row.account_number,
          qr_path: row.qr_path,
          qr_url: qrUrl,
        }
      : undefined;

    content = (
      <PaymentMethodCard
        key={section}
        userId={user.id}
        method={section}
        account={account}
        loadError={error ? "Couldn't load your saved details." : undefined}
      />
    );
  }

  return (
    <SettingsSubpage role="landlord" slug={section}>
      {content}
    </SettingsSubpage>
  );
}