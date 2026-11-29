"use client";

import type { PaymentAccountView } from "@/lib/payments";
import type { UnitRow } from "@/lib/units";
import { AccountCard } from "./account-card";
import { PasswordCard } from "./password-card";
import { PaymentCard } from "./payment-card";
import { ProfileCard } from "./profile-card";
import { PropertyCard, type PropertyValues } from "./property-card";
import { UnitsCard } from "./units-card";

export function SettingsView({
  role,
  userId,
  email,
  profile,
  payments,
  paymentsError,
  property,
  units,
  unitsError,
}: {
  role: "landlord" | "tenant";
  userId: string;
  email: string;
  profile: { firstName: string; lastName: string; phone: string };
  // Landlords only: their GCash / Maya details
  payments?: PaymentAccountView[];
  paymentsError?: string;
  // Landlords only: their property and its units
  property?: { id: string } & PropertyValues;
  units?: UnitRow[];
  unitsError?: string;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <ProfileCard userId={userId} email={email} initial={profile} />
        </div>
        <div className="flex flex-col gap-5">
          <PasswordCard email={email} />
          <AccountCard role={role} />
        </div>
      </div>

      {role === "landlord" && property && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <PropertyCard propertyId={property.id} initial={property} />
          <UnitsCard propertyId={property.id} units={units ?? []} loadError={unitsError} />
        </div>
      )}

      {role === "landlord" && (
        <PaymentCard userId={userId} accounts={payments ?? []} loadError={paymentsError} />
      )}
    </div>
  );
}