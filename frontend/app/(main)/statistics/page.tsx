import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/statistics", {
  title: "Your statistics",
  description:
    "Review your practice activity, problem-solving progress, and training results.",
});

export default function Page(props: any) {
  return <ClientPage {...props} />;
}
