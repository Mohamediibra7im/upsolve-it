import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/training/reviews", {
  title: "Training history",
  description:
    "Revisit your completed training sessions, results, and problem reviews.",
});

export default function Page(props: any) {
  return <ClientPage {...props} />;
}
