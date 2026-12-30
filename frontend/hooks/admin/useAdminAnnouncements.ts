import useSWR, { mutate as mutateSwr } from "swr";
import { apiClient, apiFetcher } from "@/lib/apiClient";
import type { Announcement, AnnouncementInput } from "@/types/Announcement";

const BASE = "/api/admin/announcements";
/** The most the API gives at a time. */
const LIMIT = 100;

/** Every announcement there is, however many requests that takes. */
async function readAll(url: string) {
  const all: Announcement[] = [];
  for (;;) {
    const { announcements, total } = await apiFetcher<{
      announcements: Announcement[];
      total: number;
    }>(`${url}?limit=${LIMIT}&offset=${all.length}`);
    all.push(...announcements);
    if (!announcements.length || all.length >= total) return all;
  }
}

export const useAdminAnnouncements = () =>
  useSWR(BASE, readAll, { revalidateOnFocus: false });

/** The bar asks again, so the admin sees the change without a reload. */
const refreshBar = () =>
  mutateSwr(
    (key) =>
      typeof key === "string" && key.startsWith("/api/announcements/current"),
  );

/** Creates, or with an id replaces every field of that announcement. */
export async function saveAnnouncement(input: AnnouncementInput, id?: string) {
  await (id
    ? apiClient.put(`${BASE}/${id}`, input)
    : apiClient.post(BASE, input));
  await refreshBar();
}

/** Puts it up or takes it down, and leaves its text as it is. */
export async function publishAnnouncement(id: string, published: boolean) {
  await apiClient.patch(`${BASE}/${id}/published`, { published });
  await refreshBar();
}

export async function deleteAnnouncement(id: string) {
  await apiClient.delete(`${BASE}/${id}`);
  await refreshBar();
}
