import LogsPage from "@/components/features/admin/LogsPage";

export const metadata = {
  title: "Logs",
  description: "Everything that happened on the site, newest first.",
};

export default function Page() {
  return <LogsPage />;
}
