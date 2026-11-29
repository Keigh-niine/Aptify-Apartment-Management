import { SettingsHub } from "@/components/settings/settings-hub";

export const instant = false;

export default function TenantSettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[30px] font-bold text-slate-900">Settings</h1>
        <p className="text-[15px] text-slate-500">Manage your account</p>
      </div>
      <SettingsHub role="tenant" />
    </div>
  );
}
