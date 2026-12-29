import RemindersPage from "@/components/features/admin/RemindersPage";

export const metadata = {
  title: "Reminders",
  description: "Who gets the weekly email next, and how the last run went.",
};

export default function Page() {
  return <RemindersPage />;
}
