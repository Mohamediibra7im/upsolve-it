import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/settings", {
  title: "Settings",
  description:
    "Reminder emails, password, judge handles and your public profile.",
});

export default function Page() {
  return <ClientPage />;
}
