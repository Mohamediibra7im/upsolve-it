import ClientPage from "./page.client";
import type { Metadata } from "next";
import { appPageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return appPageMetadata(`/training/session/${encodeURIComponent(id)}/review`, {
    title: "Session review",
    description:
      "Review your training results, problem attempts, and opportunities to improve.",
  });
}

export default function Page(props: any) {
  return <ClientPage {...props} />;
}
