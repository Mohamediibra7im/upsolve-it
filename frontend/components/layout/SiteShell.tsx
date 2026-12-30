import { Suspense, type ReactNode } from "react";
import NavBar from "./NavBar";
import Footer from "./Footer";
import { AdminDock } from "@/components/features/admin/AdminFrame";
import AnnouncementPopup from "@/components/shared/AnnouncementPopup";
import { cn } from "@/lib/utils";

/** The one frame: top bar, content, footer, and the announcement pop-up. `app` puts the content in the wide
 *  1440px container with page padding; public pages manage their own bands. */
export default function SiteShell({
  children,
  app = false,
  admin = false,
}: {
  children: ReactNode;
  app?: boolean;
  admin?: boolean;
}) {
  return (
    <>
      <NavBar admin={admin} />
      <main
        id="main-content"
        className={cn(
          "min-h-[calc(100dvh-4rem)] min-w-0 flex-1",
          app && "wrap",
          app && (admin ? "u-admin" : "pb-[72px] pt-10"),
        )}
      >
        {children}
      </main>
      {/* an admin page ends with itself: on a phone the areas sit at its foot */}
      {admin ? <AdminDock /> : <Footer />}
      {/* The boundary makes React take the pop-up over with the page above it,
          not with the shell. An open dialog marks the page behind it as hidden,
          and on a page React has yet to take over that is a mismatch. */}
      <Suspense>
        <AnnouncementPopup />
      </Suspense>
    </>
  );
}
