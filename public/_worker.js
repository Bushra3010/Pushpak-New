// Runs on Cloudflare Pages, only for /sb/* (see _routes.json). Some Indian internet providers have blocked supabase.co,
// so the site can also fetch its data through its own address. It only passes requests on to our one Supabase project;
// the same keys, sign-ins and row level security apply as when the browser talks to Supabase directly.
const UPSTREAM = 'https://vdxesdobcoquszrssdam.supabase.co';
const ALLOWED = /^\/(auth|rest|storage)\/v1\//;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/sb/')) return env.ASSETS.fetch(request);
    const path = url.pathname.slice(3);
    if (!ALLOWED.test(path)) return new Response('Not found', { status: 404 });
    const headers = new Headers(request.headers);
    for (const h of ['host', 'cookie']) headers.delete(h);
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    let res;
    try {
      res = await fetch(UPSTREAM + path + url.search, { method: request.method, headers, body: hasBody ? await request.arrayBuffer() : undefined, redirect: 'manual' });
    } catch {
      return new Response('Upstream not reachable', { status: 502 }); // without the mark below: the app then tries the other way
    }
    const out = new Response(res.body, res);
    out.headers.delete('set-cookie');
    out.headers.set('x-pushpak-relay', '1');
    out.headers.append('access-control-expose-headers', 'x-pushpak-relay');
    return out;
  },
};
