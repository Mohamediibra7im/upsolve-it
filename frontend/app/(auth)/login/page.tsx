import { LoginStage } from "@/components/features/auth";
import { publicPageMetadata } from "@/lib/seo";

export const metadata = publicPageMetadata("/login");

export default function Page() {
  return <LoginStage />;
}
