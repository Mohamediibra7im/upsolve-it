import { Suspense, type ReactNode } from "react";
import NavBar from "./NavBar";
import Footer from "./Footer";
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
          app && (admin ? "u-admin pb-12 pt-6" : "pb-[72px] pt-10"),
        )}
      >
        {children}
      </main>
      <Footer />
      {/* The boundary makes React take the pop-up over with the page above it,
          not with the shell. An open dialog marks the page behind it as hidden,
          and on a page React has yet to take over that is a mismatch. */}
      <Suspense>
        <AnnouncementPopup />
      </Suspense>
    </>
  );
}
