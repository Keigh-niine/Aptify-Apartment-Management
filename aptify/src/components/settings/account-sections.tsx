import { createClient } from "@/lib/supabase/server";
import { AccountCard } from "./account-card";
import { TranslationLanguageCard } from "./translation-language-card";
import { PasswordCard } from "./password-card";
import { ProfileCard } from "./profile-card";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// The Profile page, the same for landlords and tenants
export async function ProfileSection({
  supabase,
  userId,
  email,
}: {
  supabase: Supabase;
  userId: string;
  email: string;
}) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, last_name, phone")
    .eq("id", userId)
    .single();

  return (
    <ProfileCard
      userId={userId}
      email={email}
      initial={{
        firstName: profile?.first_name ?? "",
        lastName: profile?.last_name ?? "",
        phone: profile?.phone ?? "",
      }}
    />
  );
}

export async function TranslationLanguageSection({
  supabase,
  userId,
}: {
  supabase: Supabase;
  userId: string;
}) {
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("translation_language")
    .eq("id", userId)
    .single();

  if (error || !profile) {
    console.error("Could not load translation language preference:", error?.message ?? "Profile not found");
    return (
      <p role="alert" className="rounded-xl bg-red-100 p-4 text-sm font-medium text-red-800">
        Couldn&apos;t load your translation language. Please refresh the page and try again.
      </p>
    );
  }

  return <TranslationLanguageCard userId={userId} initialLanguage={profile.translation_language} />;
}

// The Security page: password, then the delete-account action
export function SecuritySection({ role, email }: { role: "landlord" | "tenant"; email: string }) {
  return (
    <>
      <PasswordCard email={email} />
      <AccountCard role={role} />
    </>
  );
}
