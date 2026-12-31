import { createClient } from '@supabase/supabase-js';

// Public project address and publishable key. Safe in the browser: every table is protected by
// row level security, and customers only reach data through the functions in supabase/schema.sql.
export const SUPABASE_URL = 'https://vdxesdobcoquszrssdam.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_oDTAgEVHs8RNgfsrhR5grQ_RZeMVXed';
export const AUTH_KEY = 'pushpak-staff-auth';

// ---------- two ways to the server ----------
// Some internet providers block supabase.co while everything else works. The website on Cloudflare can pass the
// requests on under its own address (public/_worker.js). If one way fails, the other is used from then on.
const SITE = 'https://pushpak-parts-catalogue.pages.dev';
const onSite = /(^|\.)pushpak-parts-catalogue\.pages\.dev$/.test(location.hostname);
const RELAY_URL = `${onSite ? location.origin : SITE}/sb`;
const ROUTE_KEY = 'pushpak-route';
let relay = (localStorage.getItem(ROUTE_KEY) ?? (onSite ? 'relay' : 'direct')) === 'relay';
const keepRoute = () => { try { localStorage.setItem(ROUTE_KEY, relay ? 'relay' : 'direct'); } catch { /* storage full: decided again next time */ } };
/** The address to load a stored photo or file from, on the way that works here. Never save the result. */
export const servedUrl = (url: string) => (relay && url.startsWith(SUPABASE_URL) ? RELAY_URL + url.slice(SUPABASE_URL.length) : url);
/** One request on the current way. After a network failure the next request takes the other way. */
async function send(url: string, init: RequestInit): Promise<Response> {
  const used = relay;
  try {
    const res = await fetch(servedUrl(url), init);
    if (used && !res.headers.has('x-pushpak-relay')) throw new TypeError('Failed to fetch (relay)');
    return res;
  } catch (e) {
    if (relay === used) { relay = !used; keepRoute(); }
    throw e;
  }
}

/** Requests that are safe to send twice: reading data, and signing in with a password. */
const canRepeat = (url: string, method: string) =>
  method === 'GET' || /\/rpc\/(admin_data|catalogue_data)$/.test(url) || /\/token\?grant_type=password/.test(url);

/** Item photos travel inside the data, so one answer can be many MB. Tells the loading screen how far it is. */
export const LOADING_EVENT = 'pushpak-loading';
const IDLE = 20000; // give up only when nothing at all arrives for this long

/**
 * On a weak connection a request can hang without ever failing, and the screen then waits forever.
 * So: give up when it stands still, and try again by itself where that is safe. Anything else that saves is sent only once.
 * A slow download that keeps moving is never cut off.
 */
async function steadyFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.includes('/storage/')) { // photo uploads may rightly take long, but not forever
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 120000);
    try { return await send(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(timer); }
  }
  const repeat = canRepeat(url, (init.method ?? 'GET').toUpperCase());
  const tries = repeat ? 3 : 1;
  for (let n = 1; ; n++) {
    const ctl = new AbortController();
    const stop = () => ctl.abort();
    if (init.signal?.aborted) stop();
    init.signal?.addEventListener('abort', stop);
    // signing in gets a quick answer; the data takes longer to prepare, and saving may first have to send photos
    let timer = setTimeout(stop, url.includes('/token?') ? (repeat ? 8000 : 20000) : repeat ? IDLE : 90000);
    try {
      const res = await send(url, { ...init, signal: ctl.signal });
      // the connection can also die half-way through the answer
      let body: Blob | null = null;
      if (res.body && res.status !== 204 && res.status !== 304) {
        const parts: BlobPart[] = [];
        let size = 0;
        for (const reader = res.body.getReader(); ;) {
          clearTimeout(timer);
          timer = setTimeout(stop, IDLE);
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
          size += value.length;
          if (size > 500_000 && /\/rpc\//.test(url)) window.dispatchEvent(new CustomEvent(LOADING_EVENT, { detail: `${(size / 1e6).toFixed(1)} MB received` }));
        }
        body = new Blob(parts);
      }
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
