"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TicketDialog } from "@/components/landlord/maintenance/ticket-dialog";
import { inputClass } from "@/components/landlord/units/ui";
import { SpeechInput } from "@/components/speech-input";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { AnnouncementRow, UnitOption } from "@/lib/announcements";
import { shortLabel } from "@/lib/signup";
import { createClient } from "@/lib/supabase/client";

type Audience = "property" | "units";
type Errors = { title?: string; message?: string; units?: string };

const audiences: { value: Audience; label: string }[] = [
  { value: "property", label: "Whole property" },
  { value: "units", label: "Specific units" },
];

// Writing or editing an announcement, as an overlay
export function ComposeDialog({
  propertyId,
  units,
  editing,
  onClose,
}: {
  propertyId: string;
  units: UnitOption[];
  editing?: AnnouncementRow | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();

  const editingPublished = editing?.status === "published";
  const [title, setTitle] = useState(editing?.title ?? "");
  const [message, setMessage] = useState(editing?.body ?? "");
  const [audience, setAudience] = useState<Audience>(editing?.audience ?? "property");
  const [unitIds, setUnitIds] = useState<string[]>(editing?.announcement_units.map((u) => u.unit_id) ?? []);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState<null | "post" | "draft">(null);

  const toggleUnit = (id: string) =>
    setUnitIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  async function save(publish: boolean) {
    const t = title.trim();
    const m = message.trim();
    const found: Errors = {};
    if (!t) found.title = "Enter a title.";
    if (!m) found.message = "Write a message for your tenants.";
    if (audience === "units" && unitIds.length === 0) found.units = "Choose at least one unit.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(publish ? "post" : "draft");
    const { error } = await createClient().rpc("save_announcement", {
      p_property: propertyId,
      p_id: editing?.id ?? null,
      p_title: t,
      p_body: m,
      p_audience: audience,
      p_unit_ids: audience === "units" ? unitIds : [],
      p_publish: publish,
    });
    setSaving(null);

    if (error) {
      toast(
        "err",
        error.message.includes("no_units_selected")
          ? "Choose at least one unit."
          : "Something went wrong. Please try again."
      );
      return;
    }

    toast("ok", editing ? "Announcement updated." : publish ? "Announcement posted." : "Draft saved.");
    onClose();
    router.refresh();
  }

  return (
    <TicketDialog labelledBy="compose-title" onClose={onClose}>
      <section className="flex flex-col gap-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="compose-title" className="text-xl font-bold text-slate-900">
            {editing ? "Edit announcement" : "New announcement"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[13px] font-medium text-slate-900">Title</label>
          <SpeechInput value={title} onChange={setTitle} maxLength={120} disabled={saving !== null}>
            <input
              autoFocus
              value={title}
              maxLength={120}
              placeholder="e.g. Water interruption on Saturday"
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass(!!errors.title)}
              style={{ paddingRight: "3rem" }}
            />
          </SpeechInput>
          {errors.title && <span className="text-xs text-red-600">{errors.title}</span>}
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[13px] font-medium text-slate-900">Message</label>
          <SpeechInput
            value={message}
            onChange={setMessage}
            maxLength={2000}
            disabled={saving !== null}
            multiline
          >
            <textarea
              value={message}
              maxLength={2000}
              rows={6}
              placeholder="Write your message to tenants"
              onChange={(e) => setMessage(e.target.value)}
              className={`${inputClass(!!errors.message)} resize-y`}
              style={{ paddingBottom: "3.5rem" }}
            />
          </SpeechInput>
          {errors.message && <span className="text-xs text-red-600">{errors.message}</span>}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-medium text-slate-900">Send to</p>
          <div className="flex flex-wrap gap-2">
            {audiences.map((a) => (
              <button
                key={a.value}
                type="button"
                aria-pressed={audience === a.value}
                onClick={() => setAudience(a.value)}
                className={`cursor-pointer rounded-lg border px-3.5 py-[7px] text-[13px] font-semibold ${
                  audience === a.value
                    ? "border-sky-700 bg-sky-100 text-sky-700"
                    : "border-slate-300 bg-white text-slate-500 hover:bg-slate-50"
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>

          {audience === "units" && (
            <div className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500">Choose the units that should see this.</p>
                <button
                  type="button"
                  onClick={() => setUnitIds(unitIds.length === units.length ? [] : units.map((u) => u.id))}
                  className="cursor-pointer text-xs font-semibold text-sky-700 hover:underline"
                >
                  {unitIds.length === units.length ? "Clear all" : "Select all"}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {units.map((u) => {
                  const on = unitIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleUnit(u.id)}
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-[13px] font-medium ${
                        on
                          ? "border-sky-700 bg-sky-100 text-sky-700"
                          : "border-slate-300 bg-white text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {shortLabel(u.label)}
                    </button>
                  );
                })}
              </div>
              {errors.units && <p className="text-xs text-red-600">{errors.units}</p>}
            </div>
          )}
        </div>

        {/* Stays at the bottom of the overlay while the content scrolls */}
        <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-wrap gap-2.5 border-t border-slate-100 bg-white px-6 py-4">
          {editingPublished ? (
            <Button type="button" onClick={() => save(true)} disabled={saving !== null}>
              {saving === "post" ? "Saving…" : "Save changes"}
            </Button>
          ) : (
            <>
              <Button type="button" onClick={() => save(true)} disabled={saving !== null}>
                {saving === "post" ? "Posting…" : "Post announcement"}
              </Button>
              <Button type="button" variant="outline" onClick={() => save(false)} disabled={saving !== null}>
                {saving === "draft" ? "Saving…" : "Save draft"}
              </Button>
            </>
          )}
          <Button type="button" variant="outline" onClick={onClose} disabled={saving !== null}>
            Cancel
          </Button>
        </div>
      </section>
    </TicketDialog>
  );
}