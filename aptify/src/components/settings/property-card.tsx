"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/auth/field";
import { inputClass } from "@/components/landlord/units/ui";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { propertyTypes, type PropertyType } from "@/lib/signup";
import { createClient } from "@/lib/supabase/client";
import { SettingsCard } from "./settings-card";

export type PropertyValues = {
  name: string;
  street: string;
  city: string;
  province: string;
  type: PropertyType;
};
type Errors = Partial<Record<"name" | "street" | "city" | "province", string>>;

export function PropertyCard({
  propertyId,
  initial,
}: {
  propertyId: string;
  initial: PropertyValues;
}) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState<PropertyValues>(initial);
  const [saved, setSaved] = useState<PropertyValues>(initial); // what is stored now
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const set = (key: "name" | "street" | "city" | "province") => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const dirty = (Object.keys(form) as (keyof PropertyValues)[]).some((k) => form[k] !== saved[k]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();

    const next: Errors = {};
    if (!form.name.trim()) next.name = "Enter the property name.";
    if (!form.street.trim()) next.street = "Enter the street address.";
    if (!form.city.trim()) next.city = "Enter the city.";
    if (!form.province.trim()) next.province = "Enter the province or region.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const clean: PropertyValues = {
      name: form.name.trim(),
      street: form.street.trim(),
      city: form.city.trim(),
      province: form.province.trim(),
      type: form.type,
    };

    setSaving(true);
    const { error } = await createClient()
      .from("properties")
      .update({
        name: clean.name,
        street_address: clean.street,
        city: clean.city,
        province: clean.province,
        property_type: clean.type,
      })
      .eq("id", propertyId);
    setSaving(false);

    if (error) {
      toast("err", "Something went wrong. Please try again.");
      return;
    }

    setForm(clean);
    setSaved(clean);
    toast("ok", "Property updated.");
    router.refresh(); // the name in the sidebar and headings updates
  }

  return (
    <SettingsCard title="Property information">
      <form onSubmit={onSubmit} className="flex flex-col gap-[14px]" noValidate>
        <Field label="Property name" name="propertyName" value={form.name} onChange={set("name")} error={errors.name} />
        <Field label="Street address" name="street" value={form.street} onChange={set("street")} error={errors.street} />
        <div className="grid gap-[14px] sm:grid-cols-2">
          <Field label="City" name="city" value={form.city} onChange={set("city")} error={errors.city} />
          <Field
            label="Province or region"
            name="province"
            value={form.province}
            onChange={set("province")}
            error={errors.province}
          />
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-slate-900">Property type</span>
          <select
            value={form.type}
            onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as PropertyType }))}
            className={`${inputClass()} cursor-pointer`}
          >
            {propertyTypes.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <div>
          <Button type="submit" disabled={saving || !dirty}>
            {saving ? "Saving…" : "Save property"}
          </Button>
        </div>
      </form>
    </SettingsCard>
  );
}
