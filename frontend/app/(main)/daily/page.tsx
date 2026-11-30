import { Suspense } from "react";
import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/daily", {
  title: "Daily problems",
  description:
    "Two new problems every day, one from Codeforces and one from AtCoder. Solve either one to keep your daily streak.",
});

export default function Page() {
  return (
    // the page reads ?day= from the address
    <Suspense>
      <ClientPage />
    </Suspense>
  );
}
