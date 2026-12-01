"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { Field } from "./field";

export function ResetPasswordForm({ invalidLink = false }: { invalidLink?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");

    if (password.length < 8) {
      setError("Your password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords don't match.");
      return;
    }

    setLoading(true);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) {
        setError("We couldn't update your password. Please request a new reset link and try again.");
        return;
      }

      // Refresh the app with the authenticated recovery session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/dashboard");
    } catch {
      setError("We couldn't update your password. Please request a new reset link and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[32px] font-bold text-slate-900">Choose a new password</h2>
        <p className="text-[15px] text-slate-500">
          Use at least 8 characters for your new password.
        </p>
      </div>

      {invalidLink ? (
        <div role="alert" className="rounded-[10px] bg-red-100 p-4 text-sm text-red-800">
          This password reset link is invalid or has expired. Request a new one to continue.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          {error && (
            <div role="alert" className="rounded-[10px] bg-red-100 p-3 text-sm font-medium text-red-800">
              {error}
            </div>
          )}

          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />
          <Field
            label="Confirm new password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
          />

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Updating…" : "Update password"}
          </Button>
        </form>
      )}

      <div className="flex justify-center gap-1.5 text-sm text-slate-500">
        <Link href={invalidLink ? "/forgot-password" : "/login"} className="font-semibold text-sky-700">
          {invalidLink ? "Request a new reset link" : "Back to log in"}
        </Link>
      </div>
    </div>
  );
}