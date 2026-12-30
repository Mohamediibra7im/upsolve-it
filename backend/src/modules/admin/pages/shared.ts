export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

/** What a person's card needs: a name, a photo and a rank colour. */
export const PERSON_FIELDS =
  'username displayName codeforcesHandle avatar glyphAvatar rating';

/**
 * A session that ran to its end. Sessions from before the status existed have
 * none, and they were all finished ones.
 */
export const SCORED = { status: { $nin: ['active', 'abandoned'] } } as const;

/** How many of a session's problems were solved, whichever field says so. */
export const SOLVED_COUNT = {
  $size: {
    $filter: {
      input: { $ifNull: ['$problems', []] },
      as: 'p',
      cond: {
        $or: [
          { $eq: ['$$p.isSolved', true] },
          { $ne: [{ $ifNull: ['$$p.solvedTime', null] }, null] },
          { $ne: [{ $ifNull: ['$$p.solvedAt', null] }, null] },
        ],
      },
    },
  },
};

/** The same rule for one problem in code. */
export const isSolved = (p: {
  isSolved?: boolean;
  solvedTime?: number | null;
  solvedAt?: number | null;
}) => Boolean(p.isSolved) || p.solvedTime != null || p.solvedAt != null;
