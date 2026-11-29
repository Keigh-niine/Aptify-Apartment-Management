"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Field } from "@/components/auth/field";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import {
  formatPhone,
  isValidPhone,
  normalizePhone,
  payMethods,
  QR_MAX_BYTES,
  QR_TYPES,
  type PayMethod,
  type PaymentAccountView,
} from "@/lib/payments";
import { createClient } from "@/lib/supabase/client";
import { SettingsCard } from "./settings-card";

type Errors = { name?: string; number?: string; qr?: string };

// One online payment method (GCash or Maya): account name, mobile number and QR code
export function PaymentMethodCard({
  userId,
  method,
  account,
  loadError,
}: {
  userId: string;
  method: PayMethod;
  account?: PaymentAccountView;
  loadError?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const label = payMethods.find((m) => m.value === method)?.label ?? method;

  // What is stored in the database right now (kept up to date after each save)
  const [saved, setSaved] = useState<PaymentAccountView | undefined>(account);

  const [name, setName] = useState(account?.account_name ?? "");
  const [number, setNumber] = useState(account ? formatPhone(account.account_number) : "");
  const [qrUrl, setQrUrl] = useState<string | null>(account?.qr_url ?? null); // the saved image or a local preview
  const [file, setFile] = useState<File | null>(null); // a newly picked image that is not uploaded yet
  const [removeQr, setRemoveQr] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const isUsed = !!(name.trim() || number.trim() || file || qrUrl);

  function pickFile(picked: File | undefined) {
    if (!picked) return;
    if (!QR_TYPES[picked.type]) {
      setErrors((e) => ({ ...e, qr: "Use a PNG, JPG or WebP image." }));
      return;
    }
    if (picked.size > QR_MAX_BYTES) {
      setErrors((e) => ({ ...e, qr: "The image must be 2 MB or smaller." }));
      return;
    }
    if (qrUrl?.startsWith("blob:")) URL.revokeObjectURL(qrUrl);
    setErrors((e) => ({ ...e, qr: undefined }));
    setFile(picked);
    setQrUrl(URL.createObjectURL(picked));
    setRemoveQr(false);
  }

  function clearQr() {
    if (qrUrl?.startsWith("blob:")) URL.revokeObjectURL(qrUrl);
    setFile(null);
    setQrUrl(null);
    setRemoveQr(true);
  }

  async function save() {
    // 1) Check what was typed
    const found: Errors = {};
    if (isUsed) {
      if (name.trim().length < 2) found.name = "Enter the account name.";
      if (!isValidPhone(normalizePhone(number))) {
        found.number = "Enter an 11-digit mobile number, like 0917 123 4567.";
      }
    }
    setErrors(found);
    if (found.name || found.number) return;

    // 2) Save
    setSaving(true);
    const supabase = createClient();
    const bucket = supabase.storage.from("payment-qr");

    try {
      // Cleared completely: remove the row and its image
      if (!isUsed) {
        if (saved) {
          const { error } = await supabase
            .from("payment_accounts")
            .delete()
            .eq("owner_id", userId)
            .eq("method", method);
          if (error) throw error;
          if (saved.qr_path) await bucket.remove([saved.qr_path]);
          setSaved(undefined);
        }
        toast("ok", `${label} turned off.`);
        router.refresh();
        return;
      }

      const oldPath = saved?.qr_path ?? null;
      let qrPath = oldPath;

      if (file) {
        // New file name each time, so a replaced image never shows a stale copy
        qrPath = `${userId}/${method}-${Date.now()}.${QR_TYPES[file.type]}`;
        const { error } = await bucket.upload(qrPath, file, { contentType: file.type, upsert: false });
        if (error) throw error;
      } else if (removeQr) {
        qrPath = null;
      }

      const normalized = normalizePhone(number);
      const { error } = await supabase.from("payment_accounts").upsert(
        {
          owner_id: userId,
          method,
          account_name: name.trim(),
          account_number: normalized,
          qr_path: qrPath,
        },
        { onConflict: "owner_id,method" }
      );
      if (error) throw error;

      // Only after the row points at the new image, delete the old one
      if (oldPath && oldPath !== qrPath) await bucket.remove([oldPath]);

      setSaved({
        method,
        account_name: name.trim(),
        account_number: normalized,
        qr_path: qrPath,
        qr_url: qrUrl,
      });
      setFile(null);
      setRemoveQr(false);
      setNumber(formatPhone(normalized));

      toast("ok", `${label} details saved.`);
      router.refresh();
    } catch (err) {
      console.error(`Saving ${label} details failed:`, err);
      toast("err", `Couldn't save your ${label} details. Please try again.`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsCard title={`${label} account`}>
      <div className="-mt-2 flex items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            saved ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-700"
          }`}
        >
          {saved ? "Active" : "Not set up"}
        </span>
        <span className="text-[13px] text-slate-500">
          {saved ? `Tenants can pay you by ${label}.` : `Tenants can't pay by ${label} until you set it up.`}
        </span>
      </div>

      {loadError && (
        <p role="alert" className="rounded-xl bg-red-100 p-3 text-sm font-medium text-red-800">
          {loadError}
        </p>
      )}

      <div className="flex flex-col gap-5 sm:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-3.5">
          <Field
            label="Account name"
            placeholder="Name on the account"
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
          />
          <Field
            label="Mobile number"
            type="tel"
            inputMode="tel"
            placeholder="09XX XXX XXXX"
            autoComplete="off"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            onBlur={() => {
              const n = normalizePhone(number);
              if (isValidPhone(n)) setNumber(formatPhone(n));
            }}
            error={errors.number}
          />
        </div>

        <div className="flex flex-col items-center gap-2 sm:w-[160px] sm:shrink-0">
          <p className="text-[13px] font-medium text-slate-900">QR code</p>

          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label={`${label} QR code image`}
            onChange={(e) => {
              pickFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {qrUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrUrl}
                alt={`${label} QR code`}
                className="size-[160px] rounded-xl border border-slate-200 bg-white object-contain p-1"
              />
              <div className="flex gap-2.5 text-[13px] font-semibold">
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="cursor-pointer text-sky-700 hover:underline"
                >
                  Replace
                </button>
                <button type="button" onClick={clearQr} className="cursor-pointer text-red-700 hover:underline">
                  Remove
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="flex size-[160px] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] border-dashed border-slate-300 bg-slate-50 px-2 text-center transition-colors hover:bg-slate-100"
              >
                <span className="text-[22px] font-medium leading-none text-sky-700">+</span>
                <span className="text-[13px] font-semibold text-sky-700">Upload QR</span>
                <span className="text-[11px] text-slate-500">PNG or JPG, up to 2 MB</span>
              </button>
              <p className="text-xs text-slate-500">Not uploaded</p>
            </>
          )}
        </div>
      </div>

      {errors.qr && <p className="text-xs text-red-600">{errors.qr}</p>}

      <div className="flex flex-col gap-2">
        <div>
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? "Saving…" : `Save ${label} details`}
          </Button>
        </div>
        {saved && (
          <p className="text-xs text-slate-500">
            To turn {label} off, clear every field and the QR code, then save.
          </p>
        )}
      </div>
    </SettingsCard>
  );
}