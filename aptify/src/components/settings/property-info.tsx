import { formatDate, formatPeso, ordinal } from "@/lib/format";
import { propertyTypes } from "@/lib/signup";
import type { TenantPropertyInfo } from "@/lib/tenant-property";
import { SettingsCard } from "./settings-card";

type Info = Extract<TenantPropertyInfo, { has_lease: true }>;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="shrink-0 text-sm text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-sm font-semibold text-slate-900 sm:text-right">{children}</dd>
    </div>
  );
}

const List = ({ children }: { children: React.ReactNode }) => (
  <dl className="-my-1 divide-y divide-slate-100">{children}</dl>
);

const monthYear = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

const categoryText = { utility: "Utility", fee: "Fee", other: "Other" } as const;

// The tenant's landlord, unit and lease. Read-only.
export function PropertyInfo({ info }: { info: TenantPropertyInfo }) {
  if (!info.has_lease) {
    return (
      <SettingsCard title="No active lease">
        <p className="text-sm text-slate-500">
          You don&apos;t have an active lease yet. Once you join a unit with your invite code, your
          landlord, unit and lease details show up here.
        </p>
      </SettingsCard>
    );
  }

  const { landlord, property, unit, lease, upcoming_change: upcoming, charges } = info;
  const typeLabel = propertyTypes.find((t) => t.value === property.property_type)?.label ?? property.property_type;

  return (
    <>
      <SettingsCard title="Your landlord">
        <List>
          <Row label="Name">{landlord.name || "Not provided"}</Row>
          <Row label="Phone number">
            {landlord.phone ? (
              <a href={`tel:${landlord.phone}`} className="text-sky-700 hover:underline">
                {landlord.phone}
              </a>
            ) : (
              <span className="font-normal text-slate-500">Not provided</span>
            )}
          </Row>
          <Row label="Email">
            {landlord.email ? (
              <a href={`mailto:${landlord.email}`} className="text-sky-700 hover:underline">
                {landlord.email}
              </a>
            ) : (
              <span className="font-normal text-slate-500">Not provided</span>
            )}
          </Row>
        </List>
      </SettingsCard>

      <SettingsCard title="Your unit">
        <List>
          <Row label="Unit">{unit.label}</Row>
          <Row label="Property">{property.name}</Row>
          <Row label="Property type">{typeLabel}</Row>
          <Row label="Address">
            {property.street_address}, {property.city}, {property.province}
          </Row>
        </List>
      </SettingsCard>

      <SettingsCard title="Your lease">
        <List>
          <Row label="Status">
            <span className="inline-block rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">
              Active
            </span>
          </Row>
          <Row label="Start date">{formatDate(lease.start_date)}</Row>
          <Row label="End date">
            {lease.end_date ? (
              formatDate(lease.end_date)
            ) : (
              <span className="font-normal text-slate-500">No end date</span>
            )}
          </Row>
          <Row label="Monthly rent">{formatPeso(Number(lease.monthly_rent))}</Row>
          <Row label="Rent is due">Every {ordinal(lease.due_day)} of the month</Row>
          <Row label="Security deposit">{formatPeso(Number(lease.security_deposit))}</Row>
          <Row label="Advance rent">{formatPeso(Number(lease.advance_rent))}</Row>
        </List>

        {upcoming && (
          <p className="rounded-xl bg-sky-50 p-3 text-[13px] text-sky-900">
            <span className="font-semibold">Rent change coming.</span> From {monthYear(upcoming.effective_from)},
            your rent will be {formatPeso(Number(upcoming.monthly_rent))}, due every {ordinal(upcoming.due_day)}.
          </p>
        )}
      </SettingsCard>

      <SettingsCard title="Recurring charges">
        {charges.length === 0 ? (
          <p className="text-sm text-slate-500">No extra charges. Your bill is just the monthly rent.</p>
        ) : (
          <List>
            {charges.map((c) => (
              <Row key={c.name} label={`${c.name} · ${categoryText[c.category]}`}>
                {c.mode === "fixed" && c.fixed_amount !== null ? (
                  `${formatPeso(Number(c.fixed_amount))} each month`
                ) : (
                  <span className="font-normal text-slate-500">Varies each month</span>
                )}
              </Row>
            ))}
          </List>
        )}
      </SettingsCard>

      <p className="text-xs text-slate-500">
        These details are set by your landlord. To change anything here, contact them using the details above.
      </p>
    </>
  );
}
