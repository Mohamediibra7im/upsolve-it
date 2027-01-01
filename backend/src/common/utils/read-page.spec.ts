import http from 'node:http';
import https from 'node:https';
import type { AddressInfo } from 'node:net';
import { readPage } from './read-page';

describe('readPage', () => {
  let server: http.Server;
  let url: string;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === '/whole') return void res.end('<p>all of it</p>');
      // promises more than it sends, then the line goes dead
      res.writeHead(200, { 'Content-Length': '1000' });
      res.write('<p>half');
      setTimeout(() => res.destroy(), 20);
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    // the same client without the certificate
    jest.spyOn(https, 'get').mockImplementation(http.get);
  });
  afterAll(() => {
    jest.restoreAllMocks();
    server.close();
  });

  it('reads a whole page', async () => {
    await expect(readPage(`${url}/whole`, 'test')).resolves.toBe(
      '<p>all of it</p>',
    );
  });

  it('fails, and does not wait forever, when the page is cut off', async () => {
    await expect(readPage(`${url}/cut`, 'test')).rejects.toThrow('aborted');
  });
});
