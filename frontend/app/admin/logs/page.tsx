import { AdminLogsView } from "@/components/features/admin";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/admin/logs", {
  title: "Logs",
  description: "Review admin actions and changes across the platform.",
});

export default function Page() {
  return <AdminLogsView />;
}
