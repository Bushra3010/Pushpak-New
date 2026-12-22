// Domain types. These map 1:1 to the future Supabase tables
// (categories, brands, products, stock_movements, enquiries, staff, customers, shares, guides, activity_log).

export type ProductStatus = 'active' | 'draft' | 'archived';
export type ShapeKind = 'cylinder' | 'motor' | 'board' | 'box' | 'coil' | 'rod' | 'gasket' | 'tank' | 'tool';

/** A specification field the admin defines for a category or a part type. */
export type FieldType = 'text' | 'number' | 'select' | 'textarea';
export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  unit?: string;
  options?: string[]; // for select
  showOnCard: boolean; // show on the catalogue card (max ~3 look best)
  required?: boolean;
}

export interface Category {
  id: string;
  name: string;
  prefix: string; // used for auto Part ID, e.g. AC
  color: string;
  image?: string; // cover photo for the website tile (optional)
  description: string;
  fields: FieldDef[]; // spec fields for every product in this category
  subcategories: Subcategory[];
  active: boolean;
  createdAt: string;
}

export interface Subcategory {
  name: string;
  code: string; // e.g. CAP
  shape: ShapeKind;
  fields: FieldDef[]; // extra fields only for this part type
}

export interface Brand {
  id: string;
  name: string;
  createdAt: string;
}

export interface ProductImage {
  id: string;
  label: string; // Front / Side / Back / Dimensions / Other
  src: string; // data URL (dummy) -> Supabase Storage URL later
}

export interface Spin360 {
  frames: string[]; // public image URLs (Supabase Storage), one per angle, in order
  source: 'video' | 'photos';
  createdAt: string;
}

export interface CustomSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  sku: string; // Part ID
  name: string;
  categoryId: string;
  subcategory: string;
  brand: string;
  modelRef: string;
  description: string; // long text; catalogue shows first lines + "more"
  specs: Record<string, string>; // values for category + part-type fields
  customSpecs: CustomSpec[]; // one-off fields for this product only
  hsn: string;
  // inventory
  stockQty: number;
  reorderLevel: number;
  unit: string;
  location: string;
  // pricing
  costPrice: number | null;
  sellingPrice: number | null;
  priceOnRequest: boolean;
  // media + meta
  images: ProductImage[];
  spin360?: Spin360 | null; // photos taken all the way around the part, in order
  tags: string[];
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
}

export type MovementType = 'IN' | 'OUT' | 'ADJUST';

export interface StockMovement {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  type: MovementType;
  qty: number;
  balance: number;
  reason: string;
  reference: string;
  at: string;
  by: string;
}

export type CustomerType = 'Consumer' | 'Technician' | 'Reseller / Shop owner' | 'Wholesale buyer';
export type EnquiryStatus = 'new' | 'in-progress' | 'quoted' | 'closed';

export interface EnquiryItem {
  productId: string;
  sku: string;
  name: string;
  qty: number;
}

export interface Enquiry {
  id: string;
  number: string;
  customerName: string;
  phone: string;
  city: string;
  customerType: CustomerType;
  note: string;
  items: EnquiryItem[];
  status: EnquiryStatus;
  createdAt: string;
}

// ---------- leads (WhatsApp / call / walk-in follow-up tracker) ----------
/** new → contacted → confirmed → quoted → awaiting are "open"; won / lost are "closed". */
export type LeadStatus = 'new' | 'contacted' | 'confirmed' | 'quoted' | 'awaiting' | 'won' | 'lost';
export type LeadSource = 'WhatsApp' | 'Phone call' | 'Walk-in' | 'Google Search / Maps' | 'Instagram' | 'Facebook' | 'Website enquiry' | 'Website form' | 'Website sign-up' | 'Reference' | 'Other';
export type EnquiryType = 'Spare Parts' | 'Air Conditioner (AC)' | 'Service / Repair' | 'Installation' | 'Other Enquiry';
export type LeadPriority = 'Normal' | 'High' | 'Urgent';

export interface LeadNote { id: string; at: string; by: string; text: string }
/** A photo or document attached to a lead (kept in the private "lead-files" storage bucket). */
export interface LeadFile { id: string; name: string; path: string; type: string; size: number; at: string; by: string }

export interface Lead {
  id: string;
  number: string; // LD-0001
  name: string;
  phone: string;
  city: string;
  customerType: string; // customer category (see LEAD_CATEGORIES)
  source: LeadSource;
  enquiryType?: EnquiryType | '';
  productCategory?: string;
  requirement: string;
  status: LeadStatus;
  quotationSent: boolean;
  quoteAmount: number | null;
  quoteSentAt: string | null;
  nextFollowUp: string | null; // YYYY-MM-DD
  assignedTo: string; // staff name
  priority?: LeadPriority;
  remarks?: string; // internal remarks
  files?: LeadFile[];
  lostReason: string;
  notes: LeadNote[];
  enquiryId?: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  createdBy: string;
}

// ---------- staff & roles ----------
export type Role = 'super_admin' | 'admin' | 'sub_admin' | 'user'; // user = sees only the leads assigned to them

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  pin?: string; // no longer used: staff sign in with email + password (Supabase Auth)
  active: boolean;
  leadTypes?: EnquiryType[]; // new leads of these enquiry types are given to this person
  seeLeadPhones?: boolean; // false = customer mobile numbers are hidden from this person (Super Admin always sees them)
  lastLoginAt: string | null;
  createdAt: string;
}

// ---------- catalogue access (approved viewers) ----------
export interface Customer {
  id: string;
  name: string;
  phone: string;
  city: string;
  type: CustomerType;
  accessCode?: string; // no longer used: customers sign in with their mobile number
  selfSignup?: boolean; // signed up on the website themselves
  active: boolean;
  expiresAt: string | null; // access ends on this date
  allowedCategoryIds: string[]; // empty = all categories
  canSeePrices: boolean;
  canShare: boolean; // may forward items to other approved customers
  lastSeenAt: string | null;
  views: number;
  createdAt: string;
}

export type ShareScope = 'product' | 'photo' | 'category' | 'brand' | 'selection';

export interface Share {
  id: string;
  token: string;
  recipientId: string; // only this customer can open the link
  scope: ShareScope;
  refIds: string[]; // product ids / category id / brand name
  photoId?: string; // for a single photo share
  note: string;
  expiresAt: string | null;
  revoked: boolean;
  views: number;
  lastOpenedAt: string | null;
  createdBy: string;
  createdAt: string;
}

// ---------- buying guides ----------
export interface GuideSection {
  id: string;
  heading: string;
  body: string;
}

export interface Guide {
  id: string;
  title: string;
  categoryId: string;
  summary: string;
  sections: GuideSection[];
  productIds: string[];
  status: 'published' | 'draft';
  updatedAt: string;
}

export interface Activity {
  id: string;
  at: string;
  user: string;
  action: string;
  detail: string;
}

export interface Settings {
  companyName: string;
  tagline: string;
  about: string;
  address: string;
  mapQuery: string;
  mapUrl?: string; // the shop's own Google Maps link (Share → Copy link)
  hours: string;
  phone: string;
  whatsapp: string;
  email: string;
  gstin: string;
  facebook: string;
  instagram: string;
  youtube: string;
  showPricesInCatalogue: boolean;
  showStockInCatalogue: boolean;
  requireCatalogueLogin: boolean;
  protectContent: boolean; // watermark + block copy / save / print
}

export interface DB {
  version: number;
  categories: Category[];
  brands: Brand[];
  products: Product[];
  movements: StockMovement[];
  enquiries: Enquiry[];
  leads: Lead[];
  staff: StaffUser[];
  customers: Customer[];
  shares: Share[];
  guides: Guide[];
  activity: Activity[];
  settings: Settings;
}
