/**
 * Cloudflare Pages Function middleware for optional shared-password protection.
 *
 * Behavior:
 * - If SITE_PASSWORD is not configured in Cloudflare Pages env vars, requests pass straight through.
 * - If SITE_PASSWORD is set, visitors must enter it once; a signed HttpOnly cookie (30 days)
 *   unlocks the app without requiring user accounts.
 */

export interface Env {
  SITE_PASSWORD?: string;
}

export interface PagesContext {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
}

const COOKIE_NAME = 'swoop_auth';
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const TOKEN_MESSAGE = 'swoop-scorekeeper-unlocked-v1';

const encoder = new TextEncoder();

interface CachedAuthMaterial {
  secret: string;
  token: string;
  tokenSha256: Uint8Array;
}

let cachedAuth: CachedAuthMaterial | null = null;

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return new Uint8Array(digest);
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/** Constant-time equality check via fixed-length SHA-256 digests */
async function timingSafeStringEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  return timingSafeEqualBytes(hashA, hashB);
}

/**
 * Computes and caches the expected HMAC token and its SHA-256 digest per secret
 * within the Worker isolate so authenticated asset fetches only run 1 hash instead of 4 WebCrypto calls.
 */
async function getAuthMaterial(secret: string): Promise<CachedAuthMaterial> {
  if (cachedAuth && cachedAuth.secret === secret) {
    return cachedAuth;
  }
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(TOKEN_MESSAGE));
  const token = toHex(sig);
  const tokenSha256 = await sha256Bytes(token);
  cachedAuth = { secret, token, tokenSha256 };
  return cachedAuth;
}

function withPrivateAuthHeaders(response: Response, pathname: string): Response {
  const headers = new Headers(response.headers);
  const existingVary = headers.get('Vary');
  if (!existingVary) {
    headers.set('Vary', 'Cookie');
  } else if (!existingVary.toLowerCase().includes('cookie')) {
    headers.set('Vary', `${existingVary}, Cookie`);
  }

  if (pathname.startsWith('/assets/')) {
    headers.set('Cache-Control', 'private, max-age=31536000, immutable');
  } else {
    headers.set('Cache-Control', 'private, no-cache');
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function getCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('Cookie');
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [rawKey, ...rawVal] = part.trim().split('=');
    if (rawKey === name) {
      return rawVal.join('=');
    }
  }
  return null;
}

function renderLoginPage(errorMessage?: string): string {
  const errorBlock = errorMessage
    ? `<p class="error" role="alert">${errorMessage}</p>`
    : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="robots" content="noindex, nofollow" />
    <meta name="theme-color" content="#0f766e" />
    <link rel="icon" type="image/svg+xml" href="/icon.svg" />
    <title>Swoop Scorekeeper — Unlock</title>
    <style>
      :root {
        color-scheme: light dark;
        --bg: #fafaf9;
        --card: #ffffff;
        --border: #e7e5e4;
        --text: #0f172a;
        --muted: #64748b;
        --input-bg: #f8fafc;
        --accent: #0f766e;
        --accent-hover: #115e59;
        --danger-bg: #fff1f2;
        --danger-text: #be123c;
        --danger-border: #fecdd3;
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --bg: #020617;
          --card: #0f172a;
          --border: #1e293b;
          --text: #f8fafc;
          --muted: #94a3b8;
          --input-bg: #020617;
          --accent: #0d9488;
          --accent-hover: #14b8a6;
          --danger-bg: #4c0519;
          --danger-text: #fda4af;
          --danger-border: #881337;
        }
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100dvh;
        display: grid;
        place-items: center;
        padding: 20px;
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        background: var(--bg);
        color: var(--text);
      }
      .card {
        width: 100%;
        max-width: 360px;
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 24px;
        padding: 28px 24px;
        box-shadow: 0 20px 40px -16px rgba(15, 23, 42, 0.18);
      }
      .badge {
        width: 48px;
        height: 48px;
        border-radius: 14px;
        background: var(--accent);
        color: #fff;
        display: grid;
        place-items: center;
        font-size: 22px;
        font-weight: 800;
        margin-bottom: 14px;
      }
      h1 {
        margin: 0;
        font-size: 20px;
        font-weight: 800;
        letter-spacing: -0.01em;
      }
      p.sub {
        margin: 6px 0 20px;
        font-size: 13px;
        color: var(--muted);
        line-height: 1.45;
      }
      label {
        display: block;
        font-size: 12px;
        font-weight: 600;
        color: var(--muted);
        margin-bottom: 6px;
      }
      input[type="password"] {
        width: 100%;
        padding: 12px 14px;
        font-size: 16px;
        border-radius: 12px;
        border: 1px solid var(--border);
        background: var(--input-bg);
        color: var(--text);
        outline: none;
      }
      input[type="password"]:focus {
        border-color: var(--accent);
        box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.2);
      }
      button {
        margin-top: 14px;
        width: 100%;
        padding: 13px 16px;
        font-size: 15px;
        font-weight: 700;
        border: none;
        border-radius: 14px;
        background: var(--accent);
        color: #ffffff;
        cursor: pointer;
      }
      button:hover { background: var(--accent-hover); }
      .error {
        margin: 0 0 14px;
        padding: 10px 12px;
        border-radius: 12px;
        font-size: 13px;
        font-weight: 600;
        background: var(--danger-bg);
        color: var(--danger-text);
        border: 1px solid var(--danger-border);
      }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="badge" aria-hidden="true">S</div>
      <h1>Swoop Scorekeeper</h1>
      <p class="sub">Enter the game-night password to open the scorekeeper.</p>
      ${errorBlock}
      <form method="POST" action="/__unlock">
        <label for="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autocomplete="current-password"
          placeholder="Enter password..."
          required
          autofocus
        />
        <button type="submit">Unlock</button>
      </form>
    </main>
  </body>
</html>`;
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env, next } = context;
  const configuredPassword = env?.SITE_PASSWORD?.trim();

  // If no password secret is configured, allow normal public access
  if (!configuredPassword) {
    return next();
  }

  const url = new URL(request.url);
  const isHttps = url.protocol === 'https:';

  // Allow favicon and public PWA manifest on the lock screen
  if (url.pathname === '/icon.svg' || url.pathname === '/manifest.webmanifest') {
    return next();
  }

  // Handle password submission
  if (url.pathname === '/__unlock' && request.method === 'POST') {
    let submitted = '';
    try {
      const form = await request.formData();
      const raw = form.get('password');
      submitted = typeof raw === 'string' ? raw : '';
    } catch {
      submitted = '';
    }

    const ok = await timingSafeStringEqual(submitted, configuredPassword);
    if (!ok) {
      return new Response(renderLoginPage('Incorrect password. Please try again.'), {
        status: 401,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      });
    }

    const { token } = await getAuthMaterial(configuredPassword);
    const cookieParts = [
      `${COOKIE_NAME}=${token}`,
      'Path=/',
      `Max-Age=${COOKIE_MAX_AGE_SECONDS}`,
      'HttpOnly',
      'SameSite=Lax',
    ];
    if (isHttps) cookieParts.push('Secure');

    return new Response(null, {
      status: 303,
      headers: {
        Location: '/',
        'Set-Cookie': cookieParts.join('; '),
        'Cache-Control': 'no-store',
      },
    });
  }

  // Optional lock / sign-out endpoint
  if (url.pathname === '/__lock' && request.method === 'POST') {
    const clearParts = [
      `${COOKIE_NAME}=`,
      'Path=/',
      'Max-Age=0',
      'HttpOnly',
      'SameSite=Lax',
    ];
    if (isHttps) clearParts.push('Secure');

    return new Response(null, {
      status: 303,
      headers: {
        Location: '/',
        'Set-Cookie': clearParts.join('; '),
        'Cache-Control': 'no-store',
      },
    });
  }

  // Check signed auth cookie (uses isolate-cached expected digest: 1 SHA-256 per request)
  const existingCookie = getCookie(request, COOKIE_NAME);
  if (existingCookie) {
    const { tokenSha256 } = await getAuthMaterial(configuredPassword);
    const cookieSha256 = await sha256Bytes(existingCookie);
    if (timingSafeEqualBytes(cookieSha256, tokenSha256)) {
      const response = await next();
      return withPrivateAuthHeaders(response, url.pathname);
    }
  }

  // Unauthenticated: return password screen for navigation/HTML, 401 for direct asset probes
  const accept = request.headers.get('Accept') || '';
  if (url.pathname.startsWith('/assets/') && !accept.includes('text/html')) {
    return new Response('Unauthorized', {
      status: 401,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  return new Response(renderLoginPage(), {
    status: 401,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
