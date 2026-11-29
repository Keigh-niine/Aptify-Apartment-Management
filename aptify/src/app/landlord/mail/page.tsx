import { LandlordMailBoard } from "@/components/landlord/mail/mail-board";
import { NewAnnouncementButton } from "@/components/landlord/mail/new-announcement-button";
import type { AnnouncementRow, UnitOption } from "@/lib/announcements";
import { getLandlordContext } from "@/lib/landlord";
import {
  LANDLORD_NOTIFICATION_TYPES,
  landlordNotificationAction,
  type LandlordMailItem,
  type LandlordNotificationType,
} from "@/lib/landlord-mail";

export const instant = false;

type Notice = {
  id: string;
  type: LandlordNotificationType;
  title: string;
  body: string | null;
  maintenance_request_id: string | null;
  read_at: string | null;
  created_at: string;
  units: { label: string } | { label: string }[] | null;
};

export default async function LandlordMailPage() {
  const { supabase, user, property } = await getLandlordContext();

  const [announcementsRes, unitsRes, noticesRes] = await Promise.all([
    supabase
      .from("announcements")
      .select("id, title, body, audience, status, published_at, created_at, announcement_units(unit_id)")
      .eq("property_id", property.id),
    supabase.from("units").select("id, label").eq("property_id", property.id),
    supabase
      .from("notifications")
      .select("id, type, title, body, maintenance_request_id, read_at, created_at, units(label)")
      .eq("recipient_id", user.id)
      .in("type", [...LANDLORD_NOTIFICATION_TYPES])
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const failed = announcementsRes.error || noticesRes.error;
  if (announcementsRes.error) console.error("announcements failed:", announcementsRes.error.message);
  if (noticesRes.error) console.error("notifications failed:", noticesRes.error.message);

  const units = ((unitsRes.data ?? []) as UnitOption[]).sort((a, b) =>
    a.label.localeCompare(b.label, undefined, { numeric: true })
  );

  const unitLabel = (u: Notice["units"]) => (Array.isArray(u) ? u[0]?.label : u?.label);

  const inbox: LandlordMailItem[] = ((noticesRes.data ?? []) as Notice[]).map((n) => ({
    key: `n-${n.id}`,
    folder: "inbox",
    id: n.id,
    sender: unitLabel(n.units) ?? "Tenant",
    subject: n.title,
    body: n.body ?? "",
    date: n.created_at,
    unread: !n.read_at,
    action: landlordNotificationAction(n.type, n.maintenance_request_id),
  }));

  const announcements: LandlordMailItem[] = ((announcementsRes.data ?? []) as AnnouncementRow[]).map((a) => ({
    key: `a-${a.id}`,
    folder: a.status === "published" ? "sent" : "drafts",
    id: a.id,
    sender:
      a.audience === "property"
        ? "To: Whole property"
        : `To: ${a.announcement_units.length} unit${a.announcement_units.length === 1 ? "" : "s"}`,
    subject: a.title,
    body: a.body,
    date: a.status === "published" ? (a.published_at ?? a.created_at) : a.created_at,
    unread: false,
    announcement: a,
  }));

  const items = [...inbox, ...announcements].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[30px] font-bold text-slate-900">Mail</h1>
          <p className="text-[15px] text-slate-500">Updates from your tenants and the announcements you send</p>
        </div>
        <NewAnnouncementButton propertyId={property.id} units={units} />
      </div>

      {failed && (
        <p className="rounded-xl bg-red-100 p-4 text-sm font-medium text-red-800">
          Some messages couldn&apos;t be loaded. Please refresh and try again.
        </p>
      )}

      <LandlordMailBoard userId={user.id} items={items} units={units} propertyId={property.id} />
    </div>
  );
}
