/**
 * DUMMY DATA LAYER (localStorage).
 *
 * Every screen reads through `useDB()` and writes through the `api` object below.
 * When the client approves, replace the bodies of these functions with Supabase
 * calls — the screens do not need to change.
 */
import { useSyncExternalStore } from 'react';
import { buildSeed } from './seed';
import type {
  Activity, Category, Customer, DB, Enquiry, EnquiryItem, CustomerType, EnquiryStatus, FieldDef, Guide, MovementType,
  Product, Role, Settings, Share, StaffUser, Lead, LeadNote, EnquiryType,
} from './types';

import { sb, AUTH_KEY, LOADING_EVENT, OFFLINE_TEXT, isNetworkError } from './supabase';
import { inlineCount, isInline, photoOpens, storeItemPhotos, storePhoto } from './photos';

/**
 * DATA LAYER (Supabase).
 *
 * Screens read a snapshot through `useDB()` and write through `api`. Every write goes through `commit()`,
 * which updates the snapshot at once and then saves only the rows that changed to Supabase.
 *
 * Two modes, chosen by the page:
 *  - staff    (admin pages): signed in with Supabase Auth; loads every table (row level security allows it
 *                            only for emails on the staff list).
 *  - customer (website):     loads only what `catalogue_data()` returns for the customer's session token —
 *                            no cost prices, no other customers.
 */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

// used by normLead() while the saved copy is read at start-up, so it must be defined before reload() runs below
const OLD_CATEGORY: Record<string, string> = { Consumer: 'Individual / Home Customer', 'Reseller / Shop owner': 'Dealer / Retailer', 'Wholesale buyer': 'Dealer / Retailer' };
const TABLES = ['categories', 'brands', 'products', 'movements', 'enquiries', 'leads', 'staff', 'customers', 'shares', 'guides', 'activity'] as const;
type Table = (typeof TABLES)[number];
/** Tables whose newest rows come first in the app (others keep oldest first). */
const NEWEST_FIRST = new Set<Table>(['products', 'movements', 'enquiries', 'leads', 'customers', 'shares', 'guides', 'activity']);

const emptyDB = (): DB => ({ ...buildSeed(), categories: [], brands: [], products: [], movements: [], enquiries: [], leads: [], staff: [], customers: [], shares: [], guides: [], activity: [] });
let db: DB = emptyDB();

export type Mode = 'staff' | 'customer';
export type Status = { mode: Mode | null; ready: boolean; error: string };
let status: Status = { mode: null, ready: false, error: '' };
const setStatus = (s: Partial<Status>) => { status = { ...status, ...s }; notify(); };

// ---------- saving ----------
let saving: Promise<unknown> = Promise.resolve();
let onTheWay = 0;
/** Updates the screen at once and saves in the background, one change after the other. Resolves to false when the server did not take it. */
function commit(next: DB): Promise<boolean> {
  commits++;
  const prev = db;
  db = next;
  notify();
  if (status.mode !== 'staff') return Promise.resolve(true);
  onTheWay++;
  const mine = saving.then(() => persist(prev, next)).catch(() => false).finally(() => { onTheWay--; });
  saving = mine;
  return mine;
}
window.addEventListener('beforeunload', (e) => { if (onTheWay) { e.preventDefault(); e.returnValue = ''; } });

// Every new or changed row is also noted on this device until the server has it, so nothing typed in can get lost
// (failed save, closed tab, no internet). What is left over is offered in the admin panel: see NotSaved in AdminLayout.
type Row = { id: string; name?: string; sku?: string; number?: string; createdAt?: string; updatedAt?: string; at?: string };
type Unsent = { email: string | null; rows: Partial<Record<Table, Row[]>> };
const UNSENT_KEY = 'pushpak-unsent';
let unsent: Unsent = (() => { try { return JSON.parse(localStorage.getItem(UNSENT_KEY) ?? 'null') ?? { email: null, rows: {} }; } catch { return { email: null, rows: {} }; } })();
/** The part of it that is not on its way any more: failed, or left from an earlier visit. */
let stuck: Unsent['rows'] = unsent.rows;
const without = (rows: Unsent['rows'], t: Table, ids: Set<string>) => ({ ...rows, [t]: (rows[t] ?? []).filter((x) => !ids.has(x.id)) });
function noteUnsent(t: Table, rows: Row[], add: boolean) {
  if (t === 'activity') return;
  const ids = new Set(rows.map((x) => x.id));
  const left = without(unsent.email === authEmail ? unsent.rows : {}, t, ids);
  unsent = { email: authEmail, rows: add ? { ...left, [t]: [...left[t]!, ...rows] } : left };
  if (!add) stuck = without(stuck, t, ids);
  try {
    if (Object.values(unsent.rows).some((r) => r?.length)) localStorage.setItem(UNSENT_KEY, JSON.stringify(unsent)); else localStorage.removeItem(UNSENT_KEY);
  } catch { /* no room on this device: still kept while the page is open */ }
}
export const notSaved = () => (unsent.email === authEmail ? stuck : {});

async function persist(prev: DB, next: DB): Promise<boolean> {
  const jobs: { run: () => PromiseLike<{ error: { message: string } | null; status: number }>; t?: Table; rows?: Row[] }[] = [];
  const base = Date.now();
  for (const t of TABLES) {
    const a = prev[t] as Row[];
    const b = next[t] as Row[];
    if (a === b) continue;
    const old = new Map(a.map((x) => [x.id, x]));
    const keep = new Set(b.map((x) => x.id));
    const fresh: { id: string; data: Row; pos: number }[] = [];
    const changed: { id: string; data: Row; updated_at: string }[] = [];
    b.forEach((x, i) => {
      if (!old.has(x.id)) fresh.push({ id: x.id, data: x, pos: NEWEST_FIRST.has(t) ? base - i / 1000 : base + i / 1000 });
      else if (old.get(x.id) !== x) changed.push({ id: x.id, data: x, updated_at: nowISO() });
    });
    const removed = a.filter((x) => !keep.has(x.id)).map((x) => x.id);
    if (fresh.length) jobs.push({ run: () => sb.from(t).upsert(fresh), t, rows: fresh.map((x) => x.data) });
    if (changed.length) jobs.push({ run: () => sb.from(t).upsert(changed), t, rows: changed.map((x) => x.data) });
    if (removed.length) jobs.push({ run: () => sb.from(t).delete().in('id', removed) });
  }
  if (prev.settings !== next.settings) jobs.push({ run: () => sb.from('settings').upsert({ id: 1, data: next.settings, updated_at: nowISO() }) });
  for (const j of jobs) if (j.t) noteUnsent(j.t, j.rows!, true);
  let problem = '';
  await Promise.all(jobs.map(async (j) => {
    for (let n = 1; ; n++) {
      const { error, status: code } = await j.run();
      if (!error) { if (j.t) noteUnsent(j.t, j.rows!, false); return; }
      // a busy server or a short gap in the internet: the same rows can safely be sent again
      if (n < 4 && (isNetworkError(error) || code >= 500 || code === 429)) { await new Promise((r) => setTimeout(r, 1000 * n)); continue; }
      problem = error.message;
      if (j.t && j.t !== 'activity') stuck = { ...without(stuck, j.t, new Set(j.rows!.map((x) => x.id))), [j.t]: [...without(stuck, j.t, new Set(j.rows!.map((x) => x.id)))[j.t]!, ...j.rows!] };
      return;
    }
  }));
  notify();
  if (!problem) return true;
  setTimeout(() => {
    alert(`Could not save to the server: ${problem}\nYour change is kept on this device. Press “Save them now” at the top of the page when the internet works again.`);
    // not awaited by the saves behind this one: loading waits for them, so waiting here would block every later save
    void loadStaff();
  });
  return false;
}

/** Sends everything that did not reach the server again. */
async function resend(): Promise<boolean> {
  let next = db;
  for (const t of TABLES) {
    const rows = notSaved()[t];
    if (!rows?.length) continue;
    const mine = new Map(rows.map((x) => [x.id, x]));
    const have = next[t] as Row[];
    const known = new Set(have.map((x) => x.id));
    next = { ...next, [t]: have.map((x) => (mine.has(x.id) ? { ...mine.get(x.id)! } : x)) };
    const extra = rows.filter((x) => !known.has(x.id));
    for (const x of extra) {
      if (t === 'products') { // the Part ID may have been given to another item meanwhile
        const it = x as unknown as Product;
        const row = next.products.some((y) => y.sku === it.sku) ? { ...it, sku: suggestSku(next, it.categoryId, it.subcategory) } : it;
        next = { ...next, products: [row, ...next.products] };
      } else next = { ...next, [t]: NEWEST_FIRST.has(t) ? [x, ...(next[t] as Row[])] : [...(next[t] as Row[]), x] };
    }
  }
  return next === db ? true : commit(next);
}

/**
 * Once per device: until January 2027 one failed save silently blocked all later ones, while the items still showed on the screen.
 * They are in the copy kept on this device, so compare it with the server before it is overwritten.
 */
const RESCUED_KEY = 'pushpak-rescue-done';
function rescue(copy: DB, fresh: DB) {
  if (localStorage.getItem(RESCUED_KEY) || !['super_admin', 'admin'].includes(currentStaff()?.role ?? '')) return;
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const deleted = fresh.activity.filter((x) => / deleted$/.test(x.action)).map((x) => x.detail).join('\n');
  for (const t of ['categories', 'brands', 'products', 'movements', 'leads', 'customers'] as Table[]) {
    const there = new Map((fresh[t] as Row[]).map((x) => [x.id, x]));
    const lost = ((copy[t] ?? []) as Row[]).filter((x) => {
      const now = there.get(x.id);
      if (now) return !!x.updatedAt && !!now.updatedAt && x.updatedAt > now.updatedAt;
      const label = x.sku ?? x.number ?? x.name ?? x.id;
      return (x.createdAt ?? x.at ?? '') > since && !deleted.includes(label);
    });
    if (lost.length) { noteUnsent(t, lost, true); stuck = { ...stuck, [t]: unsent.rows[t] }; }
  }
  try { localStorage.setItem(RESCUED_KEY, '1'); } catch { /* looked at again next time */ }
}

// ---------- loading ----------
const rowsOf = async (t: Table) => {
  const { data, error } = await sb.from(t).select('data').order('pos', { ascending: !NEWEST_FIRST.has(t) });
  if (error) throw error;
  return (data ?? []).map((r) => r.data);
};

let authEmail: string | null = null;

// ---------- device cache: open instantly with the last data, then refresh in the background ----------
const STAFF_CACHE = 'pushpak-staff-cache';
const CUST_CACHE = 'pushpak-catalogue-cache';
const readCache = <T,>(key: string): T | null => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
const writeCache = (key: string, v: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { localStorage.removeItem(key); /* too big for this device: just skip the cache */ }
};
let cacheTimer = 0;
const saveStaffCache = () => {
  clearTimeout(cacheTimer);
  cacheTimer = window.setTimeout(() => { if (status.mode === 'staff' && authEmail) writeCache(STAFF_CACHE, { email: authEmail, db }); }, 800);
};
listeners.add(() => { if (status.mode === 'staff' && status.ready) saveStaffCache(); });
export const clearDeviceCache = () => { localStorage.removeItem(STAFF_CACHE); localStorage.removeItem(CUST_CACHE); };

// Photos that still sit inside the item data can make the one big answer too heavy for the server or a weak connection.
// Then the items come in small parts, so a part that gets stuck is the only thing fetched again.
const LIGHT_KEY = 'pushpak-light';
const HAS_PHONES = new Set<Table>(['leads', 'enquiries']);
async function itemsAreHeavy(): Promise<boolean> {
  const { data, error } = await sb.from('products').select('id').like('data->images->0->>src', 'data:%').limit(1);
  return !!error || !!data?.length;
}
/** All rows, 1000 at a time (the most the server gives in one answer). */
async function allRows<T>(t: Table, cols: string, max = Infinity): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const size = Math.min(1000, max - out.length);
    const { data, error } = await sb.from(t).select(cols).order('pos', { ascending: !NEWEST_FIRST.has(t) }).order('id').range(out.length, out.length + size - 1);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if ((data?.length ?? 0) < size || out.length >= max) return out;
  }
}
/** null: this person may not see mobile numbers. Only admin_data hides those on the server, so it has to be used. */
async function fetchInParts(): Promise<DB | null> {
  const next = { ...emptyDB() } as DB;
  const lists = next as unknown as Record<Table, unknown[]>;
  const load = async (t: Table) => { lists[t] = (await allRows<{ data: unknown }>(t, 'data', t === 'activity' ? 300 : Infinity)).map((r) => r.data); };
  // every trip to the server takes about a second, so ask for everything at once and wait as few times as possible
  const staffLoaded = load('staff');
  const [heavy, all] = await Promise.all([
    itemsAreHeavy(),
    allRows<{ id: string }>('products', 'id').then((r) => r.map((x) => x.id)),
    staffLoaded,
    sb.from('settings').select('data').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error) throw error;
      if (data?.data) next.settings = { ...next.settings, ...data.data };
    }),
    ...TABLES.filter((t) => t !== 'products' && t !== 'staff' && !HAS_PHONES.has(t)).map(load),
  ]);
  const me = next.staff.find((s) => s.active && s.email.toLowerCase() === authEmail?.toLowerCase());
  if (!me || !canSeeLeadPhones(me)) return null;
  const phones = Promise.all([...HAS_PHONES].map(load));
  const got = new Map<string, Product>();
  const parts: string[][] = [];
  const size = heavy ? 6 : 100;
  for (let i = 0; i < all.length; i += size) parts.push(all.slice(i, i + size));
  const worker = async () => {
    for (let part = parts.shift(); part; part = parts.shift()) {
      const { data, error } = await sb.from('products').select('id,data').in('id', part);
      if (error) throw error;
      for (const r of data ?? []) got.set(r.id, r.data);
      window.dispatchEvent(new CustomEvent(LOADING_EVENT, { detail: `${got.size} of ${all.length} items` }));
    }
  };
  await Promise.all([phones, ...Array.from({ length: 10 }, worker)]);
  next.leads = next.leads.map(normLead);
  next.products = all.flatMap((id) => got.get(id) ?? []);
  return next;
}

/** Everything the admin panel needs: one request (falls back to one request per table). */
async function fetchStaffDB(): Promise<DB> {
  if (!localStorage.getItem(LIGHT_KEY)) { // set when the last load on this device had no photos inside the data
    const parts = await fetchInParts();
    if (parts) return parts;
  }
  const next = { ...emptyDB() } as DB;
  const { data, error } = await sb.rpc('admin_data');
  if (!error && data) {
    const d = data as Record<string, unknown>;
    TABLES.forEach((t) => { (next as unknown as Record<Table, unknown>)[t] = d[t] ?? []; });
    if (d.settings) next.settings = { ...next.settings, ...(d.settings as object) };
    next.leads = next.leads.map(normLead);
    return next;
  }
  if (!error) return next; // signed in, but not on the staff list
  localStorage.removeItem(LIGHT_KEY); // check again next time
  if (error.code !== 'PGRST202') throw error; // only a missing function (older database) is worth the slow way below
  const [lists, settings] = await Promise.all([
    Promise.all(TABLES.map(rowsOf)),
    sb.from('settings').select('data').eq('id', 1).maybeSingle(),
  ]);
  TABLES.forEach((t, i) => { (next as unknown as Record<Table, unknown[]>)[t] = lists[i]; });
  if (settings.data?.data) next.settings = { ...next.settings, ...settings.data.data };
  next.leads = next.leads.map(normLead);
  return next;
}

let commits = 0;
let leaving: Promise<void> = Promise.resolve(); // a sign-out still on its way to the server
async function loadStaff() {
  // show the last data straight away (same person, same device), then bring it up to date.
  // This comes before the sign-in check, which can need a trip to the server (slow on a phone) when the saved sign-in has to be renewed.
  const cached = readCache<{ email: string; db: DB }>(STAFF_CACHE);
  const savedLogin = readCache<{ user?: { email?: string } }>(AUTH_KEY)?.user?.email;
  if (status.mode !== 'staff' && savedLogin && cached?.email === savedLogin && cached.db?.staff?.length) {
    authEmail = savedLogin;
    db = { ...cached.db, leads: (cached.db.leads ?? []).map(normLead) };
    setStatus({ mode: 'staff', ready: true, error: '' });
  }
  await leaving;
  const { data: { session }, error: authError } = await sb.auth.getSession();
  if (!session && isNetworkError(authError) && localStorage.getItem(AUTH_KEY)) {
    // still signed in, the sign-in just could not be renewed on this connection: do not throw the person out
    if (!db.staff.length) setStatus({ mode: 'staff', ready: true, error: OFFLINE_TEXT });
    return;
  }
  authEmail = session?.user.email ?? null;
  if (!session) { db = emptyDB(); setStatus({ mode: 'staff', ready: true, error: '' }); return; }
  if (status.mode !== 'staff' && cached?.email === authEmail && cached.db?.staff?.length) {
    db = { ...cached.db, leads: (cached.db.leads ?? []).map(normLead) };
    setStatus({ mode: 'staff', ready: true, error: '' });
  } else {
    setStatus({ mode: 'staff', ready: status.mode === 'staff' && status.ready, error: '' });
  }
  try {
    for (let tries = 0; tries < 3; tries++) {
      await saving; // else the answer could miss what is still being sent
      const before = commits;
      const fresh = await fetchStaffDB();
      await saving;
      if (commits !== before) continue; // something was saved meanwhile: fetch again so it is included
      const copy = cached?.email === authEmail ? cached.db : null;
      db = fresh;
      rescue(copy ?? fresh, fresh);
      break;
    }
    setStatus({ mode: 'staff', ready: true, error: '' });
    noteWeight();
    writeCache(STAFF_CACHE, { email: authEmail, db });
    await seedIfEmpty();
    void autoMovePhotos();
  } catch (e) {
    if (db.staff.length) return; // keep showing the saved copy; it refreshes on the next visit
    setStatus({ ready: true, error: isNetworkError(e as Error) ? OFFLINE_TEXT : (e as Error).message });
  }
}

const noteWeight = () => { try { if (db.products.some(inlineCount)) localStorage.removeItem(LIGHT_KEY); else if (db.products.length) localStorage.setItem(LIGHT_KEY, '1'); } catch { /* storage full */ } };
/** Photos still inside the item data go to storage by themselves, in the background, when a Super Admin or Admin opens the app. */
let moving = false;
let lastTry = 0;
export let photoStep = ''; // shown in Item Master while it runs
async function autoMovePhotos() {
  if (moving || Date.now() - lastTry < 60000 || !can('products.delete') || !db.products.some(inlineCount)) return;
  moving = true;
  try { await api.movePhotos((done, total) => { photoStep = `${done} of ${total}`; notify(); }); } catch { /* tried again on the next visit */ }
  moving = false; lastTry = Date.now(); photoStep = '';
  noteWeight();
  db = { ...db };
  notify();
}

/** First sign-in of the Super Admin on an empty database: load the demo catalogue so there is something to see. */
async function seedIfEmpty() {
  const me = currentStaff();
  if (me?.role !== 'super_admin' || db.categories.length || db.products.length || db.customers.length) return;
  const seed = buildSeed();
  commit({ ...seed, staff: db.staff, settings: db.settings });
  await saving;
}

const TOKEN_KEY = 'pushpak-customer-token';
const CUST_KEY = 'pushpak-customer-id';

async function loadCustomer() {
  const tok = localStorage.getItem(TOKEN_KEY);
  const cached = readCache<{ token: string | null; db: DB }>(CUST_CACHE);
  if (status.mode !== 'customer' && cached && cached.token === tok && cached.db?.categories?.length) {
    db = cached.db;
    setStatus({ mode: 'customer', ready: true, error: '' });
  } else {
    setStatus({ mode: 'customer', ready: status.mode === 'customer' && status.ready, error: '' });
  }
  const { data, error } = await sb.rpc('catalogue_data', { p_token: tok });
  if (error) { if (status.ready && db.categories.length) return; setStatus({ ready: true, error: error.message }); return; }
  const d = data as Partial<DB> & { customer: Customer | null };
  if (!d.customer) { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(CUST_KEY); }
  db = {
    ...emptyDB(),
    settings: { ...db.settings, ...d.settings },
    categories: d.categories ?? [], brands: d.brands ?? [], products: d.products ?? [], guides: d.guides ?? [], shares: d.shares ?? [],
    customers: d.customer ? [{ ...d.customer, accessCode: '' }] : [],
  };
  setStatus({ mode: 'customer', ready: true, error: '' });
  writeCache(CUST_CACHE, { token: d.customer ? tok : null, db });
}

/** Admin pages run in staff mode; everything else (website, shared links) in customer mode. */
const modeForHash = (): Mode => (location.hash.startsWith('#/admin') ? 'staff' : 'customer');
let loadedAt = 0;
export function reload(mode: Mode = modeForHash()) {
  loadedAt = Date.now();
  return mode === 'staff' ? loadStaff() : loadCustomer();
}
window.addEventListener('hashchange', () => { if (modeForHash() !== status.mode) reload(); });
// pick up changes made on other phones/computers when the user comes back to the tab
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - loadedAt > 20000) reload(); });
// a user waits for leads to be transferred to them, so their open page checks every minute
setInterval(() => { if (status.mode === 'staff' && document.visibilityState === 'visible' && currentStaff()?.role === 'user') reload(); }, 60000);
sb.auth.onAuthStateChange((_e, session) => { authEmail = session?.user.email ?? null; });
reload();

export function useDB(): DB {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => db);
}
export function useStatus(): Status {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => status);
}
export const getDB = () => db;

export const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
const nowISO = () => new Date().toISOString();
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 60));
const code6 = () => String(Math.floor(100000 + Math.random() * 900000));
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join('');

function log(next: DB, action: string, detail: string, user = currentStaff()?.name ?? 'Admin'): DB {
  const a: Activity = { id: uid('ac'), at: nowISO(), user, action, detail };
  return { ...next, activity: [a, ...next.activity].slice(0, 300) };
}

// ---------- sessions ----------
export const currentStaff = (): StaffUser | undefined => (authEmail ? db.staff.find((s) => s.email.toLowerCase() === authEmail!.toLowerCase() && s.active) : undefined);
export const currentCustomer = (): Customer | undefined => {
  const c = db.customers.find((x) => x.id === localStorage.getItem(CUST_KEY));
  return c && customerAccessOk(c) ? c : undefined;
};
export function useStaff() { useDB(); return currentStaff(); }
export function useCustomer() { useDB(); return currentCustomer(); }

export function customerAccessOk(c: Customer) {
  return c.active && (!c.expiresAt || new Date(c.expiresAt) > new Date());
}

// ---------- roles & permissions ----------
export type Perm =
  | 'products.edit' | 'products.delete' | 'products.cost' | 'stock.post' | 'categories.manage' | 'brands.manage'
  | 'guides.manage' | 'customers.manage' | 'shares.manage' | 'enquiries.manage' | 'leads.manage' | 'leads.transfer' | 'users.manage' | 'staff.manage' | 'settings.manage';

export const ROLE_LABEL: Record<Role, string> = { super_admin: 'Super Admin', admin: 'Admin', sub_admin: 'Sub Admin', user: 'User' };
export const ROLE_PERMS: Record<Role, Perm[]> = {
  super_admin: ['products.edit', 'products.delete', 'products.cost', 'stock.post', 'categories.manage', 'brands.manage', 'guides.manage', 'customers.manage', 'shares.manage', 'enquiries.manage', 'leads.manage', 'leads.transfer', 'users.manage', 'staff.manage', 'settings.manage'],
  admin: ['products.edit', 'products.delete', 'products.cost', 'stock.post', 'categories.manage', 'brands.manage', 'guides.manage', 'customers.manage', 'shares.manage', 'enquiries.manage', 'leads.manage', 'leads.transfer', 'users.manage'],
  sub_admin: ['products.edit', 'stock.post', 'enquiries.manage', 'leads.manage', 'leads.transfer', 'shares.manage'],
  user: ['leads.manage'], // only their own leads; enforced by supabase/users.sql
};
export const PERM_LABEL: Record<Perm, string> = {
  'products.edit': 'Add / edit items & photos', 'products.delete': 'Delete / archive items', 'products.cost': 'See cost price & stock value',
  'stock.post': 'Stock in / out entries', 'categories.manage': 'Categories & spec fields', 'brands.manage': 'Brands',
  'guides.manage': 'Buying guides', 'customers.manage': 'Approve catalogue customers', 'shares.manage': 'Share items with customers',
  'enquiries.manage': 'Enquiries', 'leads.manage': 'Leads & follow-ups', 'leads.transfer': 'Add leads & transfer them to others', 'users.manage': 'Create users (ID & password)', 'staff.manage': 'Staff & roles', 'settings.manage': 'Website & company settings',
};
/** Users sign in with a short ID. Supabase Auth needs an email, so the ID gets a made-up domain that never receives mail. */
const USER_DOMAIN = '@user.pushpak.local';
export const USER_ID_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/i;
export const loginEmail = (id: string) => { const t = id.trim().toLowerCase(); return t.includes('@') ? t : t + USER_DOMAIN; };
export const loginId = (email: string) => (email.endsWith(USER_DOMAIN) ? email.slice(0, -USER_DOMAIN.length) : email);
export function can(p: Perm, s = currentStaff()) { return !!s && ROLE_PERMS[s.role].includes(p); }

// ---------- helpers ----------
export function categoryOf(d: DB, id: string) { return d.categories.find((c) => c.id === id); }

export function stockState(p: Pick<Product, 'stockQty' | 'reorderLevel'>): 'out' | 'low' | 'ok' {
  if (p.stockQty <= 0) return 'out';
  if (p.stockQty <= p.reorderLevel) return 'low';
  return 'ok';
}

/** All spec fields that apply to a product: category fields + its part-type fields. */
export function fieldsFor(d: DB, categoryId: string, subcategory: string): FieldDef[] {
  const c = categoryOf(d, categoryId);
  if (!c) return [];
  const sub = c.subcategories.find((s) => s.name === subcategory);
  const seen = new Set<string>();
  return [...c.fields, ...(sub?.fields ?? [])].filter((f) => (seen.has(f.key) ? false : (seen.add(f.key), true)));
}

/** Label/value list for display (filled values only). */
export function specList(d: DB, p: Product, onlyCard = false) {
  const list = fieldsFor(d, p.categoryId, p.subcategory)
    .filter((f) => (!onlyCard || f.showOnCard) && p.specs[f.key])
    .map((f) => ({ label: f.label, value: `${p.specs[f.key]}${f.unit ? ` ${f.unit}` : ''}` }));
  return onlyCard ? list : [...list, ...p.customSpecs.filter((c) => c.label && c.value)];
}

export function searchText(d: DB, p: Product) {
  return [p.sku, p.name, p.brand, p.modelRef, p.subcategory, categoryOf(d, p.categoryId)?.name, ...Object.values(p.specs), ...p.customSpecs.map((c) => c.value), ...p.tags, p.location].join(' ').toLowerCase();
}

export function suggestSku(d: DB, categoryId: string, subcategory: string): string {
  const c = categoryOf(d, categoryId);
  if (!c) return '';
  const sub = c.subcategories.find((s) => s.name === subcategory);
  const base = `${c.prefix}-${sub?.code ?? 'GEN'}-`;
  const used = d.products.filter((p) => p.sku.startsWith(base)).map((p) => parseInt(p.sku.slice(base.length), 10)).filter((n) => !isNaN(n));
  let n = used.length ? Math.max(...used) + 1 : 1;
  let sku = base + String(n).padStart(3, '0');
  while (d.products.some((p) => p.sku === sku)) sku = base + String(++n).padStart(3, '0');
  return sku;
}

export function findDuplicates(d: DB, draft: Pick<Product, 'id' | 'sku' | 'name' | 'brand' | 'modelRef'>) {
  const others = d.products.filter((p) => p.id !== draft.id);
  const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  return {
    skuTaken: others.find((p) => norm(p.sku) === norm(draft.sku)),
    similar: others.filter((p) => norm(p.name) === norm(draft.name) && norm(p.brand) === norm(draft.brand) && norm(p.modelRef) === norm(draft.modelRef)),
  };
}

/** Products a share link gives access to. */
export function shareProducts(d: DB, s: Share): Product[] {
  const live = d.products.filter((p) => p.status === 'active');
  switch (s.scope) {
    case 'product': case 'photo': case 'selection': return live.filter((p) => s.refIds.includes(p.id));
    case 'category': return live.filter((p) => s.refIds.includes(p.categoryId));
    case 'brand': return live.filter((p) => s.refIds.includes(p.brand));
  }
}
export function shareState(s: Share): 'active' | 'expired' | 'revoked' {
  if (s.revoked) return 'revoked';
  if (s.expiresAt && new Date(s.expiresAt) < new Date()) return 'expired';
  return 'active';
}
export const shareUrl = (s: Share) => `${location.origin}${location.pathname}#/s/${s.token}`;

// ---------- leads ----------
export const LEAD_STATUS: Record<Lead['status'], string> = {
  new: 'New', contacted: 'Contacted', confirmed: 'Requirement Confirmed', quoted: 'Quotation Sent', awaiting: 'Awaiting Confirmation', won: 'Closed – Won', lost: 'Closed – Lost',
};
export const isLeadOpen = (l: Lead) => l.status !== 'won' && l.status !== 'lost';
/** Leads saved before the lead desk update (or sent by the website) → today's statuses and customer categories. */
export function normLead(l: Lead): Lead {
  const status = (l.status as string) === 'follow_up' ? (l.quotationSent ? 'quoted' : 'contacted') : l.status;
  const customerType = OLD_CATEGORY[l.customerType] ?? l.customerType;
  return status === l.status && customerType === l.customerType ? l : { ...l, status, customerType };
}
/** Super Admin always sees customer mobile numbers; others unless it is switched off for them (Staff & Roles). */
export const canSeeLeadPhones = (s = currentStaff()) => !!s && (s.role === 'super_admin' || s.seeLeadPhones !== false);
export const maskPhone = (p: string) => `••••••${p.replace(/\D/g, '').slice(-4)}`;
/** Who gets a new lead of this enquiry type: the staff member set for it with the fewest open leads. */
export function assigneeFor(d: DB, type: EnquiryType | '' | undefined): string {
  if (!type) return '';
  const who = d.staff.filter((s) => s.active && s.leadTypes?.includes(type));
  const load = (name: string) => d.leads.filter((l) => isLeadOpen(l) && l.assignedTo === name).length;
  return [...who].sort((a, b) => load(a.name) - load(b.name))[0]?.name ?? '';
}
/** Whole days since the lead came in (open leads), or how long it took to close. */
export function leadAgeDays(l: Lead) {
  const end = l.closedAt ? +new Date(l.closedAt) : Date.now();
  return Math.max(0, Math.floor((end - +new Date(l.createdAt)) / 864e5));
}
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** 'overdue' | 'today' | 'later' | null for an open lead's next follow-up. */
export function followUpState(l: Lead): 'overdue' | 'today' | 'later' | null {
  if (!isLeadOpen(l) || !l.nextFollowUp) return null;
  const t = todayStr();
  return l.nextFollowUp < t ? 'overdue' : l.nextFollowUp === t ? 'today' : 'later';
}

const setupHint = (e: { code?: string; message: string }, file = 'users.sql') => (e.code === 'PGRST202' ? `This is not switched on yet. Run supabase/${file} in Supabase once, then try again.` : isNetworkError(e) ? OFFLINE_TEXT : e.message);

// ---------- API (swap for Supabase later) ----------
export const api = {
  // staff sign-in (Supabase Auth)
  async staffLogin(email: string, password: string) {
    await leaving; // otherwise a slow sign-out would end the new session
    const { data, error } = await sb.auth.signInWithPassword({ email: loginEmail(email), password });
    if (error) throw new Error(/invalid login/i.test(error.message) ? 'Wrong ID or password' : isNetworkError(error) ? OFFLINE_TEXT : error.message);
    // a failed load must not look like a disabled account
    let fresh: DB;
    try { fresh = await fetchStaffDB(); } catch (e) { throw new Error(isNetworkError(e as Error) ? OFFLINE_TEXT : (e as Error).message); }
    authEmail = data.user.email ?? null;
    db = fresh;
    loadedAt = Date.now();
    setStatus({ mode: 'staff', ready: true, error: '' });
    const s = currentStaff();
    if (!s) { await sb.auth.signOut(); authEmail = null; db = emptyDB(); notify(); throw new Error('This login is disabled or not on the staff list. Ask the Admin.'); }
    commit(log(db, 'Signed in', ROLE_LABEL[s.role], s.name));
    seedIfEmpty();
    return s;
  },
  async staffLogout() {
    // leave the screen at once; telling the server can take its time
    clearTimeout(cacheTimer);
    localStorage.removeItem(STAFF_CACHE);
    authEmail = null; db = emptyDB(); notify();
    leaving = saving.then(async () => {
      const { error } = await sb.auth.signOut();
      if (error) localStorage.removeItem(AUTH_KEY); // server not reached: still sign out on this device
    }).catch(() => localStorage.removeItem(AUTH_KEY));
    await leaving;
  },

  // customer sign-in with mobile number only; a new number becomes a customer (and a lead) in the database
  async customerLogin(phone: string, name = '', type: CustomerType = 'Consumer') {
    const { data, error } = await sb.rpc('customer_login', { p_phone: phone, p_name: name, p_type: type });
    if (error) throw new Error(error.message);
    const r = data as { token: string; customerId: string };
    localStorage.setItem(TOKEN_KEY, r.token);
    localStorage.setItem(CUST_KEY, r.customerId);
    await loadCustomer();
    return currentCustomer();
  },
  async customerLogout() {
    const t = localStorage.getItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(CUST_KEY); localStorage.removeItem(CUST_CACHE);
    if (t) await sb.rpc('customer_logout', { p_token: t });
    await loadCustomer();
  },
  /** A visitor without access leaves their requirement; it lands in Leads. */
  async submitLead(input: { name: string; phone: string; city: string; customerType: string; enquiryType: string; requirement: string }) {
    const { data, error } = await sb.rpc('submit_lead', { p_input: input });
    if (error) throw new Error(error.message);
    return data as { number: string };
  },
  trackView(_customerId: string) {
    sb.rpc('track_view', { p_token: localStorage.getItem(TOKEN_KEY) }).then(() => {});
  },

  // products
  async saveProduct(input: Product): Promise<Product> {
    let p = input;
    // new photos go to storage first; if that fails they are saved inside the item, so nothing is lost (movePhotos picks them up later)
    if (status.mode === 'staff' && inlineCount(p)) {
      try { const at = await storeItemPhotos(p); p = { ...p, images: p.images.map((x) => (at[x.id] ? { ...x, src: at[x.id] } : x)) }; } catch { /* see above */ }
    }
    const exists = db.products.some((x) => x.id === p.id);
    const rec = { ...p, updatedAt: nowISO(), createdAt: exists ? p.createdAt : nowISO() };
    let next: DB = { ...db, products: exists ? db.products.map((x) => (x.id === p.id ? rec : x)) : [rec, ...db.products] };
    if (!exists && rec.stockQty > 0) {
      const first = `mv-open-${rec.id}`; // same id when a failed save is repeated
      next.movements = [{ id: first, productId: rec.id, sku: rec.sku, productName: rec.name, type: 'IN', qty: rec.stockQty, balance: rec.stockQty, reason: 'Opening stock', reference: 'NEW-ITEM', at: nowISO(), by: currentStaff()?.name ?? 'Admin' }, ...next.movements.filter((m) => m.id !== first)];
    }
    next = log(next, exists ? 'Product edited' : 'Product created', `${rec.sku} · ${rec.name}`);
    if (!(await commit(next))) throw new Error('not saved');
    return rec;
  },
  resend,
  /** Moves photos that are still inside the item data to storage, item by item. The copy in the data is only dropped once the stored photo opens. */
  async movePhotos(onProgress: (done: number, total: number) => void): Promise<{ moved: number; failed: number }> {
    await saving;
    const items = db.products.filter(inlineCount);
    let moved = 0, failed = 0;
    let done = 0;
    const queue = [...items];
    onProgress(0, items.length);
    const moveOne = async (item: Product) => {
      try {
        const at = await storeItemPhotos(item);
        // change only the photo addresses, on the newest version of the item: someone else may have edited it meanwhile
        const [ok, { data: row, error }] = await Promise.all([
          Promise.all(Object.values(at).map(photoOpens)),
          sb.from('products').select('data').eq('id', item.id).single(),
        ]);
        if (ok.includes(false)) throw new Error('not readable');
        if (error) throw error;
        const now = row.data as Product;
        const rec = { ...now, images: now.images.map((x) => (isInline(x.src) && at[x.id] ? { ...x, src: at[x.id] } : x)) };
        const { error: e2 } = await sb.from('products').update({ data: rec, updated_at: nowISO() }).eq('id', item.id);
        if (e2) throw e2;
        commits++; // a load that is under way must fetch again
        db = { ...db, products: db.products.map((x) => (x.id === item.id ? rec : x)) };
        notify();
        moved += Object.keys(at).length;
      } catch { failed += inlineCount(item); }
      onProgress(++done, items.length);
    };
    // several items at a time: one after the other takes many minutes
    await Promise.all(Array.from({ length: 8 }, async () => { for (let item = queue.shift(); item; item = queue.shift()) await moveOne(item); }));
    for (const c of db.categories.filter((x) => isInline(x.image))) await this.saveCategory(c);
    onProgress(items.length, items.length);
    return { moved, failed };
  },
  async deleteProducts(ids: string[]) {
    const gone = db.products.filter((p) => ids.includes(p.id));
    commit(log({ ...db, products: db.products.filter((p) => !ids.includes(p.id)) }, 'Product deleted', gone.map((g) => g.sku).join(', ')));
    return delay(true);
  },
  async setStatus(ids: string[], status: Product['status']) {
    commit(log({ ...db, products: db.products.map((p) => (ids.includes(p.id) ? { ...p, status, updatedAt: nowISO() } : p)) }, 'Status changed', `${ids.length} item(s) → ${status}`));
    return delay(true);
  },
  async adjustStock(productId: string, type: MovementType, qty: number, reason: string, reference: string) {
    const p = db.products.find((x) => x.id === productId);
    if (!p) return;
    const delta = type === 'IN' ? Math.abs(qty) : type === 'OUT' ? -Math.abs(qty) : qty - p.stockQty;
    const balance = Math.max(0, p.stockQty + delta);
    const next: DB = {
      ...db,
      products: db.products.map((x) => (x.id === productId ? { ...x, stockQty: balance, updatedAt: nowISO() } : x)),
      movements: [{ id: uid('mv'), productId, sku: p.sku, productName: p.name, type, qty: balance - p.stockQty, balance, reason, reference, at: nowISO(), by: currentStaff()?.name ?? 'Admin' }, ...db.movements],
    };
    commit(log(next, 'Stock updated', `${p.sku} ${type} ${Math.abs(balance - p.stockQty)} → balance ${balance}`));
    return delay(true);
  },

  // masters
  async saveCategory(input: Category) {
    let c = input;
    if (status.mode === 'staff' && isInline(c.image)) {
      try { c = { ...c, image: await storePhoto(`category/${c.id}-${Date.now()}.jpg`, c.image!) }; } catch { /* stays inside the data */ }
    }
    const exists = db.categories.some((x) => x.id === c.id);
    commit(log({ ...db, categories: exists ? db.categories.map((x) => (x.id === c.id ? c : x)) : [...db.categories, c] }, exists ? 'Category edited' : 'Category created', c.name));
    return delay(c);
  },
  async deleteCategory(id: string) {
    const c = categoryOf(db, id);
    commit(log({ ...db, categories: db.categories.filter((x) => x.id !== id) }, 'Category deleted', c?.name ?? id));
    return delay(true);
  },
  async addBrand(name: string) {
    commit(log({ ...db, brands: [...db.brands, { id: uid('br'), name, createdAt: nowISO() }] }, 'Brand added', name));
    return delay(true);
  },
  async deleteBrand(id: string) {
    const b = db.brands.find((x) => x.id === id);
    commit(log({ ...db, brands: db.brands.filter((x) => x.id !== id) }, 'Brand removed', b?.name ?? id));
    return delay(true);
  },

  // enquiries
  async createEnquiry(input: { customerName: string; phone: string; city: string; customerType: CustomerType; note: string; items: EnquiryItem[] }) {
    const { data, error } = await sb.rpc('create_enquiry', { p_token: localStorage.getItem(TOKEN_KEY), p_input: input });
    if (error) throw new Error(error.message);
    return data as Enquiry;
  },
  async setEnquiryStatus(id: string, status: EnquiryStatus) {
    const e = db.enquiries.find((x) => x.id === id);
    commit(log({ ...db, enquiries: db.enquiries.map((x) => (x.id === id ? { ...x, status } : x)) }, 'Enquiry updated', `${e?.number} → ${status}`));
    return delay(true);
  },

  // leads
  async saveLead(l: Lead, note?: string) {
    const exists = db.leads.some((x) => x.id === l.id);
    const by = currentStaff()?.name ?? 'Admin';
    const n = db.leads.reduce((m, x) => Math.max(m, parseInt(x.number.slice(3), 10) || 0), 0) + 1;
    const prev = db.leads.find((x) => x.id === l.id);
    const closing = !isLeadOpen(l) && (!prev || isLeadOpen(prev));
    // the activity history records every change of status or owner by itself
    const auto: string[] = [];
    if (prev && prev.status !== l.status) auto.push(`Status: ${LEAD_STATUS[prev.status] ?? prev.status} → ${LEAD_STATUS[l.status]}`);
    if (prev && prev.assignedTo !== l.assignedTo) auto.push(l.assignedTo ? `Assigned to ${l.assignedTo}` : 'Unassigned');
    const text = [note?.trim(), ...auto].filter(Boolean).join(' · ');
    const notes: LeadNote[] = text ? [{ id: uid('ln'), at: nowISO(), by, text }, ...l.notes] : l.notes;
    const rec: Lead = {
      ...l, notes, updatedAt: nowISO(),
      number: exists ? l.number : `LD-${String(n).padStart(4, '0')}`,
      createdAt: exists ? l.createdAt : nowISO(), createdBy: exists ? l.createdBy : by,
      closedAt: isLeadOpen(l) ? null : closing ? nowISO() : l.closedAt,
      quoteSentAt: l.quotationSent ? (l.quoteSentAt ?? nowISO()) : null,
    };
    commit(log({ ...db, leads: exists ? db.leads.map((x) => (x.id === l.id ? rec : x)) : [rec, ...db.leads] }, exists ? 'Lead updated' : 'Lead added', `${rec.number} · ${rec.name}`));
    return delay(rec);
  },
  async deleteLead(id: string) {
    const l = db.leads.find((x) => x.id === id);
    commit(log({ ...db, leads: db.leads.filter((x) => x.id !== id) }, 'Lead deleted', l ? `${l.number} · ${l.name}` : id));
    return delay(true);
  },

  /** Give leads to someone else ('' = nobody). Done in the database so notes saved by others meanwhile are kept. */
  async transferLeads(ids: string[], to: string) {
    await saving;
    const { data, error } = await sb.rpc('transfer_leads', { p_ids: ids, p_to: to });
    if (error) throw new Error(setupHint(error));
    await loadStaff();
    return data as number;
  },

  // users (login + staff row are made together in the database)
  async saveUser(u: { id: string; name: string; login: string; phone: string; active: boolean }, password: string) {
    const { data, error } = await sb.rpc('save_user', { p: { id: u.id, name: u.name, email: loginEmail(u.login), phone: u.phone, active: u.active }, p_password: password || null });
    if (error) throw new Error(setupHint(error));
    await loadStaff();
    return data as StaffUser;
  },
  async deleteUser(id: string) {
    const { error } = await sb.rpc('delete_user', { p_id: id });
    if (error) throw new Error(setupHint(error));
    await loadStaff();
  },

  // staff
  async saveStaff(s: StaffUser) {
    const exists = db.staff.some((x) => x.id === s.id);
    commit(log({ ...db, staff: exists ? db.staff.map((x) => (x.id === s.id ? s : x)) : [...db.staff, s] }, exists ? 'Staff updated' : 'Staff added', `${s.name} · ${ROLE_LABEL[s.role]}`));
    return delay(s);
  },
  /** Super Admin only: makes the login of a staff member, or changes its password. */
  async setStaffPassword(id: string, password: string) {
    await saving; // the staff row (and its email) must be in the database first
    const { error } = await sb.rpc('set_staff_password', { p_id: id, p_password: password });
    if (error) throw new Error(setupHint(error, 'staff_password.sql'));
  },
  /** Ids of staff who have a login; null when that cannot be told. */
  async staffWithLogin(): Promise<string[] | null> {
    await saving;
    const { data } = await sb.rpc('staff_with_login');
    return (data as string[] | null) ?? null;
  },
  async deleteStaff(id: string) {
    const s = db.staff.find((x) => x.id === id);
    commit(log({ ...db, staff: db.staff.filter((x) => x.id !== id) }, 'Staff removed', s?.name ?? id));
    return delay(true);
  },

  // customers
  newAccessCode: code6,
  async saveCustomer(c: Customer) {
    const exists = db.customers.some((x) => x.id === c.id);
    commit(log({ ...db, customers: exists ? db.customers.map((x) => (x.id === c.id ? c : x)) : [c, ...db.customers] }, exists ? 'Customer access updated' : 'Customer approved', `${c.name} (${c.phone})`));
    return delay(c);
  },
  async deleteCustomer(id: string) {
    const c = db.customers.find((x) => x.id === id);
    commit(log({ ...db, customers: db.customers.filter((x) => x.id !== id), shares: db.shares.filter((s) => s.recipientId !== id) }, 'Customer removed', c?.name ?? id));
    return delay(true);
  },

  // shares
  async createShares(input: Omit<Share, 'id' | 'token' | 'recipientId' | 'revoked' | 'views' | 'lastOpenedAt' | 'createdAt' | 'createdBy'>, recipientIds: string[], by?: string) {
    const created: Share[] = recipientIds.map((rid) => ({ ...input, id: uid('sh'), token: token(), recipientId: rid, revoked: false, views: 0, lastOpenedAt: null, createdAt: nowISO(), createdBy: by ?? currentStaff()?.name ?? 'Admin' }));
    const names = created.map((s) => db.customers.find((c) => c.id === s.recipientId)?.name).join(', ');
    commit(log({ ...db, shares: [...created, ...db.shares] }, 'Shared', `${input.scope} → ${names}`, by ?? currentStaff()?.name));
    return delay(created);
  },
  async revokeShare(id: string) {
    commit(log({ ...db, shares: db.shares.map((s) => (s.id === id ? { ...s, revoked: true } : s)) }, 'Share revoked', id));
    return delay(true);
  },
  openShare(id: string) {
    sb.rpc('open_share', { p_token: localStorage.getItem(TOKEN_KEY), p_share_id: id }).then(() => {});
  },

  // guides
  async saveGuide(g: Guide) {
    const exists = db.guides.some((x) => x.id === g.id);
    const rec = { ...g, updatedAt: nowISO() };
    commit(log({ ...db, guides: exists ? db.guides.map((x) => (x.id === g.id ? rec : x)) : [rec, ...db.guides] }, exists ? 'Guide edited' : 'Guide created', g.title));
    return delay(rec);
  },
  async deleteGuide(id: string) {
    const g = db.guides.find((x) => x.id === id);
    commit(log({ ...db, guides: db.guides.filter((x) => x.id !== id) }, 'Guide deleted', g?.title ?? id));
    return delay(true);
  },

  async saveSettings(s: Settings) {
    commit(log({ ...db, settings: s }, 'Settings saved', 'Company profile & website options'));
    return delay(true);
  },
  /** Replace all items, customers, leads… with the demo set. Staff accounts and company settings are kept. */
  async resetDemo() {
    commit({ ...buildSeed(), staff: db.staff, settings: db.settings });
    await saving;
    return true;
  },
};
