import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/upsolve", {
  title: "Upsolve queue",
  description:
    "Return to unfinished problems, organize your practice, and track every follow-up solve.",
});

export default function Page(props: any) {
  return <ClientPage {...props} />;
}
