import { createClient } from '@supabase/supabase-js';

// Public project address and publishable key. Safe in the browser: every table is protected by
// row level security, and customers only reach data through the functions in supabase/schema.sql.
export const SUPABASE_URL = 'https://vdxesdobcoquszrssdam.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_oDTAgEVHs8RNgfsrhR5grQ_RZeMVXed';
export const AUTH_KEY = 'pushpak-staff-auth';

/** Requests that are safe to send twice: reading data, and signing in with a password. */
const canRepeat = (url: string, method: string) =>
  method === 'GET' || /\/rpc\/(admin_data|catalogue_data)$/.test(url) || /\/token\?grant_type=password/.test(url);

/**
 * On a weak connection a request can hang without ever failing, and the screen then waits forever.
 * So: give up after a while, and try again by itself where that is safe. Anything else that saves is sent only once.
 */
async function steadyFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.includes('/storage/')) return fetch(input, init); // photo uploads may rightly take long
  const repeat = canRepeat(url, (init.method ?? 'GET').toUpperCase());
  const tries = repeat ? 3 : 1;
  for (let n = 1; ; n++) {
    const ctl = new AbortController();
    const stop = () => ctl.abort();
    if (init.signal?.aborted) stop();
    init.signal?.addEventListener('abort', stop);
    const timer = setTimeout(stop, repeat ? 8000 : 20000);
    try {
      const res = await fetch(input, { ...init, signal: ctl.signal });
      // read the answer inside the time limit too: the connection can also die half-way through
      const body = res.status === 204 || res.status === 304 ? null : await res.arrayBuffer();
      return new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers });
    } catch (e) {
      if (n >= tries || init.signal?.aborted) throw new TypeError(`Failed to fetch (${(e as Error).name})`);
      await new Promise((r) => setTimeout(r, 400 * n));
    } finally {
      clearTimeout(timer);
      init.signal?.removeEventListener('abort', stop);
    }
  }
}

export const isNetworkError = (e: { name?: string; message?: string } | null | undefined) =>
  !!e && (e.name === 'AuthRetryableFetchError' || /failed to fetch|load failed|networkerror|fetch failed/i.test(e.message ?? ''));
export const OFFLINE_TEXT = 'The internet connection is weak or the server did not answer. Please try again.';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_KEY },
  global: { fetch: steadyFetch },
});
