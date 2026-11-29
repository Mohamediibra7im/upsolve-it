import { SignupSteps } from "@/components/features/auth";
import { publicPageMetadata } from "@/lib/seo";

export const metadata = publicPageMetadata("/signup");

export default function Page() {
  return <SignupSteps />;
}
