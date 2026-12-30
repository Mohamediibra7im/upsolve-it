import { Suspense } from "react";
import FeedbackPage from "@/components/features/admin/FeedbackPage";

export const metadata = {
  title: "Feedback",
  description: "Bug reports, ideas and questions from people who use the site.",
};

export default function Page() {
  // it reads which message is open from the address
  return (
    <Suspense>
      <FeedbackPage />
    </Suspense>
  );
}
