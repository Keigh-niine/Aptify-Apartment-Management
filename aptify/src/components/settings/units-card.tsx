"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TicketDialog } from "@/components/landlord/maintenance/ticket-dialog";
import { inputClass } from "@/components/landlord/units/ui";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { formatPesoCompact } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { rowKind, sortRows, type UnitRow } from "@/lib/units";
import { SettingsCard } from "./settings-card";

const statusText = (r: UnitRow) => {
  switch (rowKind(r)) {
    case "occupied":
      return `Occupied${r.tenant_name ? ` · ${r.tenant_name}` : ""}`;
    case "pending":
      return "Invite pending";
    case "expired":
      return "Invite expired";
    default:
      return "Vacant";
  }
};

export function UnitsCard({
  propertyId,
  units,
  loadError,
}: {
  propertyId: string;
  units: UnitRow[];
  loadError?: string;
}) {
  // null = closed, "new" = adding, otherwise the unit being edited
  const [dialog, setDialog] = useState<null | "new" | UnitRow>(null);
  const rows = sortRows(units);

  return (
    <SettingsCard title="Unit list">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {rows.length} unit{rows.length === 1 ? "" : "s"}
        </p>
        <Button type="button" size="sm" onClick={() => setDialog("new")}>
          + Add unit
        </Button>
      </div>

      {loadError ? (
        <p className="rounded-xl bg-red-100 p-3 text-sm font-medium text-red-800">{loadError}</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No units yet. Add your first unit.</p>
      ) : (
        // The list keeps its height and scrolls, so the page does not grow with every unit
        <ul className="h-[19rem] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
          {rows.map((r) => (
            <li
              key={r.unit_id}
              className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-2.5 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-semibold text-slate-900">{r.label}</span>
                <span className="truncate text-xs text-slate-500">{statusText(r)}</span>
              </div>
              <span className="text-xs text-slate-500">
                {r.listed_rent !== null ? `Listed ${formatPesoCompact(Number(r.listed_rent))}` : "No listed rent"}
              </span>
              <Button type="button" size="sm" variant="outline" onClick={() => setDialog(r)}>
                Edit
              </Button>
            </li>
          ))}
        </ul>
      )}

      {dialog && (
        <TicketDialog labelledBy="unit-title" onClose={() => setDialog(null)}>
          <UnitForm
            key={dialog === "new" ? "new" : dialog.unit_id}
            propertyId={propertyId}
            unit={dialog === "new" ? null : dialog}
            onClose={() => setDialog(null)}
          />
        </TicketDialog>
      )}
    </SettingsCard>
  );
}

function UnitForm({
  propertyId,
  unit,
  onClose,
}: {
  propertyId: string;
  unit: UnitRow | null; // null = adding a new unit
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [label, setLabel] = useState(unit?.label ?? "");
  const [rent, setRent] = useState(unit?.listed_rent != null ? String(unit.listed_rent) : "");
  const [errors, setErrors] = useState<{ label?: string; rent?: string }>({});
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // A unit with a tenant or a pending invite cannot be deleted
  const hasLease = !!unit?.lease_id;

  async function save(e: React.FormEvent) {
    e.preventDefault();

    const name = label.trim();
    const found: { label?: string; rent?: string } = {};
    if (!name) found.label = "Enter a unit name, like Unit 5C.";
    else if (name.length > 40) found.label = "Keep it under 40 characters.";

    const rentValue = rent.trim() === "" ? null : Number(rent);
    if (rentValue !== null && (!Number.isFinite(rentValue) || rentValue < 0)) {
      found.rent = "Enter an amount of 0 or more, or leave it blank.";
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    const supabase = createClient();
    const { error } = unit
      ? await supabase.from("units").update({ label: name, listed_rent: rentValue }).eq("id", unit.unit_id)
      : await supabase.from("units").insert({ property_id: propertyId, label: name, listed_rent: rentValue });
    setSaving(false);

    if (error) {
      if (error.code === "23505") {
        setErrors({ label: "You already have a unit with this name." });
      } else {
        toast("err", "Something went wrong. Please try again.");
      }
      return;
    }

    toast("ok", unit ? "Unit updated." : "Unit added.");
    onClose();
    router.refresh();
  }

  async function remove() {
    if (!unit) return;
    setDeleting(true);
    const { error } = await createClient().rpc("delete_unit", { p_unit: unit.unit_id });
    setDeleting(false);

    if (error) {
      toast(
        "err",
        error.message.includes("unit_in_use")
          ? "This unit has tenant or repair history, so it can't be deleted."
          : "Something went wrong. Please try again."
      );
      setConfirming(false);
      return;
    }

    toast("ok", "Unit deleted.");
    onClose();
    router.refresh();
  }

  return (
    <form onSubmit={save} noValidate className="flex flex-col gap-4 p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 id="unit-title" className="text-xl font-bold text-slate-900">
          {unit ? "Edit unit" : "Add unit"}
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

      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-slate-900">Unit name</span>
        <input
          autoFocus
          value={label}
          maxLength={40}
          placeholder="e.g. Unit 5C"
          onChange={(e) => setLabel(e.target.value)}
          className={inputClass(!!errors.label)}
        />
        {errors.label && <span className="text-xs text-red-600">{errors.label}</span>}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-slate-900">Listed rent (optional)</span>
        <input
          inputMode="decimal"
          value={rent}
          placeholder="e.g. 9000"
          onChange={(e) => setRent(e.target.value)}
          className={inputClass(!!errors.rent)}
        />
        {errors.rent ? (
          <span className="text-xs text-red-600">{errors.rent}</span>
        ) : (
          <span className="text-xs text-slate-500">
            Shown for vacant units. A tenant&apos;s rent is set in their lease, not here.
          </span>
        )}
      </label>

      {unit && (
        <div className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3">
          <p className="text-[13px] font-medium text-slate-900">Delete this unit</p>
          {hasLease ? (
            <p className="text-xs text-slate-500">
              This unit has a tenant or a pending invite. Remove the tenant or cancel the invite first.
            </p>
          ) : confirming ? (
            <div className="flex flex-col gap-2 rounded-lg bg-red-50 p-3">
              <p className="text-[13px] text-red-800">
                Delete {unit.label}? This can&apos;t be undone. Units that ever had a tenant or a repair
                request can&apos;t be deleted.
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
            <div>
              <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(true)}>
                Delete unit
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Stays at the bottom of the overlay while the content scrolls */}
      <div className="sticky bottom-0 -mx-6 -mb-6 flex gap-2.5 border-t border-slate-100 bg-white px-6 py-4">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : unit ? "Save changes" : "Add unit"}
        </Button>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
