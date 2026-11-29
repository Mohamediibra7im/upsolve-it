import ClientPage from "./page.client";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/friends", {
  title: "Friends",
  description:
    "Follow friends and compare your competitive programming progress.",
});

export default function Page(props: any) {
  return <ClientPage {...props} />;
}
