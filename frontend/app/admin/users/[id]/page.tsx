import PersonPage from "@/components/features/admin/PersonPage";

export const metadata = {
  title: "Person",
  description: "One account on one page: sessions, devices and what happened.",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <PersonPage id={(await params).id} />;
}
