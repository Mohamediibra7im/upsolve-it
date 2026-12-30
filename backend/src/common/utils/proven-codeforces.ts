/**
 * What other people may see of an account's Codeforces side. A handle somebody
 * only typed could be anyone's, so its name, photo and rating stay with them.
 */
export function provenCodeforces(user?: {
  isVerified?: boolean;
  codeforcesHandle?: string;
  avatar?: string;
  rating?: number;
  rank?: string;
}) {
  const own = user?.isVerified ? user : undefined;
  return {
    codeforcesHandle: own?.codeforcesHandle,
    avatar: own?.avatar ?? '',
    rating: own?.rating ?? 0,
    rank: own?.rank ?? 'Unrated',
  };
}
