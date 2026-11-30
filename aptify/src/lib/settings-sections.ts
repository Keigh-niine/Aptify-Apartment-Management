import { Building2, CreditCard, DoorOpen, House, Languages, ShieldCheck, User, Wallet, type LucideIcon } from "lucide-react";

export type SettingsRole = "landlord" | "tenant";
export type SectionSlug = "profile" | "security" | "translation-language" | "property" | "property-info" | "units" | "gcash" | "maya";
export type SectionGroup = "Account" | "Property" | "Online payment";

export type Section = {
  slug: SectionSlug;
  title: string;
  hub: string; // the short line under the title on the Settings list
  intro: string; // the description at the top of the section's own page
  icon: LucideIcon;
  group: SectionGroup;
  related: SectionSlug[]; // shown under "Related settings"
};

export const sections: Record<SectionSlug, Section> = {
  profile: {
    slug: "profile",
    title: "Profile",
    hub: "Your name, phone number and email",
    intro: "Keep your personal details up to date so your landlord, tenants and the app can reach you.",
    icon: User,
    group: "Account",
    related: ["security"],
  },
  security: {
    slug: "security",
    title: "Security",
    hub: "Change your password or delete your account",
    intro: "Protect your account by keeping a strong password. You can also permanently delete your account here.",
    icon: ShieldCheck,
    group: "Account",
    related: ["profile"],
  },
  "translation-language": {
    slug: "translation-language",
    title: "Language used for translation",
    hub: "Choose the language translated messages are shown in",
    intro: "Choose the language you want messages translated into. This applies whenever you use Translate.",
    icon: Languages,
    group: "Account",
    related: ["profile"],
  },
  property: {
    slug: "property",
    title: "Property details",
    hub: "Name, address and type of your property",
    intro: "These details appear in tenant invites and across the app. Changes apply right away.",
    icon: Building2,
    group: "Property",
    related: ["units"],
  },
  "property-info": {
    slug: "property-info",
    title: "Property information",
    hub: "Your landlord, unit and lease details",
    intro: "See who your landlord is, how to reach them, and the details of your unit and lease. These are set by your landlord.",
    icon: House,
    group: "Property",
    related: [],
  },
  units: {
    slug: "units",
    title: "Units",
    hub: "Add, rename and remove the units in your property",
    intro: "Manage the units in your property. A tenant's rent is set in their lease, not here.",
    icon: DoorOpen,
    group: "Property",
    related: ["property"],
  },
  gcash: {
    slug: "gcash",
    title: "GCash",
    hub: "Account name, mobile number and QR code for GCash",
    intro:
      "Tenants see these details when they pay by GCash. They send the money, enter the reference number, and you confirm it in the rent ledger.",
    icon: Wallet,
    group: "Online payment",
    related: ["maya"],
  },
  maya: {
    slug: "maya",
    title: "Maya",
    hub: "Account name, mobile number and QR code for Maya",
    intro:
      "Tenants see these details when they pay by Maya. They send the money, enter the reference number, and you confirm it in the rent ledger.",
    icon: CreditCard,
    group: "Online payment",
    related: ["gcash"],
  },
};

const bySlugForRole: Record<SettingsRole, SectionSlug[]> = {
  landlord: ["profile", "security", "translation-language", "property", "units", "gcash", "maya"],
  tenant: ["profile", "security", "translation-language", "property-info"],
};

export const groupOrder: SectionGroup[] = ["Account", "Property", "Online payment"];

export const sectionsFor = (role: SettingsRole): Section[] => bySlugForRole[role].map((s) => sections[s]);

export const relatedFor = (role: SettingsRole, slug: SectionSlug): Section[] =>
  sections[slug].related.filter((s) => bySlugForRole[role].includes(s)).map((s) => sections[s]);

export const isSection = (role: SettingsRole, slug: string): slug is SectionSlug =>
  (bySlugForRole[role] as string[]).includes(slug);