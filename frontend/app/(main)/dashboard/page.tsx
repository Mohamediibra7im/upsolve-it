import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/dashboard", {
  title: "Dashboard",
  description:
    "See your recent practice, progress, and next steps in one place.",
});

export default function Page(props: any) {
  return <ClientPage {...props} />;
}
