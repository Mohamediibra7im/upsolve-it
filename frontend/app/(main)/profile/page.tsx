import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/profile", {
  title: "Your profile",
  description:
    "Your Codeforces rating, your next rank and your practice numbers.",
});

export default function Page() {
  return <ClientPage />;
}
