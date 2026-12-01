"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { Field } from "./field";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
      const { error } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/confirm`,
      });

      if (error) {
        setError("We couldn't send a reset email. Please try again in a moment.");
        return;
      }

      setSent(true);
    } catch {
      setError("We couldn't send a reset email. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex w-full max-w-[400px] flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[32px] font-bold text-slate-900">Forgot password?</h2>
        <p className="text-[15px] text-slate-500">
          Enter the email address associated with your account.
        </p>
      </div>

      {sent ? (
        <div role="status" className="rounded-[10px] bg-sky-50 p-4 text-sm text-sky-900">
          If an account exists for that email, we&apos;ve sent a password reset link. Check your
          inbox and follow the link to choose a new password.
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-5">
          {error && (
            <div role="alert" className="rounded-[10px] bg-red-100 p-3 text-sm font-medium text-red-800">
              {error}
            </div>
          )}

          <Field
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@email.com"
            required
          />

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}

      <Link href="/login" className="text-center text-sm font-medium text-sky-700">
        Back to log in
      </Link>
    </div>
  );
}