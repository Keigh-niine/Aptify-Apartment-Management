import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const instant = false;

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <AuthShell
      heading="Almost there."
      text="Choose a new password to get back into your Aptify account."
      bullets={[
        "Use at least 8 characters",
        "Keep your password private",
        "You’ll be signed in after updating it",
      ]}
    >
      <ResetPasswordForm invalidLink={error === "link"} />
    </AuthShell>
  );
}