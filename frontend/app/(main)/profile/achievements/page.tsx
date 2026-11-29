import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/profile/achievements", {
  title: "Your achievements",
  description:
    "The practice milestones you have earned and how far the next ones are.",
});

export default function Page() {
  return <ClientPage />;
}
