import { AdminUserManagement } from "@/components/features/admin";
import { appPageMetadata } from "@/lib/seo";

export const metadata = appPageMetadata("/admin/users", {
  title: "Users",
  description: "Manage users, admin roles and Codeforces ratings.",
});

export default function Page() {
  return <AdminUserManagement />;
}
