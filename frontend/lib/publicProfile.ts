import type { PublicProfile } from "@/components/features/profile/PublicProfileView";
import { serverApiFetch } from "./serverApi";

/**
 * The public profile at an address under /u/, or null when it is unknown or
 * not public: "tourist" for a Codeforces handle, "atcoder/tourist" for an
 * AtCoder one.
 */
export async function fetchPublicProfile(
  address: string,
): Promise<PublicProfile | null> {
  // Same shape the API accepts; also keeps the address safe to put in a URL.
  if (!/^(atcoder\/)?[a-zA-Z0-9._]{3,24}$/.test(address)) return null;
  const res = await serverApiFetch(`/api/public-profile/${address}`, 60);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Public profile request failed (${res.status})`);
  return res.json();
}
