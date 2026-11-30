import { connection } from "next/server";
import { Sidebar } from "@/components/landlord/sidebar";
import { ToastProvider } from "@/components/toast";
import { getLandlordContext } from "@/lib/landlord";
import { LANDLORD_NOTIFICATION_TYPES } from "@/lib/landlord-mail";

export const instant = false;

export default async function LandlordLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const { supabase, user, profile, property } = await getLandlordContext();

  // Unread tenant updates, for the badge on Mail
  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", user.id)
    .in("type", [...LANDLORD_NOTIFICATION_TYPES])
    .is("read_at", null);
  const initials =
    `${profile?.first_name?.[0] ?? ""}${profile?.last_name?.[0] ?? ""}`.toUpperCase() || "LA";

  return (
    <ToastProvider>
      <div className="flex min-h-screen flex-col bg-slate-100 md:flex-row">
        <Sidebar
          initials={initials}
          firstName={profile?.first_name ?? "Landlord"}
          propertyName={property.name}
          unreadCount={unreadCount ?? 0}
        />
        <main className="min-w-0 flex-1 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:p-6 md:pb-6 lg:p-10">{children}</main>
      </div>
    </ToastProvider>
  );
}
