"use client";

import type { ReadingState } from "@/components/tenant/payments/receipt-check";
import { formatDate, formatPeso } from "@/lib/format";
import { checkForLandlord, hasAnything, type PaymentRecord } from "@/lib/receipt-extract";

const TONE = {
  ok: { icon: "✓", className: "text-emerald-700" },
  warn: { icon: "!", className: "font-semibold text-amber-800" },
  info: { icon: "•", className: "text-slate-500" },
} as const;

// The landlord's version of the tenant's "Receipt check": the receipt image is read in the
// browser and compared with what the tenant entered.
export function ReceiptReviewCheck({
  state,
  payment,
  duplicateReference,
}: {
  state: ReadingState;
  payment: PaymentRecord;
  duplicateReference: boolean;
}) {
  if (state.status === "idle") return null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4" aria-live="polite">
      <p className="text-[13px] font-semibold text-slate-900">Receipt check</p>

      {state.status === "reading" && (
        <>
          <p className="text-xs text-slate-500">
            Reading the receipt… The first time can take a little longer.
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-sky-700 transition-all"
              style={{ width: `${Math.max(5, Math.round(state.progress * 100))}%` }}
            />
          </div>
        </>
      )}

      {state.status === "error" && (
        <p className="text-xs text-slate-500">
          We couldn&apos;t read this receipt automatically. Check the image and your own account
          before confirming.
        </p>
      )}

      {state.status === "done" && !hasAnything(state.reading) && (
        <p className="text-xs text-slate-500">
          We couldn&apos;t read this receipt automatically. Check the image and your own account
          before confirming.
        </p>
      )}

      {state.status === "done" && hasAnything(state.reading) && (
        <>
          <ul className="flex flex-col gap-1">
            {checkForLandlord(
              state.reading,
              payment,
              formatPeso,
              formatDate,
              duplicateReference
            ).map((c) => (
              <li key={c.text} className={`flex gap-2 text-xs ${TONE[c.tone].className}`}>
                <span aria-hidden className="w-3 shrink-0 text-center">
                  {TONE[c.tone].icon}
                </span>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-slate-500">
            Checked on your device. This is only a guide, so check your own account too.
          </p>
        </>
      )}
    </div>
  );
}
