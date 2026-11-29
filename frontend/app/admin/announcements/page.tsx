import AdminAnnouncements from "@/components/features/admin/AdminAnnouncements";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/admin/announcements", {
  title: "Announcements",
  description: "Write the announcements visitors see when they open the site.",
});

export default function Page() {
  return <AdminAnnouncements />;
}
