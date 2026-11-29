import { SignupSteps } from "@/components/features/auth";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/signup", {
  title: "Create an account",
  description:
    "Create your Upsolve It account, connect your judges and begin your practice.",
});

export default function Page() {
  return <SignupSteps />;
}
