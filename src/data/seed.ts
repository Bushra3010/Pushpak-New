import type { Brand, Category, DB, Enquiry, Product, StockMovement, Activity } from './types';

const now = Date.now();
const daysAgo = (d: number, h = 0) => new Date(now - d * 86400000 - h * 3600000).toISOString();

export const seedCategories: Category[] = [
  {
    id: 'cat-ac', name: 'Air Conditioner', prefix: 'AC', color: '#2563eb', active: true, createdAt: daysAgo(120),
    description: 'Split & window AC spares',
    subcategories: [
      { name: 'Capacitors', code: 'CAP', shape: 'cylinder' },
      { name: 'Motors', code: 'MOT', shape: 'motor' },
      { name: 'PCB & Sensors', code: 'PCB', shape: 'board' },
      { name: 'Installation accessories', code: 'STD', shape: 'box' },
    ],
  },
  {
    id: 'cat-rf', name: 'Refrigerator', prefix: 'RF', color: '#0891b2', active: true, createdAt: daysAgo(120),
    description: 'Single & double door refrigerator spares',
    subcategories: [
      { name: 'Compressors', code: 'COM', shape: 'tank' },
      { name: 'Thermostats', code: 'TH', shape: 'box' },
      { name: 'Defrost & Sensors', code: 'DEF', shape: 'rod' },
      { name: 'Door gaskets', code: 'GSK', shape: 'gasket' },
    ],
  },
  {
    id: 'cat-wm', name: 'Washing Machine', prefix: 'WM', color: '#7c3aed', active: true, createdAt: daysAgo(118),
    description: 'Top-load & front-load washer spares',
    subcategories: [
      { name: 'Suspension rods', code: 'SUS', shape: 'rod' },
      { name: 'Inlet valves', code: 'INV', shape: 'box' },
      { name: 'Drain pumps', code: 'PMP', shape: 'motor' },
      { name: 'Door locks', code: 'DLK', shape: 'box' },
    ],
  },
  {
    id: 'cat-mw', name: 'Microwave', prefix: 'MW', color: '#db2777', active: true, createdAt: daysAgo(110),
    description: 'Microwave oven spares',
    subcategories: [
      { name: 'Magnetrons', code: 'MAG', shape: 'box' },
      { name: 'Capacitors', code: 'CAP', shape: 'cylinder' },
      { name: 'Diodes', code: 'DIO', shape: 'rod' },
    ],
  },
  {
    id: 'cat-cu', name: 'Copper & Insulation', prefix: 'CU', color: '#c2410c', active: true, createdAt: daysAgo(100),
    description: 'Copper pipes, fittings & insulation',
    subcategories: [
      { name: 'Copper coils', code: 'COIL', shape: 'coil' },
      { name: 'Copper fittings', code: 'ELB', shape: 'rod' },
      { name: 'Insulation sleeves', code: 'INS', shape: 'rod' },
    ],
  },
  {
    id: 'cat-gas', name: 'Refrigerants', prefix: 'GAS', color: '#16a34a', active: true, createdAt: daysAgo(100),
    description: 'Refrigerant gas cylinders & cans',
    subcategories: [
      { name: 'R32', code: 'R32', shape: 'tank' },
      { name: 'R410A', code: 'R410', shape: 'tank' },
      { name: 'R134a', code: '134', shape: 'cylinder' },
    ],
  },
  {
    id: 'cat-tl', name: 'Tools & Consumables', prefix: 'TL', color: '#475569', active: true, createdAt: daysAgo(90),
    description: 'Service tools, meters & brazing consumables',
    subcategories: [
      { name: 'Test instruments', code: 'TEST', shape: 'tool' },
      { name: 'Brazing rods', code: 'ROD', shape: 'rod' },
    ],
  },
];

const brandNames = ['Universal', 'Generic', 'Samsung', 'LG', 'IFB', 'Cu-met', 'Whirlpool', 'Voltas'];
export const seedBrands: Brand[] = brandNames.map((name, i) => ({ id: `br-${i + 1}`, name, createdAt: daysAgo(120) }));

type P = Partial<Product> & Pick<Product, 'sku' | 'name' | 'categoryId' | 'subcategory' | 'brand'>;

const raw: P[] = [
  { sku: 'AC-CAP-045', name: 'Dual Run Capacitor', categoryId: 'cat-ac', subcategory: 'Capacitors', brand: 'Universal', modelRef: '450 VAC', capacity: '45 + 5 µF', dimensions: '65 × 120 mm', weight: '0.28 kg', colour: 'Silver', suitableFor: 'AC capacitor 45/5', description: 'Round aluminium body; dual motor-run capacitor for split AC outdoor units.', stockQty: 64, reorderLevel: 20, location: 'A1-R2-B03', costPrice: 310, sellingPrice: 420, hsn: '8532' },
  { sku: 'AC-MOT-030', name: 'Outdoor Fan Motor', categoryId: 'cat-ac', subcategory: 'Motors', brand: 'Universal', modelRef: '220–240 V', capacity: '30 W', dimensions: '110 × 125 mm', weight: '1.6 kg', colour: 'Black', suitableFor: '1–1.5 TR split AC outdoor', description: 'Single-phase PSC outdoor fan motor with 8 mm shaft.', stockQty: 12, reorderLevel: 10, location: 'A1-R4-B01', costPrice: 1450, sellingPrice: 1890, hsn: '8501' },
  { sku: 'AC-PCB-001', name: 'Inverter Control PCB', categoryId: 'cat-ac', subcategory: 'PCB & Sensors', brand: 'Generic', modelRef: 'PCB-150', capacity: '1.5 TR class', dimensions: '210 × 155 mm', weight: '0.35 kg', colour: 'Green', suitableFor: 'Inverter split AC 1.5 TR', description: 'Universal inverter outdoor control board with sensor harness.', stockQty: 4, reorderLevel: 5, location: 'A2-R1-B07', costPrice: 2650, sellingPrice: 3400, hsn: '8537' },
  { sku: 'AC-STD-001', name: 'Outdoor Unit Wall Bracket', categoryId: 'cat-ac', subcategory: 'Installation accessories', brand: 'Generic', modelRef: 'BR-450', capacity: 'Up to 80 kg', dimensions: '450 × 450 mm', weight: '3.2 kg', colour: 'White powder coat', suitableFor: 'All split AC outdoor units', description: 'Heavy-duty MS bracket pair with anchor fasteners.', stockQty: 38, reorderLevel: 15, location: 'B1-FLOOR', costPrice: 520, sellingPrice: 750, hsn: '7326' },
  { sku: 'RF-COM-134', name: 'Hermetic Compressor', categoryId: 'cat-rf', subcategory: 'Compressors', brand: 'Generic', modelRef: 'R134a', capacity: '1/6 HP', dimensions: '180 × 170 × 220 mm', weight: '7.8 kg', colour: 'Black', suitableFor: 'Single door refrigerators 165–215 L', description: 'Reciprocating hermetic compressor, R134a, LBP application.', stockQty: 7, reorderLevel: 6, location: 'B2-R1-B02', costPrice: 3900, sellingPrice: 4850, hsn: '8414' },
  { sku: 'RF-TH-001', name: 'Refrigerator Thermostat', categoryId: 'cat-rf', subcategory: 'Thermostats', brand: 'Universal', modelRef: 'TH-01', capacity: 'Single door', dimensions: '55 × 35 × 35 mm', weight: '0.09 kg', colour: 'Black', suitableFor: 'Direct cool refrigerators', description: 'Capillary type mechanical thermostat with knob shaft.', stockQty: 120, reorderLevel: 30, location: 'A3-R2-B11', costPrice: 140, sellingPrice: 220, hsn: '9032' },
  { sku: 'RF-DEF-001', name: 'Defrost Sensor', categoryId: 'cat-rf', subcategory: 'Defrost & Sensors', brand: 'Generic', modelRef: 'NTC-10', capacity: '10 kΩ', dimensions: '30 × 8 mm', weight: '0.02 kg', colour: 'Black', suitableFor: 'Frost-free refrigerators', description: 'NTC thermistor defrost sensor with 2-pin connector.', stockQty: 0, reorderLevel: 25, location: 'A3-R2-B12', costPrice: 55, sellingPrice: 95, hsn: '8533' },
  { sku: 'RF-GSK-001', name: 'Magnetic Door Gasket', categoryId: 'cat-rf', subcategory: 'Door gaskets', brand: 'Generic', modelRef: 'GSK-250', capacity: '250 L class', dimensions: '650 × 450 mm', weight: '0.4 kg', colour: 'Grey', suitableFor: 'Double door 250 L freezer door', description: 'PVC magnetic gasket, push-in profile.', stockQty: 22, reorderLevel: 10, location: 'C1-R1-B01', costPrice: 380, sellingPrice: 550, hsn: '3926' },
  { sku: 'WM-SUS-235', name: 'Top-load Suspension Rod Set', categoryId: 'cat-wm', subcategory: 'Suspension rods', brand: 'Samsung', modelRef: 'SUS-235', capacity: '9 kg class', dimensions: 'Rod length 235 mm', weight: '0.6 kg', colour: 'White / Black', suitableFor: 'Samsung top-load 8–9 kg', description: 'Set of 4 damper suspension rods with springs.', stockQty: 18, reorderLevel: 8, location: 'A4-R1-B04', costPrice: 620, sellingPrice: 890, hsn: '8450' },
  { sku: 'WM-SUS-215', name: 'Top-load Suspension Rod Set', categoryId: 'cat-wm', subcategory: 'Suspension rods', brand: 'LG', modelRef: 'SUS-215', capacity: '6.5–7 kg class', dimensions: 'Rod length 215 mm', weight: '0.55 kg', colour: 'White / Black', suitableFor: 'LG top-load 6.5–7 kg', description: 'Set of 4 damper suspension rods with springs.', stockQty: 3, reorderLevel: 8, location: 'A4-R1-B05', costPrice: 580, sellingPrice: 840, hsn: '8450' },
  { sku: 'WM-INV-002', name: 'Two-way Water Inlet Valve', categoryId: 'cat-wm', subcategory: 'Inlet valves', brand: 'LG', modelRef: 'IV-2W', capacity: '2-way', dimensions: '90 × 70 × 60 mm', weight: '0.18 kg', colour: 'White', suitableFor: 'LG fully automatic', description: '220 V solenoid dual-outlet inlet valve.', stockQty: 31, reorderLevel: 10, location: 'A4-R2-B01', costPrice: 340, sellingPrice: 480, hsn: '8481' },
  { sku: 'WM-PMP-030', name: 'Drain Pump Assembly', categoryId: 'cat-wm', subcategory: 'Drain pumps', brand: 'Universal', modelRef: 'DP-30', capacity: '30 W', dimensions: '110 × 90 × 80 mm', weight: '0.5 kg', colour: 'Grey', suitableFor: 'Front-load washers', description: 'Synchronous drain pump with filter housing.', stockQty: 9, reorderLevel: 6, location: 'A4-R2-B03', costPrice: 690, sellingPrice: 950, hsn: '8413' },
  { sku: 'WM-DLK-001', name: 'Front-load Door Lock', categoryId: 'cat-wm', subcategory: 'Door locks', brand: 'IFB', modelRef: 'DL-3', capacity: '3-pin', dimensions: '95 × 50 × 30 mm', weight: '0.08 kg', colour: 'White', suitableFor: 'IFB front-load series', description: 'Delayed door interlock switch, 3-pin.', stockQty: 14, reorderLevel: 6, location: 'A4-R3-B02', costPrice: 420, sellingPrice: 620, hsn: '8536' },
  { sku: 'MW-MAG-001', name: 'Microwave Magnetron', categoryId: 'cat-mw', subcategory: 'Magnetrons', brand: 'Generic', modelRef: 'MAG-900', capacity: '900 W class', dimensions: '100 × 100 × 120 mm', weight: '0.9 kg', colour: 'Silver', suitableFor: 'Solo & grill microwaves', description: '2M214 equivalent magnetron, 4-fin mounting.', stockQty: 6, reorderLevel: 4, location: 'A5-R1-B01', costPrice: 1250, sellingPrice: 1650, hsn: '8540' },
  { sku: 'MW-CAP-105', name: 'High Voltage Capacitor', categoryId: 'cat-mw', subcategory: 'Capacitors', brand: 'Universal', modelRef: '2100 VAC', capacity: '1.05 µF', dimensions: '85 × 50 × 35 mm', weight: '0.15 kg', colour: 'Silver', suitableFor: 'Microwave HV circuit', description: 'Oval HV capacitor with internal bleeder resistor.', stockQty: 26, reorderLevel: 10, location: 'A5-R1-B03', costPrice: 260, sellingPrice: 380, hsn: '8532' },
  { sku: 'MW-DIO-001', name: 'High Voltage Diode', categoryId: 'cat-mw', subcategory: 'Diodes', brand: 'Universal', modelRef: 'HV-12', capacity: '12 kV', dimensions: '80 × 8 mm', weight: '0.01 kg', colour: 'Black', suitableFor: 'Microwave HV circuit', description: 'HV rectifier diode with ring terminal.', stockQty: 48, reorderLevel: 15, location: 'A5-R1-B04', costPrice: 60, sellingPrice: 110, hsn: '8541' },
  { sku: 'CU-COIL-014', name: 'Soft Copper Coil', categoryId: 'cat-cu', subcategory: 'Copper coils', brand: 'Cu-met', modelRef: 'CU-014', capacity: '1/4 inch OD', dimensions: '6.35 mm OD · 15 m', weight: '1.9 kg', colour: 'Copper', suitableFor: 'AC liquid line', description: 'Annealed ACR copper pancake coil, 15 m.', stockQty: 40, reorderLevel: 15, unit: 'coil', location: 'D1-RACK', costPrice: 1550, sellingPrice: 1950, hsn: '7411' },
  { sku: 'CU-ELB-058', name: 'Copper 90° Elbow', categoryId: 'cat-cu', subcategory: 'Copper fittings', brand: 'Generic', modelRef: 'EL-058', capacity: '5/8 inch', dimensions: '15.88 mm socket', weight: '0.03 kg', colour: 'Copper', suitableFor: 'AC suction line', description: 'Short-radius 90° copper elbow.', stockQty: 210, reorderLevel: 50, location: 'D1-R2-B05', costPrice: 28, sellingPrice: 45, hsn: '7412' },
  { sku: 'CU-INS-013', name: 'Insulation Sleeve', categoryId: 'cat-cu', subcategory: 'Insulation sleeves', brand: 'Generic', modelRef: 'INS-13', capacity: '13 mm wall', dimensions: '1.7 m length', weight: '0.12 kg', colour: 'Black', suitableFor: '1/4"–5/8" copper', description: 'Closed-cell nitrile rubber tube insulation.', stockQty: 95, reorderLevel: 40, unit: 'length', location: 'D2-FLOOR', costPrice: 70, sellingPrice: 110, hsn: '4009' },
  { sku: 'GAS-R32-045', name: 'R32 Refrigerant Cylinder', categoryId: 'cat-gas', subcategory: 'R32', brand: 'Generic', modelRef: 'R32', capacity: '45 kg net', dimensions: 'Cylinder', weight: '45 kg', colour: 'Blue / Red band', suitableFor: 'R32 inverter ACs', description: 'Refillable cylinder. Price on request — subject to market rates.', stockQty: 5, reorderLevel: 3, unit: 'cyl', location: 'GAS-CAGE', costPrice: null, sellingPrice: null, priceOnRequest: true, hsn: '2903' },
  { sku: 'GAS-R410-045', name: 'R410A Refrigerant Cylinder', categoryId: 'cat-gas', subcategory: 'R410A', brand: 'Generic', modelRef: 'R410A', capacity: '45 kg net', dimensions: 'Cylinder', weight: '45 kg', colour: 'Pink', suitableFor: 'R410A ACs', description: 'Refillable cylinder. Price on request — subject to market rates.', stockQty: 2, reorderLevel: 3, unit: 'cyl', location: 'GAS-CAGE', costPrice: null, sellingPrice: null, priceOnRequest: true, hsn: '3824' },
  { sku: 'GAS-134-CAN', name: 'R134a Refrigerant Can', categoryId: 'cat-gas', subcategory: 'R134a', brand: 'Generic', modelRef: 'R134a', capacity: '450 g', dimensions: '65 × 170 mm', weight: '0.5 kg', colour: 'Light blue', suitableFor: 'Refrigerators', description: 'Disposable can with self-sealing valve.', stockQty: 60, reorderLevel: 24, unit: 'can', location: 'GAS-CAGE', costPrice: 320, sellingPrice: 450, hsn: '2903' },
  { sku: 'TL-TEST-001', name: 'Digital Clamp Meter', categoryId: 'cat-tl', subcategory: 'Test instruments', brand: 'Generic', modelRef: 'CM-600', capacity: '600 A class', dimensions: '200 × 70 × 35 mm', weight: '0.3 kg', colour: 'Yellow / Black', suitableFor: 'HVAC service technicians', description: 'AC/DC clamp meter with capacitance & temperature.', stockQty: 8, reorderLevel: 4, location: 'E1-SHOWCASE', costPrice: 1150, sellingPrice: 1600, hsn: '9030' },
  { sku: 'TL-ROD-001', name: 'Brazing Rod Pack', categoryId: 'cat-tl', subcategory: 'Brazing rods', brand: 'Generic', modelRef: 'BR-2', capacity: '1 kg pack', dimensions: '2 mm × 500 mm', weight: '1 kg', colour: 'Copper', suitableFor: 'Copper–copper brazing', description: '2% silver phos-copper brazing alloy.', stockQty: 0, reorderLevel: 10, unit: 'pack', location: 'E1-R1-B02', costPrice: 980, sellingPrice: 1300, hsn: '8311' },
];

export const seedProducts: Product[] = raw.map((p, i) => ({
  id: `prd-${String(i + 1).padStart(3, '0')}`,
  description: '',
  modelRef: '',
  capacity: '',
  dimensions: '',
  weight: '',
  colour: '',
  suitableFor: '',
  packUnit: '1 unit / pack',
  hsn: '',
  stockQty: 0,
  reorderLevel: 5,
  unit: 'pcs',
  location: '',
  costPrice: null,
  sellingPrice: null,
  priceOnRequest: false,
  images: [],
  tags: [],
  status: 'active',
  createdAt: daysAgo(90 - i * 2),
  updatedAt: daysAgo(Math.max(0, 30 - i), i),
  ...p,
}));

export const seedMovements: StockMovement[] = seedProducts.flatMap((p, i) => {
  const opening = p.stockQty + (i % 3 === 0 ? 6 : 0) - (i % 4 === 0 ? 4 : 0);
  const list: StockMovement[] = [
    { id: `mv-${p.id}-o`, productId: p.id, sku: p.sku, productName: p.name, type: 'IN', qty: opening, balance: opening, reason: 'Opening stock', reference: 'OPN-2026', at: daysAgo(60 - (i % 10)), by: 'Admin' },
  ];
  let bal = opening;
  if (i % 3 === 0) { bal -= 6; list.push({ id: `mv-${p.id}-s`, productId: p.id, sku: p.sku, productName: p.name, type: 'OUT', qty: -6, balance: bal, reason: 'Counter sale', reference: `INV-${4100 + i}`, at: daysAgo(6 - (i % 5), i), by: 'Ravi (Counter)' }); }
  if (i % 4 === 0) { bal += 4; list.push({ id: `mv-${p.id}-p`, productId: p.id, sku: p.sku, productName: p.name, type: 'IN', qty: 4, balance: bal, reason: 'Purchase receipt', reference: `GRN-${880 + i}`, at: daysAgo(3 - (i % 3), i), by: 'Admin' }); }
  return list;
});

export const seedEnquiries: Enquiry[] = [
  { id: 'enq-1', number: 'ENQ-0001', customerName: 'Suresh Kumar', phone: '98400 12345', city: 'Chennai', customerType: 'Technician', note: 'Need urgently for site job tomorrow.', status: 'new', createdAt: daysAgo(0, 3),
    items: [{ productId: 'prd-001', sku: 'AC-CAP-045', name: 'Dual Run Capacitor', qty: 5 }, { productId: 'prd-002', sku: 'AC-MOT-030', name: 'Outdoor Fan Motor', qty: 1 }] },
  { id: 'enq-2', number: 'ENQ-0002', customerName: 'Sri Balaji Electricals', phone: '94440 55667', city: 'Tambaram', customerType: 'Reseller / Shop owner', note: 'Monthly stock order. Share best rate.', status: 'in-progress', createdAt: daysAgo(1, 5),
    items: [{ productId: 'prd-006', sku: 'RF-TH-001', name: 'Refrigerator Thermostat', qty: 30 }, { productId: 'prd-018', sku: 'CU-ELB-058', name: 'Copper 90° Elbow', qty: 100 }, { productId: 'prd-019', sku: 'CU-INS-013', name: 'Insulation Sleeve', qty: 40 }] },
  { id: 'enq-3', number: 'ENQ-0003', customerName: 'Priya R', phone: '90030 77889', city: 'Anna Nagar', customerType: 'Consumer', note: 'LG 7 kg top load — machine shaking a lot.', status: 'quoted', createdAt: daysAgo(2, 2),
    items: [{ productId: 'prd-010', sku: 'WM-SUS-215', name: 'Top-load Suspension Rod Set', qty: 1 }] },
  { id: 'enq-4', number: 'ENQ-0004', customerName: 'Cool Air Services', phone: '98410 22334', city: 'Porur', customerType: 'Wholesale buyer', note: '', status: 'closed', createdAt: daysAgo(5, 1),
    items: [{ productId: 'prd-020', sku: 'GAS-R32-045', name: 'R32 Refrigerant Cylinder', qty: 2 }, { productId: 'prd-017', sku: 'CU-COIL-014', name: 'Soft Copper Coil', qty: 10 }] },
];

export const seedActivity: Activity[] = [
  { id: 'ac-1', at: daysAgo(0, 3), user: 'Catalogue', action: 'Enquiry received', detail: 'ENQ-0001 from Suresh Kumar (2 items)' },
  { id: 'ac-2', at: daysAgo(0, 6), user: 'Admin', action: 'Stock updated', detail: 'AC-PCB-001 adjusted to 4 pcs' },
  { id: 'ac-3', at: daysAgo(1, 2), user: 'Admin', action: 'Product edited', detail: 'WM-SUS-235 · specifications updated' },
  { id: 'ac-4', at: daysAgo(1, 5), user: 'Catalogue', action: 'Enquiry received', detail: 'ENQ-0002 from Sri Balaji Electricals (3 items)' },
  { id: 'ac-5', at: daysAgo(2, 4), user: 'Admin', action: 'Product created', detail: 'TL-ROD-001 · Brazing Rod Pack' },
];

export function buildSeed(): DB {
  return {
    version: 1,
    categories: structuredClone(seedCategories),
    brands: structuredClone(seedBrands),
    products: structuredClone(seedProducts),
    movements: structuredClone(seedMovements),
    enquiries: structuredClone(seedEnquiries),
    activity: structuredClone(seedActivity),
    settings: {
      companyName: 'Pushpak Refrigeration Centre',
      tagline: 'The right part. Every time.',
      address: 'Purasawalkam, Chennai',
      phone: '+91 98400 00000',
      whatsapp: '919840000000',
      email: 'sales@pushpak.example',
      gstin: '33ABCDE1234F1Z5',
      showPricesInCatalogue: false,
      showStockInCatalogue: true,
    },
  };
}
