import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/profile/activity", {
  title: "Your activity",
  description:
    "Your practice activity over the last year and your most recent sessions.",
});

export default function Page() {
  return <ClientPage />;
}
