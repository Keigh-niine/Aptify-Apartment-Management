import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      heading="Get back to Aptify."
      text="We’ll send a secure link to the email address on your account so you can choose a new password."
      bullets={[
        "Enter the email you use to log in",
        "Open the link we send you",
        "Choose a new password and continue",
      ]}
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}