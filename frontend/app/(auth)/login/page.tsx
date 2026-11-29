import { LoginStage } from "@/components/features/auth";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/login", {
  title: "Log in",
  description: "Log in to continue your practice and review your progress.",
});

export default function Page() {
  return <LoginStage />;
}
