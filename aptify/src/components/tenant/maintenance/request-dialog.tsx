"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { TicketDialog } from "@/components/landlord/maintenance/ticket-dialog";
import { TranslateText } from "@/components/translate-text";
import { createClient } from "@/lib/supabase/client";
import { cap, statusChip, type Status } from "@/lib/tenant-maintenance";
import { LocalTime } from "./local-time";
import type { MaintenanceMailRow } from "./maintenance-inbox";
import { CommentForm, ReopenButton, ResolveButton } from "./request-actions";

type Event = { id: string; status: Status; note: string | null; created_at: string };
type Comment = { id: string; author_id: string; body: string; created_at: string };
type Detail = {
  preferred_time: string | null;
  visit_at: string | null;
  events: Event[];
  comments: Comment[];
  photoUrls: string[];
};

// A request opened from the list, as an overlay. Same content as the full request page.
export function RequestDialog({
  row,
  userId,
  onClose,
}: {
  row: MaintenanceMailRow;
  userId: string;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [req, events, photos, comments] = await Promise.all([
      supabase.from("maintenance_requests").select("preferred_time, visit_at").eq("id", row.id).maybeSingle(),
      supabase
        .from("maintenance_events")
        .select("id, status, note, created_at")
        .eq("request_id", row.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("maintenance_photos")
        .select("storage_path, created_at")
        .eq("request_id", row.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("maintenance_comments")
        .select("id, author_id, body, created_at")
        .eq("request_id", row.id)
        .order("created_at", { ascending: true }),
    ]);

    if (req.error || events.error || photos.error || comments.error) {
      setFailed(true);
      return;
    }

    // The photo bucket is private, so each photo needs a temporary link
    const paths = ((photos.data ?? []) as { storage_path: string }[]).map((p) => p.storage_path);
    const photoUrls: string[] = [];
    if (paths.length > 0) {
      const { data: signed } = await supabase.storage.from("maintenance-photos").createSignedUrls(paths, 3600);
      (signed ?? []).forEach((s: { signedUrl?: string | null }) => {
        if (s.signedUrl) photoUrls.push(s.signedUrl);
      });
    }

    setFailed(false);
    setDetail({
      preferred_time: req.data?.preferred_time ?? null,
      visit_at: req.data?.visit_at ?? null,
      events: (events.data ?? []) as Event[],
      comments: (comments.data ?? []) as Comment[],
      photoUrls,
    });
  }, [row.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const status = row.status;
  const chip = statusChip[status];

  // Progress: what happened, then what is still to come
  const done: Event[] = detail?.events.length
    ? detail.events
    : [{ id: "received", status: "new", note: "Request received", created_at: row.created_at }];
  const lastAssigned = [...done].reverse().find((e) => e.status === "assigned");

  const upcoming: { title: string; sub: string }[] = [];
  if (status === "new") upcoming.push({ title: "Staff is assigned", sub: "You see who is coming and when" });
  if (status !== "resolved") {
    upcoming.push({ title: "Resolved", sub: "Tap Mark as resolved once the repair is done" });
  }

  return (
    <TicketDialog labelledBy="request-title" onClose={onClose}>
      <section className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="request-title" className="text-xl font-bold text-slate-900">
            {row.title}
          </h2>
          <div className="flex shrink-0 items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${chip.cls}`}>{chip.text}</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          {cap(row.category)} · {cap(row.urgency)} · Submitted{" "}
          <LocalTime iso={row.created_at} options={{ month: "long", day: "numeric" }} />
        </p>

        <p className="whitespace-pre-line text-sm leading-[22px] text-slate-700">{row.description}</p>
        <TranslateText text={`${row.title}\n\n${row.description}`} />

        {failed ? (
          <p className="rounded-xl bg-red-100 p-3 text-sm font-medium text-red-800">
            Couldn&apos;t load the rest of this request. Close it and try again.
          </p>
        ) : !detail ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : (
          <>
            {detail.preferred_time && (
              <p className="text-xs text-slate-500">Preferred time: {detail.preferred_time}</p>
            )}

            {detail.photoUrls.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {detail.photoUrls.map((url, i) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Photo ${i + 1} of the problem`}
                      className="h-[90px] w-[120px] rounded-lg border border-slate-200 bg-slate-100 object-cover"
                    />
                  </a>
                ))}
              </div>
            )}

            {/* Progress */}
            <div className="flex flex-col gap-3.5">
              <h3 className="text-base font-bold text-slate-900">Progress</h3>

              {done.map((e) => (
                <div key={e.id} className="flex items-start gap-3">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-sky-700 text-[11px] font-bold text-white">
                    ✓
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <p className="text-sm font-semibold text-slate-900">
                      {e.note ?? (e.status === "resolved" ? "Resolved" : "Update")}
                    </p>
                    <p className="text-xs text-slate-500">
                      <LocalTime iso={e.created_at} />
                      {lastAssigned?.id === e.id && detail.visit_at && status !== "new" && (
                        <>
                          {" · Visit set for "}
                          <LocalTime iso={detail.visit_at} />
                        </>
                      )}
                    </p>
                  </div>
                </div>
              ))}

              {upcoming.map((u) => (
                <div key={u.title} className="flex items-start gap-3">
                  <span className="size-5 shrink-0 rounded-full border border-slate-300 bg-white" />
                  <div className="flex flex-col gap-0.5">
                    <p className="text-sm font-medium text-slate-500">{u.title}</p>
                    <p className="text-xs text-slate-500">{u.sub}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Comments */}
            <div className="flex flex-col gap-3">
              <h3 className="text-base font-bold text-slate-900">Comments</h3>
              {detail.comments.length === 0 && <p className="text-sm text-slate-500">No comments yet.</p>}
              {detail.comments.map((c) => (
                <div key={c.id} className="flex flex-col gap-0.5 rounded-[10px] bg-slate-50 px-3 py-2.5">
                  <p className="text-xs font-semibold text-slate-900">
                    {c.author_id === userId ? "You" : "Landlord"}
                    <span className="ml-2 font-normal text-slate-500">
                      <LocalTime iso={c.created_at} />
                    </span>
                  </p>
                  <p className="whitespace-pre-line text-[13px] text-slate-600">{c.body}</p>
                  <TranslateText text={c.body} />
                </div>
              ))}
              <CommentForm requestId={row.id} userId={userId} onDone={load} />
            </div>
          </>
        )}

        {/* Stays at the bottom of the overlay while the content scrolls */}
        <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-wrap items-center gap-3 border-t border-slate-100 bg-white px-6 py-4">
          {status === "resolved" ? (
            <>
              <p className="text-xs text-slate-500">Not fixed? You can comment or reopen it.</p>
              <ReopenButton requestId={row.id} onDone={load} />
            </>
          ) : (
            <>
              <ResolveButton requestId={row.id} onDone={load} />
              <p className="text-xs text-slate-500">Tap this once the repair is done.</p>
            </>
          )}
        </div>
      </section>
    </TicketDialog>
  );
}