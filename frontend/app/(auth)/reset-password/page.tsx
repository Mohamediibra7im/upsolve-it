import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/reset-password", {
  title: "Reset your password",
  description:
    "Verify your Codeforces account and choose a new Upsolve It password.",
});

export default function Page() {
  return <ClientPage />;
}
