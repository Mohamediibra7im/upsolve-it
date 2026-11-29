import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/training", {
  title: "Training",
  description:
    "Build a focused practice session with problems suited to your goals.",
});

export default function Page() {
  return <ClientPage />;
}
