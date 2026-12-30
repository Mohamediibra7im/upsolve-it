import StuckPage from "@/components/features/admin/StuckPage";

export const metadata = {
  title: "Stuck sign-ups",
  description: "People who signed up and stopped before their first session.",
};

export default function Page() {
  return <StuckPage />;
}
