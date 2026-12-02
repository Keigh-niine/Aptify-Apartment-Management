import Link from "next/link";
import { connection } from "next/server";
import { formatPeso, formatPesoCompact } from "@/lib/format";
import { getLandlordContext, type OverviewData } from "@/lib/landlord";
import { LANDLORD_NOTIFICATION_TYPES } from "@/lib/landlord-mail";
import { methodLabel, type LedgerData, type UnpaidBill } from "@/lib/ledger";
import { mailDate } from "@/lib/mail-date";

export const instant = false;

const peso = formatPesoCompact; // short form for large amounts, like ₱2.47B

function Stat({
  value,
  label,
  note,
  title,
}: {
  value: string;
  label: string;
  note?: string;
  title?: string; // the full, exact value, shown when hovering
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-5">
      <p title={title} className="break-words text-[32px] font-bold leading-tight text-slate-900">
        {value}
      </p>
      <p className="text-sm text-slate-500">{label}</p>
      {note && <p className="text-xs text-slate-500">{note}</p>}
    </div>
  );
}

// A read-only table with a fixed height. The rows scroll inside it, so the page never gets longer.
function TableCard({
  title,
  count,
  heads,
  cols,
  empty,
  children,
}: {
  title: string;
  count: number;
  heads: string[];
  cols: string; // the grid columns, e.g. "grid-cols-[90px_minmax(0,1fr)]"
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex h-[22rem] min-w-0 flex-col rounded-2xl border border-slate-200 bg-white">
      <div className="flex shrink-0 items-center justify-between gap-3 px-6 pb-3 pt-5">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
          {count}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-6 pb-4">
        <div className="min-w-[480px]">
          <div
            className={`sticky top-0 z-10 grid ${cols} items-center gap-3 border-b border-slate-200 bg-white py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500`}
          >
            {heads.map((h, i) => (
              <span key={h} className={i === heads.length - 1 && h === "Balance" ? "text-right" : ""}>
                {h}
              </span>
            ))}
          </div>
          {count === 0 ? <p className="py-8 text-center text-sm text-slate-500">{empty}</p> : children}
        </div>
      </div>
    </section>
  );
}

const rowClass = (cols: string) =>
  `grid ${cols} items-center gap-3 border-b border-slate-100 py-2.5 text-sm last:border-b-0`;

const unpaidStatus: Record<UnpaidBill["status"], { text: string; cls: string }> = {
  overdue: { text: "Overdue", cls: "bg-red-100 text-red-800" },
  partial: { text: "Partial", cls: "bg-sky-100 text-sky-700" },
  pending: { text: "Payment pending", cls: "bg-amber-100 text-amber-800" },
  unpaid: { text: "Unpaid", cls: "bg-slate-100 text-slate-700" },
};

const shortDate = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const billLabel = (b: UnpaidBill) =>
  b.bill_type === "move_in"
    ? "Move-in bill"
    : new Date(b.billing_period + "T00:00:00Z").toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });

type UnreadMail = {
  id: string;
  title: string;
  body: string | null;
  created_at: string;
  units: { label: string } | { label: string }[] | null;
};

export default async function OverviewPage() {
  await connection();
  const { supabase, user, property } = await getLandlordContext();

  const [overviewRes, accountsRes, unitsRes, ledgerRes, unpaidRes, mailRes] = await Promise.all([
    supabase.rpc("landlord_overview", { p_property: property.id }),
    // Has the landlord added GCash / Maya details yet? (null if the table is missing)
    supabase.from("payment_accounts").select("id", { count: "exact", head: true }).eq("owner_id", user.id),
    supabase.from("units").select("id", { count: "exact", head: true }).eq("property_id", property.id),
    supabase.rpc("landlord_ledger", { p_property: property.id }),
    supabase.rpc("landlord_unpaid_bills", { p_property: property.id }),
    // Only the unread tenant updates
    supabase
      .from("notifications")
      .select("id, title, body, created_at, units(label)", { count: "exact" })
      .eq("recipient_id", user.id)
      .in("type", [...LANDLORD_NOTIFICATION_TYPES])
      .is("read_at", null)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const month = new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Manila",
  });

  if (overviewRes.error || !overviewRes.data) {
    if (overviewRes.error) console.error("landlord overview failed:", overviewRes.error.message);
    return (
      <div className="flex flex-col gap-2">
        <h1 className="text-[30px] font-bold text-slate-900">Overview</h1>
        <p className="rounded-xl bg-red-100 p-4 text-sm font-medium text-red-800">
          Couldn&apos;t load the overview. Please refresh and try again.
        </p>
      </div>
    );
  }

  const o = overviewRes.data as OverviewData;
  const paymentAccounts = accountsRes.count;

  // Units: occupied out of all
  const totalUnits = unitsRes.error ? null : (unitsRes.count ?? 0);
  const occupied = totalUnits === null ? null : Math.max(totalUnits - o.vacant_units, 0);

  // Overdue this month: counted the same way as the Rent ledger's Overdue card
  const ledger = ledgerRes.error ? null : (ledgerRes.data as LedgerData | null);
  const overdueRows = ledger ? ledger.rows.filter((r) => r.status === "overdue") : [];
  const overdueAmount = overdueRows.reduce((sum, r) => sum + Number(r.balance ?? 0), 0);

  // Unpaid bills, and the ones with a payment waiting for review
  if (unpaidRes.error) console.error("landlord_unpaid_bills failed:", unpaidRes.error.message);
  const unpaid = (unpaidRes.data ?? []) as UnpaidBill[];
  const unpaidTotal = unpaid.reduce((sum, u) => sum + Number(u.balance), 0);
  const pendingPayments = unpaid
    .filter((u) => u.pending)
    .sort((a, b) => (b.pending?.created_at ?? "").localeCompare(a.pending?.created_at ?? ""));

  const unreadMail = (mailRes.data ?? []) as UnreadMail[];
  const unitLabel = (u: UnreadMail["units"]) => (Array.isArray(u) ? u[0]?.label : u?.label) ?? "Tenant";

  const mailCols = "grid-cols-[84px_minmax(0,1fr)_64px]";
  const pendingCols = "grid-cols-[minmax(0,1.4fr)_72px_100px_72px_72px]";
  const unpaidCols = "grid-cols-[minmax(0,1.6fr)_90px_minmax(0,1.2fr)_110px_110px_150px]";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold text-slate-900">Overview</h1>
        <p className="text-[15px] text-slate-500">
          {property.name} · {month}
        </p>
      </div>

      {paymentAccounts === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-100 p-4">
          <div className="flex flex-col gap-0.5">
            <p className="text-sm font-semibold text-amber-800">Add your payment details</p>
            <p className="text-xs text-amber-800">
              Tenants need your GCash or Maya number or QR code to pay you online.
            </p>
          </div>
          <Link
            href="/landlord/settings"
            className="inline-flex items-center justify-center rounded-[10px] bg-sky-700 px-3.5 py-[7px] text-sm font-semibold text-white transition-colors hover:bg-sky-800"
          >
            Go to Settings
          </Link>
        </div>
      )}

      {/* Stats: Overdue sits next to Rent received */}
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-3">
        {o.rent_received !== undefined ? (
          <Stat
            value={peso(Number(o.rent_received))}
            title={formatPeso(Number(o.rent_received))}
            label="Rent received"
            note={
              o.rent_received_pct === null
                ? "Payments received this month"
                : `${o.rent_received_pct}% of this month's rent billed`
            }
          />
        ) : (
          <Stat
            value={o.rent_received_pct === null ? "—" : `${o.rent_received_pct}%`}
            label="Rent received"
          />
        )}
        <Stat
          value={ledger ? String(overdueRows.length) : "—"}
          label="Overdue"
          note={
            !ledger
              ? "This month"
              : overdueRows.length > 0
                ? `This month · ${peso(overdueAmount)} past due`
                : "This month · nothing past due"
          }
          title={ledger && overdueRows.length > 0 ? formatPeso(overdueAmount) : undefined}
        />
        <Stat value={unpaidRes.error ? "—" : String(pendingPayments.length)} label="Pending payments" />
        <Stat value={String(o.open_repairs)} label="Open repairs" />
        <Stat
          value={occupied === null || totalUnits === null ? "—" : `${occupied}/${totalUnits}`}
          label="Occupied units"
          note={totalUnits === null ? undefined : `${o.vacant_units} vacant`}
        />
        <Stat
          value={unpaidRes.error ? "—" : String(unpaid.length)}
          label="Unpaid bills"
          note={
            !unpaidRes.error && unpaid.length > 0 ? `${peso(unpaidTotal)} still owed · all months` : undefined
          }
          title={!unpaidRes.error && unpaid.length > 0 ? formatPeso(unpaidTotal) : undefined}
        />
      </div>

      {/* Read-only tables. Each keeps its height and scrolls inside. */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <TableCard
          title="Mail (unread)"
          count={mailRes.error ? 0 : (mailRes.count ?? unreadMail.length)}
          heads={["Unit", "Message", "Date"]}
          cols={mailCols}
          empty={mailRes.error ? "Couldn't load your mail." : "No unread mail."}
        >
          {unreadMail.map((m) => (
            <div key={m.id} className={rowClass(mailCols)}>
              <span className="truncate font-semibold text-slate-900">{unitLabel(m.units)}</span>
              <span className="min-w-0 truncate">
                <span className="font-semibold text-slate-900">{m.title}</span>
                {m.body && <span className="text-slate-500"> – {m.body.replace(/\s+/g, " ")}</span>}
              </span>
              <span className="text-xs font-semibold text-slate-900">{mailDate(m.created_at)}</span>
            </div>
          ))}
        </TableCard>

        <TableCard
          title="Pending payments"
          count={pendingPayments.length}
          heads={["Tenant", "Unit", "Amount", "Method", "Sent"]}
          cols={pendingCols}
          empty="No payments waiting for review."
        >
          {pendingPayments.map((u) => (
            <div key={u.bill_id} className={rowClass(pendingCols)}>
              <span className="truncate font-semibold text-slate-900">{u.tenant_name}</span>
              <span className="truncate text-slate-700">{u.unit_label}</span>
              <span className="text-slate-900">{formatPeso(Number(u.pending?.amount ?? 0))}</span>
              <span className="text-slate-700">{methodLabel[u.pending?.method ?? ""] ?? u.pending?.method}</span>
              <span className="text-xs text-slate-500">
                {u.pending ? mailDate(u.pending.created_at) : ""}
              </span>
            </div>
          ))}
        </TableCard>
      </div>

      <TableCard
        title="Unpaid bills"
        count={unpaidRes.error ? 0 : unpaid.length}
        heads={["Tenant", "Unit", "Bill", "Due date", "Balance", "Status"]}
        cols={unpaidCols}
        empty={unpaidRes.error ? "Couldn't load unpaid bills." : "No unpaid bills. Everyone is paid up."}
      >
        {unpaid.map((u) => {
          const s = unpaidStatus[u.status];
          return (
            <div key={u.bill_id} className={rowClass(unpaidCols)}>
              <span className="truncate font-semibold text-slate-900">{u.tenant_name}</span>
              <span className="truncate text-slate-700">{u.unit_label}</span>
              <span className="truncate text-slate-700">{billLabel(u)}</span>
              <span className="text-slate-700">{shortDate(u.due_date)}</span>
              <span className="text-right font-semibold text-slate-900">{formatPeso(Number(u.balance))}</span>
              <span>
                <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${s.cls}`}>
                  {u.status === "overdue" ? `Overdue · ${u.days_overdue}d` : s.text}
                </span>
              </span>
            </div>
          );
        })}
      </TableCard>
    </div>
  );
}
