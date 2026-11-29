import type { PropertyType } from "@/lib/signup";

// What tenant_property_info() returns
export type TenantPropertyInfo =
  | { has_lease: false }
  | {
      has_lease: true;
      landlord: { name: string; phone: string | null; email: string | null };
      property: {
        name: string;
        street_address: string;
        city: string;
        province: string;
        property_type: PropertyType;
      };
      unit: { label: string };
      lease: {
        status: "pending" | "active" | "ended";
        start_date: string;
        end_date: string | null;
        security_deposit: number;
        advance_rent: number;
        monthly_rent: number;
        due_day: number;
      };
      upcoming_change: { effective_from: string; monthly_rent: number; due_day: number } | null;
      charges: {
        name: string;
        category: "utility" | "fee" | "other";
        mode: "fixed" | "variable";
        fixed_amount: number | null;
      }[];
    };
