import type { AnnouncementRow } from "@/lib/announcements";

// What tenants' actions send to the landlord's inbox
export const LANDLORD_NOTIFICATION_TYPES = [
  "repair_request",
  "cash_notice",
  "tenant_joined",
  "rent_overdue",
] as const;

export type LandlordNotificationType = (typeof LANDLORD_NOTIFICATION_TYPES)[number];

export type LandlordMailFolder = "inbox" | "sent" | "drafts";

// One row in the landlord's Mail: a tenant update (inbox) or an announcement (sent or draft)
export type LandlordMailItem = {
  key: string;
  folder: LandlordMailFolder;
  id: string; // the notification's id, or the announcement's id
  sender: string;
  subject: string;
  body: string;
  date: string;
  unread: boolean;
  action?: { href: string; label: string }; // button shown when an inbox message is open
  announcement?: AnnouncementRow;
};

// The button inside an opened tenant update
export function landlordNotificationAction(
  type: LandlordNotificationType,
  maintenanceRequestId: string | null
): { href: string; label: string } {
  switch (type) {
    case "repair_request":
      return maintenanceRequestId
        ? { href: `/landlord/maintenance?request=${maintenanceRequestId}`, label: "View request" }
        : { href: "/landlord/maintenance", label: "Go to Maintenance" };
    case "tenant_joined":
      return { href: "/landlord/units", label: "View units" };
    default: // cash_notice, rent_overdue
      return { href: "/landlord/rent-ledger", label: "Open rent ledger" };
  }
}