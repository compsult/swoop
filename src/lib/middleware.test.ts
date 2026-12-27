import { describe, expect, it } from 'vitest';
import { onRequest } from '../../functions/_middleware';
import worker from '../../worker/index';

function makeNext(body = 'APP_CONTENT') {
  return async () => new Response(body, { status: 200 });
}

describe('Cloudflare Pages password middleware', () => {
  it('passes through when SITE_PASSWORD is not configured', async () => {
    const res = await onRequest({
      request: new Request('https://swoop.pages.dev/'),
      env: {},
      next: makeNext(),
    });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('APP_CONTENT');
  });

  it('blocks unauthenticated page requests with the password screen', async () => {
    const res = await onRequest({
      request: new Request('https://swoop.pages.dev/'),
      env: { SITE_PASSWORD: 'game-night-secret' },
      next: makeNext(),
    });
    expect(res.status).toBe(401);
    const html = await res.text();
    expect(html).toContain('Enter the game-night password');
    expect(html).not.toContain('game-night-secret');
  });

  it('blocks direct asset requests when unauthenticated', async () => {
    const res = await onRequest({
      request: new Request('https://swoop.pages.dev/assets/index.js'),
      env: { SITE_PASSWORD: 'game-night-secret' },
      next: makeNext(),
    });
    expect(res.status).toBe(401);
  });

  it('rejects an incorrect password on POST /__unlock', async () => {
    const form = new FormData();
    form.set('password', 'wrong-guess');

    const res = await onRequest({
      request: new Request('https://swoop.pages.dev/__unlock', {
        method: 'POST',
        body: form,
      }),
      env: { SITE_PASSWORD: 'game-night-secret' },
      next: makeNext(),
    });
    expect(res.status).toBe(401);
    expect(await res.text()).toContain('Incorrect password');
  });

  it('sets signed HttpOnly cookie on valid password and unlocks subsequent requests', async () => {
    const form = new FormData();
    form.set('password', 'game-night-secret');

    const unlockRes = await onRequest({
      request: new Request('https://swoop.pages.dev/__unlock', {
        method: 'POST',
        body: form,
      }),
      env: { SITE_PASSWORD: 'game-night-secret' },
      next: makeNext(),
    });

    expect(unlockRes.status).toBe(303);
    expect(unlockRes.headers.get('Location')).toBe('/');
    const setCookie = unlockRes.headers.get('Set-Cookie') ?? '';
    expect(setCookie).toContain('swoop_auth=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');

    const cookiePair = setCookie.split(';')[0];

    const appRes = await onRequest({
      request: new Request('https://swoop.pages.dev/', {
        headers: { Cookie: cookiePair },
      }),
      env: { SITE_PASSWORD: 'game-night-secret' },
      next: makeNext(),
    });
    expect(appRes.status).toBe(200);
    expect(await appRes.text()).toBe('APP_CONTENT');
  });

  it('rejects a forged cookie token', async () => {
    const res = await onRequest({
      request: new Request('https://swoop.pages.dev/', {
        headers: { Cookie: 'swoop_auth=forged-token' },
      }),
      env: { SITE_PASSWORD: 'game-night-secret' },
      next: makeNext(),
    });
    expect(res.status).toBe(401);
  });

  it('enforces password via Cloudflare Worker ASSETS entrypoint', async () => {
    const assets = {
      fetch: async () => new Response('STATIC_INDEX_HTML', { status: 200 }),
    };

    const blocked = await worker.fetch(new Request('https://swoop.workers.dev/'), {
      SITE_PASSWORD: 'game-night-secret',
      ASSETS: assets,
    });
    expect(blocked.status).toBe(401);

    const open = await worker.fetch(new Request('https://swoop.workers.dev/'), {
      ASSETS: assets,
    });
    expect(open.status).toBe(200);
    expect(await open.text()).toBe('STATIC_INDEX_HTML');
  });
});
