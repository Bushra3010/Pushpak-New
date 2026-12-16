/**
 * DUMMY DATA LAYER (localStorage).
 *
 * Every screen reads through `useDB()` and writes through the `api` object below.
 * When the client approves, replace the bodies of these functions with Supabase
 * calls — the screens do not need to change.
 */
import { useSyncExternalStore } from 'react';
import { buildSeed, seedLeads } from './seed';
import type {
  Activity, Category, Customer, DB, Enquiry, EnquiryItem, CustomerType, EnquiryStatus, FieldDef, Guide, MovementType,
  Product, Role, Settings, Share, StaffUser, Lead, LeadNote,
} from './types';

const KEY = 'pushpak-erp-db-v2';
const listeners = new Set<() => void>();

function load(): DB {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return migrate(JSON.parse(s) as DB);
  } catch { /* ignore */ }
  localStorage.removeItem('pushpak-erp-db-v1');
  const db = buildSeed();
  localStorage.setItem(KEY, JSON.stringify(db));
  return db;
}

/** Bring data saved by an older version of the demo up to date. */
function migrate(d: DB): DB {
  let changed = false;
  if (!Array.isArray(d.leads)) { d.leads = structuredClone(seedLeads); changed = true; }
  if (d.settings?.whatsapp === '919840000000') { d.settings = { ...d.settings, whatsapp: '919840101130' }; changed = true; }
  if (d.settings?.phone === '+91 98400 00000') { d.settings = { ...d.settings, phone: '+91 98401 01130' }; changed = true; }
  if (changed) localStorage.setItem(KEY, JSON.stringify(d));
  return d;
}

let db: DB = load();

function commit(next: DB) {
  db = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch (e) {
    alert('Browser storage is full (demo mode). Remove a few large photos or reset demo data.');
    throw e;
  }
  listeners.forEach((l) => l());
}

window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue) {
    db = JSON.parse(e.newValue);
    listeners.forEach((l) => l());
  }
});

export function useDB(): DB {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => db);
}
export const getDB = () => db;

export const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
const nowISO = () => new Date().toISOString();
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120));
const code6 = () => String(Math.floor(100000 + Math.random() * 900000));
const token = () => Math.random().toString(36).slice(2, 8);

function log(next: DB, action: string, detail: string, user = currentStaff()?.name ?? 'Admin'): DB {
  const a: Activity = { id: uid('ac'), at: nowISO(), user, action, detail };
  return { ...next, activity: [a, ...next.activity].slice(0, 300) };
}

// ---------- sessions (demo) ----------
const STAFF_KEY = 'pushpak-staff-session';
const CUST_KEY = 'pushpak-customer-session';
export const currentStaff = (): StaffUser | undefined => db.staff.find((s) => s.id === sessionStorage.getItem(STAFF_KEY) && s.active);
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
  | 'guides.manage' | 'customers.manage' | 'shares.manage' | 'enquiries.manage' | 'leads.manage' | 'staff.manage' | 'settings.manage';

export const ROLE_LABEL: Record<Role, string> = { super_admin: 'Super Admin', admin: 'Admin', sub_admin: 'Sub Admin' };
export const ROLE_PERMS: Record<Role, Perm[]> = {
  super_admin: ['products.edit', 'products.delete', 'products.cost', 'stock.post', 'categories.manage', 'brands.manage', 'guides.manage', 'customers.manage', 'shares.manage', 'enquiries.manage', 'leads.manage', 'staff.manage', 'settings.manage'],
  admin: ['products.edit', 'products.delete', 'products.cost', 'stock.post', 'categories.manage', 'brands.manage', 'guides.manage', 'customers.manage', 'shares.manage', 'enquiries.manage', 'leads.manage'],
  sub_admin: ['products.edit', 'stock.post', 'enquiries.manage', 'leads.manage', 'shares.manage'],
};
export const PERM_LABEL: Record<Perm, string> = {
  'products.edit': 'Add / edit items & photos', 'products.delete': 'Delete / archive items', 'products.cost': 'See cost price & stock value',
  'stock.post': 'Stock in / out entries', 'categories.manage': 'Categories & spec fields', 'brands.manage': 'Brands',
  'guides.manage': 'Buying guides', 'customers.manage': 'Approve catalogue customers', 'shares.manage': 'Share items with customers',
  'enquiries.manage': 'Enquiries', 'leads.manage': 'Leads & follow-ups', 'staff.manage': 'Staff & roles', 'settings.manage': 'Website & company settings',
};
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
export const isLeadOpen = (l: Lead) => l.status === 'new' || l.status === 'follow_up';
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

// ---------- API (swap for Supabase later) ----------
export const api = {
  // auth (demo)
  async staffLogin(email: string, pin: string) {
    const s = db.staff.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.pin === pin.trim());
    if (!s) throw new Error('Wrong email or PIN');
    if (!s.active) throw new Error('This staff account is disabled');
    sessionStorage.setItem(STAFF_KEY, s.id);
    commit(log({ ...db, staff: db.staff.map((x) => (x.id === s.id ? { ...x, lastLoginAt: nowISO() } : x)) }, 'Signed in', ROLE_LABEL[s.role], s.name));
    return delay(s);
  },
  staffLogout() { sessionStorage.removeItem(STAFF_KEY); listeners.forEach((l) => l()); },

  async customerLogin(phone: string, accessCode: string) {
    const digits = phone.replace(/\D/g, '').slice(-10);
    const c = db.customers.find((x) => x.phone.replace(/\D/g, '').slice(-10) === digits && x.accessCode === accessCode.trim());
    if (!c) throw new Error('Mobile number or access code is wrong');
    if (!c.active) throw new Error('Your access has been paused. Please contact the shop.');
    if (!customerAccessOk(c)) throw new Error('Your access has expired. Please contact the shop.');
    localStorage.setItem(CUST_KEY, c.id);
    commit(log({ ...db, customers: db.customers.map((x) => (x.id === c.id ? { ...x, lastSeenAt: nowISO() } : x)) }, 'Customer signed in', `${c.name} (${c.phone})`, 'Catalogue'));
    return delay(c);
  },
  customerLogout() { localStorage.removeItem(CUST_KEY); listeners.forEach((l) => l()); },
  trackView(customerId: string) {
    db = { ...db, customers: db.customers.map((x) => (x.id === customerId ? { ...x, views: x.views + 1, lastSeenAt: nowISO() } : x)) };
    localStorage.setItem(KEY, JSON.stringify(db));
  },

  // products
  async saveProduct(p: Product): Promise<Product> {
    const exists = db.products.some((x) => x.id === p.id);
    const rec = { ...p, updatedAt: nowISO(), createdAt: exists ? p.createdAt : nowISO() };
    let next: DB = { ...db, products: exists ? db.products.map((x) => (x.id === p.id ? rec : x)) : [rec, ...db.products] };
    if (!exists && rec.stockQty > 0) {
      next.movements = [{ id: uid('mv'), productId: rec.id, sku: rec.sku, productName: rec.name, type: 'IN', qty: rec.stockQty, balance: rec.stockQty, reason: 'Opening stock', reference: 'NEW-ITEM', at: nowISO(), by: currentStaff()?.name ?? 'Admin' }, ...next.movements];
    }
    next = log(next, exists ? 'Product edited' : 'Product created', `${rec.sku} · ${rec.name}`);
    commit(next);
    return delay(rec);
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
  async saveCategory(c: Category) {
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
    const n = db.enquiries.length + 1;
    const e: Enquiry = { id: uid('enq'), number: `ENQ-${String(n).padStart(4, '0')}`, status: 'new', createdAt: nowISO(), ...input };
    commit(log({ ...db, enquiries: [e, ...db.enquiries] }, 'Enquiry received', `${e.number} from ${e.customerName} (${e.items.length} items)`, 'Catalogue'));
    return delay(e);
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
    const notes: LeadNote[] = note?.trim() ? [{ id: uid('ln'), at: nowISO(), by, text: note.trim() }, ...l.notes] : l.notes;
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

  // staff
  async saveStaff(s: StaffUser) {
    const exists = db.staff.some((x) => x.id === s.id);
    commit(log({ ...db, staff: exists ? db.staff.map((x) => (x.id === s.id ? s : x)) : [...db.staff, s] }, exists ? 'Staff updated' : 'Staff added', `${s.name} · ${ROLE_LABEL[s.role]}`));
    return delay(s);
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
    db = { ...db, shares: db.shares.map((s) => (s.id === id ? { ...s, views: s.views + 1, lastOpenedAt: nowISO() } : s)) };
    localStorage.setItem(KEY, JSON.stringify(db));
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
  async resetDemo() {
    commit(buildSeed());
    return delay(true);
  },
};
