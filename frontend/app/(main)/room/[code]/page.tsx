import type { Metadata } from "next";
import { appPageMetadata } from "@/lib/seo";
import ClientPage from "./page.client";

type Props = {
  params: Promise<{ code: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const clean = /^[a-z0-9]{8}$/i.test(code) ? code.toLowerCase() : null;
  return appPageMetadata(clean ? `/room/${clean}` : "/training", {
    title: clean ? `Training room · ${clean}` : "Training room",
    description: "A shared training session: the same problems and one clock.",
  });
}

export default async function Page({ params }: Props) {
  const { code } = await params;
  return <ClientPage code={code} />;
}
