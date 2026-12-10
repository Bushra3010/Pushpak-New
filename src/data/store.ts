/**
 * DUMMY DATA LAYER (localStorage).
 *
 * Every screen reads through `useDB()` and writes through the `api` object below.
 * When the client approves, replace the bodies of these functions with Supabase
 * calls (supabase.from('products')...) — the screens do not need to change.
 */
import { useSyncExternalStore } from 'react';
import { buildSeed } from './seed';
import type {
  Activity, Category, DB, Enquiry, EnquiryItem, CustomerType, EnquiryStatus, MovementType, Product, Settings,
} from './types';

const KEY = 'pushpak-erp-db-v1';
const listeners = new Set<() => void>();

function load(): DB {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return JSON.parse(s) as DB;
  } catch { /* ignore */ }
  const db = buildSeed();
  localStorage.setItem(KEY, JSON.stringify(db));
  return db;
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

// keep multiple tabs (admin + catalogue) in sync
window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue) {
    db = JSON.parse(e.newValue);
    listeners.forEach((l) => l());
  }
});

export function useDB(): DB {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => db,
  );
}

export const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
const nowISO = () => new Date().toISOString();
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120));

function log(next: DB, action: string, detail: string, user = 'Admin'): DB {
  const a: Activity = { id: uid('ac'), at: nowISO(), user, action, detail };
  return { ...next, activity: [a, ...next.activity].slice(0, 200) };
}

// ---------- helpers ----------
export function categoryOf(d: DB, id: string) {
  return d.categories.find((c) => c.id === id);
}

export function stockState(p: Product): 'out' | 'low' | 'ok' {
  if (p.stockQty <= 0) return 'out';
  if (p.stockQty <= p.reorderLevel) return 'low';
  return 'ok';
}

/** Suggest the next Part ID: <CAT>-<SUB>-<NNN> */
export function suggestSku(d: DB, categoryId: string, subcategory: string): string {
  const c = categoryOf(d, categoryId);
  if (!c) return '';
  const sub = c.subcategories.find((s) => s.name === subcategory);
  const base = `${c.prefix}-${sub?.code ?? 'GEN'}-`;
  const used = d.products
    .filter((p) => p.sku.startsWith(base))
    .map((p) => parseInt(p.sku.slice(base.length), 10))
    .filter((n) => !isNaN(n));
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
    similar: others.filter(
      (p) => norm(p.name) === norm(draft.name) && norm(p.brand) === norm(draft.brand) && norm(p.modelRef) === norm(draft.modelRef),
    ),
  };
}

// ---------- API (swap for Supabase later) ----------
export const api = {
  async saveProduct(p: Product): Promise<Product> {
    const exists = db.products.some((x) => x.id === p.id);
    const rec = { ...p, updatedAt: nowISO(), createdAt: exists ? p.createdAt : nowISO() };
    let next: DB = {
      ...db,
      products: exists ? db.products.map((x) => (x.id === p.id ? rec : x)) : [rec, ...db.products],
    };
    if (!exists && rec.stockQty > 0) {
      next.movements = [
        { id: uid('mv'), productId: rec.id, sku: rec.sku, productName: rec.name, type: 'IN', qty: rec.stockQty, balance: rec.stockQty, reason: 'Opening stock', reference: 'NEW-ITEM', at: nowISO(), by: 'Admin' },
        ...next.movements,
      ];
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
      movements: [{ id: uid('mv'), productId, sku: p.sku, productName: p.name, type, qty: balance - p.stockQty, balance, reason, reference, at: nowISO(), by: 'Admin' }, ...db.movements],
    };
    commit(log(next, 'Stock updated', `${p.sku} ${type} ${Math.abs(balance - p.stockQty)} → balance ${balance}`));
    return delay(true);
  },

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

  async saveSettings(s: Settings) {
    commit(log({ ...db, settings: s }, 'Settings saved', 'Company profile & catalogue options'));
    return delay(true);
  },

  async resetDemo() {
    commit(buildSeed());
    return delay(true);
  },
};
