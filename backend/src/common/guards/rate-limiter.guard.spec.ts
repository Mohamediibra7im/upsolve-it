import type { ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ModuleRef } from '@nestjs/core';
import { RateLimiterGuard } from './rate-limiter.guard';

const named = (name: string) => ({ name }) as never;

describe('who the rate limiter counts', () => {
  // a token here is valid when it reads `user-…`, and is that account's
  const auth = {
    verifyAccessToken: (token: string) =>
      Promise.resolve(token.startsWith('user-') ? { userId: token } : null),
  };
  const guard = new RateLimiterGuard(new ConfigService(), {
    get: () => auth,
  } as unknown as ModuleRef);

  /** True while the caller is still let through. */
  const call = (route: string, accessToken?: string, ip = '10.0.0.1') => {
    const [controller, handler] = route.split('.');
    return guard
      .canActivate({
        getHandler: () => named(handler),
        getClass: () => named(controller),
        switchToHttp: () => ({
          getRequest: () => ({ ip, headers: {}, cookies: { accessToken } }),
          getResponse: () => ({ setHeader: () => undefined }),
        }),
      } as unknown as ExecutionContext)
      .catch(() => false);
  };
  const allowed = async (times: number, ...args: Parameters<typeof call>) => {
    let passed = 0;
    for (let i = 0; i < times; i++) if (await call(...args)) passed++;
    return passed;
  };

  it('gives each signed-in account its own budget behind one address', async () => {
    expect(await allowed(130, 'AnyController.list', 'user-a')).toBe(120);
    expect(await call('AnyController.list', 'user-b')).toBe(true);
    // and the same account gets no second budget from another address
    expect(await call('AnyController.list', 'user-a', '10.0.0.2')).toBe(false);
  });

  it('counts visitors, and anyone with a made-up token, by address', async () => {
    const ip = '10.0.0.3';
    expect(await allowed(60, 'AnyController.list', undefined, ip)).toBe(60);
    expect(await allowed(70, 'AnyController.list', 'forged', ip)).toBe(60);
  });

  it('counts log-ins by address, whatever session comes with them', async () => {
    expect(await allowed(100, 'AuthController.login', 'user-c')).toBe(100);
    expect(await call('AuthController.login', 'user-d')).toBe(false);
  });
});
