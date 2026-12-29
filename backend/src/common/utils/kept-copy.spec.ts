import { keptCopy } from './kept-copy';

const TTL = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

describe('keptCopy', () => {
  it('asks once for everyone who is waiting', async () => {
    const load = jest.fn().mockResolvedValue('list');
    const read = keptCopy(TTL, load);
    expect(await Promise.all([read(0), read(0), read(0)])).toEqual([
      'list',
      'list',
      'list',
    ]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('asks again only once the copy is old', async () => {
    const load = jest
      .fn()
      .mockResolvedValueOnce('old')
      .mockResolvedValueOnce('new');
    const read = keptCopy(TTL, load);
    await read(0);
    expect(await read(TTL - 1)).toBe('old');
    expect(await read(TTL)).toBe('new');
  });

  it('keeps the old copy when a reload fails, and leaves the source alone for a minute', async () => {
    const load = jest
      .fn()
      .mockResolvedValueOnce('old')
      .mockRejectedValue(new Error('down'));
    const read = keptCopy(TTL, load);
    await read(0);
    expect(await read(TTL)).toBe('old');
    expect(await read(TTL + MINUTE - 1)).toBe('old');
    expect(load).toHaveBeenCalledTimes(2);
    await read(TTL + MINUTE);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('passes the failure on while there is no copy, without asking again at once', async () => {
    const load = jest.fn().mockRejectedValue(new Error('down'));
    const read = keptCopy(TTL, load);
    await expect(read(0)).rejects.toThrow('down');
    await expect(read(1)).rejects.toThrow('down');
    expect(load).toHaveBeenCalledTimes(1);
    load.mockResolvedValue('list');
    expect(await read(MINUTE)).toBe('list');
  });
});
