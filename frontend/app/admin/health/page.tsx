import HealthPage from "@/components/features/admin/HealthPage";

export const metadata = {
  title: "Health",
  description:
    "Whether the judges, the code runner, email and the database work right now.",
};

export default function Page() {
  return <HealthPage />;
}
