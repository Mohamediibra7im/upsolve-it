import { fetchAtcoderCatalog } from './atcoder-api';
import {
  fetchCodeforcesContestStarts,
  fetchCodeforcesProblemset,
} from './codeforces-api';

describe('the judges’ lists', () => {
  afterEach(() => jest.restoreAllMocks());

  // AtCoder's list is four files, Codeforces' are one each.
  it.each([
    ['AtCoder tasks', fetchAtcoderCatalog, 4],
    ['Codeforces problems', fetchCodeforcesProblemset, 1],
    ['Codeforces contests', fetchCodeforcesContestStarts, 1],
  ])(
    '%s are downloaded once for all requests at once',
    async (_, read, files) => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockImplementation((input) => {
          const url = input as string;
          const body = url.includes('codeforces.com')
            ? {
                status: 'OK',
                result: url.includes('problemset') ? { problems: [] } : [],
              }
            : [];
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(body),
          } as Response);
        });
      const copies = await Promise.all([read(), read(), read()]);
      expect(new Set(copies).size).toBe(1);
      expect(fetchMock).toHaveBeenCalledTimes(files);
    },
  );
});
