"use client";

import { ChevronLeft, ChevronRight, RefreshCw, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TicketDialog } from "@/components/landlord/maintenance/ticket-dialog";
import { TranslateText } from "@/components/translate-text";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { AnnouncementRow, UnitOption } from "@/lib/announcements";
import {
  LANDLORD_NOTIFICATION_TYPES,
  type LandlordMailFolder,
  type LandlordMailItem,
} from "@/lib/landlord-mail";
import { fullDate, mailDate } from "@/lib/mail-date";
import { createClient } from "@/lib/supabase/client";
import { ComposeDialog } from "./compose-dialog";

const PAGE_SIZE = 50;

const emptyText: Record<LandlordMailFolder, string> = {
  inbox: "No updates from your tenants yet. New repair requests, comments and payment notices show up here.",
  sent: "You haven't posted any announcements yet.",
  drafts: "No drafts.",
};

export function LandlordMailBoard({
  userId,
  items,
  units,
  propertyId,
}: {
  userId: string;
  items: LandlordMailItem[];
  units: UnitOption[];
  propertyId: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [folder, setFolder] = useState<LandlordMailFolder>("inbox");
  const [page, setPage] = useState(0);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<AnnouncementRow | null>(null);
  const [busy, setBusy] = useState(false);

  const inboxUnread = items.filter((m) => m.folder === "inbox" && m.unread).length;
  const draftCount = items.filter((m) => m.folder === "drafts").length;
  const list = items.filter((m) => m.folder === folder);

  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = list.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const from = list.length === 0 ? 0 : current * PAGE_SIZE + 1;
  const to = current * PAGE_SIZE + shown.length;
  const opened = items.find((m) => m.key === openKey) ?? null;

  const folders: { value: LandlordMailFolder; label: string }[] = [
    { value: "inbox", label: inboxUnread > 0 ? `Inbox (${inboxUnread})` : "Inbox" },
    { value: "sent", label: "Sent" },
    { value: "drafts", label: draftCount > 0 ? `Drafts (${draftCount})` : "Drafts" },
  ];

  // Opening a tenant update marks it as read
  async function markRead(id: string) {
    await createClient()
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id)
      .eq("recipient_id", userId)
      .is("read_at", null);
    router.refresh(); // updates the unread badge in the sidebar
  }

  function open(m: LandlordMailItem) {
    setOpenKey(m.key);
    if (m.folder === "inbox" && m.unread) void markRead(m.id);
  }

  async function markAllRead() {
    setBusy(true);
    const { error } = await createClient()
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_id", userId)
      .in("type", [...LANDLORD_NOTIFICATION_TYPES])
      .is("read_at", null);
    setBusy(false);
    if (error) {
      toast("err", "Something went wrong. Please try again.");
      return;
    }
    router.refresh();
  }

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2">
          <button
            type="button"
            onClick={() => router.refresh()}
            aria-label="Refresh"
            title="Refresh"
            className="flex size-9 cursor-pointer items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
          >
            <RefreshCw className="size-[18px]" aria-hidden />
          </button>

          <div role="tablist" aria-label="Mail folder" className="flex gap-1">
            {folders.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={folder === f.value}
                onClick={() => {
                  setFolder(f.value);
                  setPage(0);
                }}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  folder === f.value ? "bg-sky-100 text-sky-800" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {folder === "inbox" && inboxUnread > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              disabled={busy}
              className="cursor-pointer rounded-full px-3 py-1.5 text-sm font-semibold text-sky-700 hover:bg-sky-50 disabled:opacity-60"
            >
              Mark all as read
            </button>
          )}

          <div className="ml-auto flex items-center gap-1 text-xs text-slate-600">
            <span className="mr-1">
              {from}–{to} of {list.length}
            </span>
            <button
              type="button"
              onClick={() => setPage(current - 1)}
              disabled={current === 0}
              aria-label="Newer"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full hover:bg-slate-100 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setPage(current + 1)}
              disabled={current >= pages - 1}
              aria-label="Older"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full hover:bg-slate-100 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </div>

        {/* Rows: unread tenant updates are bold on white, like unread mail */}
        {shown.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500">{emptyText[folder]}</p>
        ) : (
          <ul>
            {shown.map((m) => (
              <li key={m.key} className="border-b border-slate-100 last:border-b-0">
                <button
                  type="button"
                  onClick={() => open(m)}
                  className={`flex w-full cursor-pointer flex-col gap-0.5 px-4 py-3 text-left text-sm hover:shadow-[inset_1px_0_0_#cbd5e1,inset_-1px_0_0_#cbd5e1,0_1px_2px_rgba(15,23,42,0.15)] sm:flex-row sm:items-center sm:gap-4 ${
                    m.unread ? "bg-white" : "bg-slate-50"
                  }`}
                >
                  <span
                    className={`truncate sm:w-[180px] sm:shrink-0 ${
                      m.folder === "drafts"
                        ? "text-red-700"
                        : m.unread
                          ? "font-bold text-slate-900"
                          : "text-slate-700"
                    }`}
                  >
                    {m.folder === "drafts" ? "Draft" : m.sender}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className={m.unread ? "font-bold text-slate-900" : "text-slate-700"}>{m.subject}</span>
                    {m.body && <span className="text-slate-500"> – {m.body.replace(/\s+/g, " ")}</span>}
                  </span>
                  <span
                    suppressHydrationWarning
                    className={`shrink-0 text-xs sm:w-[72px] sm:text-right ${
                      m.unread ? "font-bold text-slate-900" : "text-slate-500"
                    }`}
                  >
                    {mailDate(m.date)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* An opened message */}
      {opened && opened.folder === "inbox" && (
        <TicketDialog labelledBy="mail-title" onClose={() => setOpenKey(null)}>
          <InboxMessage item={opened} onClose={() => setOpenKey(null)} />
        </TicketDialog>
      )}
      {opened && opened.announcement && (
        <TicketDialog labelledBy="mail-title" onClose={() => setOpenKey(null)}>
          <AnnouncementMessage
            item={opened}
            announcement={opened.announcement}
            units={units}
            onClose={() => setOpenKey(null)}
            onEdit={() => {
              setEditing(opened.announcement ?? null);
              setOpenKey(null);
            }}
          />
        </TicketDialog>
      )}

      {/* Editing an announcement */}
      {editing && (
        <ComposeDialog
          key={editing.id}
          propertyId={propertyId}
          units={units}
          editing={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close"
      title="Close"
      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
    >
      <X className="size-5" aria-hidden />
    </button>
  );
}

// A tenant update
function InboxMessage({ item, onClose }: { item: LandlordMailItem; onClose: () => void }) {
  return (
    <section className="flex flex-col gap-4 p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 id="mail-title" className="text-xl font-bold text-slate-900">
          {item.subject}
        </h2>
        <CloseButton onClose={onClose} />
      </div>

      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-700">
          {item.sender[0]}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold text-slate-900">{item.sender}</span>
          <span className="text-xs text-slate-500">{fullDate(item.date)}</span>
        </div>
      </div>

      {item.body && <p className="whitespace-pre-line text-sm leading-[22px] text-slate-700">{item.body}</p>}
      {(item.subject || item.body) && (
        <TranslateText text={[item.subject, item.body].filter(Boolean).join("\n\n")} />
      )}

      {item.action && (
        <Link
          href={item.action.href}
          className="inline-flex w-fit items-center justify-center rounded-[10px] bg-sky-700 px-5 py-[11px] text-sm font-semibold text-white hover:bg-sky-800"
        >
          {item.action.label}
        </Link>
      )}
    </section>
  );
}

// An announcement you sent, or a draft
function AnnouncementMessage({
  item,
  announcement,
  units,
  onClose,
  onEdit,
}: {
  item: LandlordMailItem;
  announcement: AnnouncementRow;
  units: UnitOption[];
  onClose: () => void;
  onEdit: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const draft = announcement.status === "draft";
  const labels = announcement.announcement_units
    .map((u) => units.find((x) => x.id === u.unit_id)?.label)
    .filter((l): l is string => !!l);
  const audience = announcement.audience === "property" ? "Whole property" : labels.join(", ") || "Specific units";

  async function remove() {
    setDeleting(true);
    const { error } = await createClient().from("announcements").delete().eq("id", announcement.id);
    setDeleting(false);
    if (error) {
      toast("err", "Something went wrong. Please try again.");
      return;
    }
    toast("ok", "Announcement deleted.");
    onClose();
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-4 p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 id="mail-title" className="text-xl font-bold text-slate-900">
          {announcement.title}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          {draft && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">Draft</span>
          )}
          <CloseButton onClose={onClose} />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-700">
          Y
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold text-slate-900">You</span>
          <span className="text-xs text-slate-500">
            To: {audience} · {draft ? "Not posted yet" : fullDate(item.date)}
          </span>
        </div>
      </div>

      <p className="whitespace-pre-line text-sm leading-[22px] text-slate-700">{announcement.body}</p>
      <TranslateText text={`${announcement.title}\n\n${announcement.body}`} />

      {/* Stays at the bottom of the overlay while the content scrolls */}
      <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-col gap-3 border-t border-slate-100 bg-white px-6 py-4">
        {confirming ? (
          <div className="flex flex-col gap-2 rounded-lg bg-red-50 p-3">
            <p className="text-[13px] text-red-800">
              {draft
                ? "Delete this draft?"
                : "Delete this announcement? It will be removed for all tenants and can't be undone."}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={remove}
                disabled={deleting}
                className="inline-flex cursor-pointer items-center justify-center rounded-[10px] bg-red-600 px-3.5 py-[7px] text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? "Deleting…" : "Yes, delete"}
              </button>
              <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(false)} disabled={deleting}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2.5">
            <Button type="button" onClick={onEdit}>
              Edit
            </Button>
            <Button type="button" variant="outline" onClick={() => setConfirming(true)}>
              Delete
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}