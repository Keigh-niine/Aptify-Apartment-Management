import { createClient } from "@/lib/supabase/server";
import { AccountCard } from "./account-card";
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

// The Security page: password, then the delete-account action
export function SecuritySection({ role, email }: { role: "landlord" | "tenant"; email: string }) {
  return (
    <>
      <PasswordCard email={email} />
      <AccountCard role={role} />
    </>
  );
}
