import type { ReactNode } from "react";
import { appPageMetadata } from "@/lib/seo";
import AdminLayoutClient from "./layout.client";
import "./admin.css";

/** The share tags of every admin page: its own say only a title. */
export const metadata = appPageMetadata("/admin/dashboard", {
  title: "Admin",
  description: "The five areas an admin runs Upsolve It from.",
});

export default function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
