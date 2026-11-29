import { appPageMetadata } from "@/lib/seo";
import EmailLinkClient from "./page.client";

export const metadata = appPageMetadata("/email", {
  title: "Email reminders",
  description:
    "Confirm or stop your weekly Upsolve It reminder email for problems waiting in your upsolve queue.",
});

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; token?: string }>;
}) {
  const { action, token } = await searchParams;
  return <EmailLinkClient action={action} token={token} />;
}
