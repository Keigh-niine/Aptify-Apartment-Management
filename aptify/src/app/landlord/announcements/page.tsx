import { redirect } from "next/navigation";

// Announcements now live in Mail
export default function Page() {
  redirect("/landlord/mail");
}
