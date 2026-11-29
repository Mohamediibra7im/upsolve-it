import { appPageMetadata } from "@/lib/seo";
import ClientPage from "./page.client";

export const metadata = appPageMetadata("/admin/dashboard", {
  title: "Admin overview",
  description: "Users, sessions and solve rates across the platform.",
});

export default function Page() {
  return <ClientPage />;
}
