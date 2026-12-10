// Domain types. These map 1:1 to the future Supabase tables
// (categories, brands, products, stock_movements, enquiries, activity_log).

export type ProductStatus = 'active' | 'draft' | 'archived';
export type ShapeKind = 'cylinder' | 'motor' | 'board' | 'box' | 'coil' | 'rod' | 'gasket' | 'tank' | 'tool';

export interface Category {
  id: string;
  name: string;
  prefix: string; // used for auto Part ID, e.g. AC
  color: string;
  description: string;
  subcategories: Subcategory[];
  active: boolean;
  createdAt: string;
}

export interface Subcategory {
  name: string;
  code: string; // e.g. CAP
  shape: ShapeKind;
}

export interface Brand {
  id: string;
  name: string;
  createdAt: string;
}

export interface ProductImage {
  id: string;
  label: string; // Front / Side / Back / Dimensions / Other
  src: string; // data URL (dummy) -> Supabase Storage public URL later
}

export interface Product {
  id: string;
  sku: string; // Part ID
  name: string;
  categoryId: string;
  subcategory: string;
  brand: string;
  modelRef: string;
  description: string;
  // specifications
  capacity: string;
  dimensions: string;
  weight: string;
  colour: string;
  suitableFor: string;
  packUnit: string;
  hsn: string;
  // inventory
  stockQty: number;
  reorderLevel: number;
  unit: string;
  location: string; // rack / bin
  // pricing
  costPrice: number | null;
  sellingPrice: number | null;
  priceOnRequest: boolean;
  // media + meta
  images: ProductImage[];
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
  qty: number; // signed effect on stock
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
  number: string; // ENQ-0001
  customerName: string;
  phone: string;
  city: string;
  customerType: CustomerType;
  note: string;
  items: EnquiryItem[];
  status: EnquiryStatus;
  createdAt: string;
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
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  gstin: string;
  showPricesInCatalogue: boolean;
  showStockInCatalogue: boolean;
}

export interface DB {
  version: number;
  categories: Category[];
  brands: Brand[];
  products: Product[];
  movements: StockMovement[];
  enquiries: Enquiry[];
  activity: Activity[];
  settings: Settings;
}
