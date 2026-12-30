import SessionsPage from "@/components/features/admin/SessionsPage";

export const metadata = {
  title: "Sessions",
  description:
    "Training sessions that run now, finished today or were left open.",
};

export default function Page() {
  return <SessionsPage />;
}
