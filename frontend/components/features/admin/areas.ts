import {
  Dumbbell,
  House,
  Megaphone,
  Server,
  Users,
  type LucideIcon,
} from "lucide-react";

/** One place for what the admin area holds: the bar, the bar at the foot of a
 *  phone and the tabs beside each heading are all drawn from this list. */
export const ADMIN_AREAS: {
  label: string;
  Icon: LucideIcon;
  pages: { href: string; label: string }[];
}[] = [
  {
    label: "Today",
    Icon: House,
    pages: [{ href: "/admin/dashboard", label: "Today" }],
  },
  {
    label: "People",
    Icon: Users,
    pages: [
      { href: "/admin/users", label: "Users" },
      { href: "/admin/stuck", label: "Stuck sign-ups" },
      { href: "/admin/security", label: "Security" },
    ],
  },
  {
    label: "Training",
    Icon: Dumbbell,
    pages: [
      { href: "/admin/sessions", label: "Sessions" },
      { href: "/admin/rooms", label: "Rooms" },
      { href: "/admin/daily", label: "Daily problem" },
      { href: "/admin/problems", label: "Problem insights" },
    ],
  },
  {
    label: "Messages",
    Icon: Megaphone,
    pages: [
      { href: "/admin/announcements", label: "Announcements" },
      { href: "/admin/feedback", label: "Feedback" },
    ],
  },
  {
    label: "System",
    Icon: Server,
    pages: [
      { href: "/admin/health", label: "Health" },
      { href: "/admin/reminders", label: "Reminders" },
      { href: "/admin/logs", label: "Logs" },
    ],
  },
];

const on = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

/** The area a page belongs to; an unknown address counts as Today. */
export const areaOf = (pathname: string) =>
  ADMIN_AREAS.find((a) => a.pages.some((p) => on(pathname, p.href))) ??
  ADMIN_AREAS[0];

/** The five areas as links: each opens its first page. */
export const ADMIN_LINKS = ADMIN_AREAS.map(({ label, Icon, pages }) => ({
  href: pages[0].href,
  label,
  Icon,
}));

/** The link of the area being shown. */
export const areaHref = (pathname: string) => areaOf(pathname).pages[0].href;
