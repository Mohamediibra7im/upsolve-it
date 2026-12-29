import RoomsPage from "@/components/features/admin/RoomsPage";

export const metadata = {
  title: "Rooms",
  description:
    "The rooms of the last two days, who is in them and how far they got.",
};

export default function Page() {
  return <RoomsPage />;
}
