import type { Brand, Category, DB, Enquiry, Product, StockMovement, Activity, FieldDef, Subcategory, StaffUser, Customer, Share, Guide, Lead } from './types';

const now = Date.now();
const daysAgo = (d: number, h = 0) => new Date(now - d * 86400000 - h * 3600000).toISOString();

type RawCat = Omit<Category, 'fields' | 'subcategories'> & { subcategories: Omit<Subcategory, 'fields'>[] };
const rawCategories: RawCat[] = [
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


// ---- specification fields (admin can change these in Categories) ----
const f = (key: string, label: string, opts: Partial<FieldDef> = {}): FieldDef => ({ key, label, type: 'text', showOnCard: false, ...opts });
const base = (rating = 'Capacity / rating'): FieldDef[] => [
  f('rating', rating, { showOnCard: true }),
  f('size', 'Dimensions / size', { showOnCard: true }),
  f('weight', 'Weight / net content'),
  f('colour', 'Colour'),
  f('suitable', 'Suitable for / compatibility', { type: 'textarea' }),
  f('pack', 'Pack / unit'),
];
const subFields: Record<string, FieldDef[]> = {
  Capacitors: [f('terminals', 'Terminals'), f('tolerance', 'Tolerance', { type: 'select', options: ['±3%', '±5%', '±10%'] }), f('mounting', 'Mounting')],
  Motors: [f('rpm', 'Speed', { type: 'number', unit: 'RPM' }), f('shaft', 'Shaft diameter'), f('rotation', 'Rotation', { type: 'select', options: ['CW', 'CCW', 'Either'] })],
  'Drain pumps': [f('rpm', 'Speed', { type: 'number', unit: 'RPM' }), f('shaft', 'Shaft'), f('rotation', 'Rotation', { type: 'select', options: ['CW', 'CCW', 'Either'] })],
  'PCB & Sensors': [f('connectors', 'Connectors'), f('firmware', 'Firmware / version')],
  Compressors: [f('refrigerant', 'Refrigerant', { type: 'select', options: ['R134a', 'R600a', 'R32', 'R410A', 'R22'] }), f('application', 'Application', { type: 'select', options: ['LBP', 'MBP', 'HBP'] }), f('voltage', 'Voltage')],
  R32: [f('purity', 'Purity'), f('valve', 'Valve type')],
  R410A: [f('purity', 'Purity'), f('valve', 'Valve type')],
  R134a: [f('purity', 'Purity'), f('valve', 'Valve type')],
};
export const seedCategories: Category[] = rawCategories.map((c) => ({
  ...c,
  fields: base(c.id === 'cat-gas' ? 'Net content' : c.id === 'cat-cu' ? 'Size (OD)' : 'Capacity / rating'),
  subcategories: c.subcategories.map((s) => ({ ...s, fields: subFields[s.name] ?? [] })),
}));

const brandNames = ['Universal', 'Generic', 'Samsung', 'LG', 'IFB', 'Cu-met', 'Whirlpool', 'Voltas'];
export const seedBrands: Brand[] = brandNames.map((name, i) => ({ id: `br-${i + 1}`, name, createdAt: daysAgo(120) }));

type Legacy = { capacity?: string; dimensions?: string; weight?: string; colour?: string; suitableFor?: string; packUnit?: string; extra?: Record<string, string> };
type P = Partial<Product> & Legacy & Pick<Product, 'sku' | 'name' | 'categoryId' | 'subcategory' | 'brand'>;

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

const extras: Record<string, Record<string, string>> = {
  'AC-CAP-045': { terminals: '3 terminals (C / FAN / HERM)', tolerance: '±5%', mounting: 'Strap / bracket' },
  'MW-CAP-105': { terminals: '2 terminals + ground', tolerance: '±3%', mounting: 'Bracket' },
  'AC-MOT-030': { rpm: '850', shaft: '8 mm', rotation: 'CCW' },
  'WM-PMP-030': { rpm: '3000', shaft: '—', rotation: 'Either' },
  'AC-PCB-001': { connectors: 'CN1 / CN3 / sensor 2-pin', firmware: 'Universal inverter v2' },
  'RF-COM-134': { refrigerant: 'R134a', application: 'LBP', voltage: '220–240 V' },
  'GAS-R32-045': { purity: '99.9%', valve: 'Dual valve (liquid/vapour)' },
  'GAS-R410-045': { purity: '99.9%', valve: 'Dual valve (liquid/vapour)' },
  'GAS-134-CAN': { purity: '99.9%', valve: 'Self-sealing 1/2" ACME' },
};

const longDesc = (p: P) =>
  `${p.description ?? ''}\n\nWhy buy from Pushpak:\n• Checked and tested before dispatch\n• Same-day pickup from our Purasawalkam counter\n• Bulk pricing for technicians, resellers & wholesale buyers\n\nInstallation tip: always match the old part's model / reference before ordering. Send us a photo of the old part on WhatsApp if unsure.`;

export const seedProducts: Product[] = raw.map((p, i) => {
  const { capacity, dimensions, weight, colour, suitableFor, packUnit, extra, ...rest } = p;
  const specs: Record<string, string> = {
    rating: capacity ?? '', size: dimensions ?? '', weight: weight ?? '', colour: colour ?? '',
    suitable: suitableFor ?? '', pack: packUnit ?? '1 unit / pack', ...(extra ?? {}), ...(extras[p.sku] ?? {}),
  };
  return {
    id: `prd-${String(i + 1).padStart(3, '0')}`,
    modelRef: '', hsn: '', stockQty: 0, reorderLevel: 5, unit: 'pcs', location: '',
    costPrice: null, sellingPrice: null, priceOnRequest: false, images: [], tags: [], status: 'active',
    createdAt: daysAgo(90 - i * 2), updatedAt: daysAgo(Math.max(0, 30 - i), i),
    ...rest,
    description: longDesc(p),
    specs,
    customSpecs: i === 0 ? [{ label: 'Warranty', value: '6 months replacement' }] : [],
  } as Product;
});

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

const dayStr = (offset: number) => new Date(now + offset * 86400000).toISOString().slice(0, 10);
const lead = (n: number, x: Partial<Lead> & Pick<Lead, 'name' | 'phone' | 'requirement' | 'status' | 'source'>, age: number): Lead => ({
  id: `ld-${n}`, number: `LD-${String(n).padStart(4, '0')}`, city: 'Chennai', customerType: 'Technician', quotationSent: false, quoteAmount: null, quoteSentAt: null,
  nextFollowUp: null, assignedTo: 'Store Manager', lostReason: '', notes: [], createdAt: daysAgo(age, 2), updatedAt: daysAgo(Math.max(0, age - 1)), closedAt: null, createdBy: 'Store Manager', ...x,
});
export const seedLeads: Lead[] = [
  lead(1, { name: 'Murugan AC Services', phone: '9884011223', source: 'WhatsApp', requirement: 'Daikin 1.5 ton outdoor fan motor × 2 and 45 µF capacitor × 10', status: 'new', nextFollowUp: dayStr(0) }, 0),
  lead(2, { name: 'Kavitha S', phone: '9003456712', customerType: 'Consumer', source: 'Phone call', requirement: 'Samsung double-door fridge not cooling — needs thermostat / gas refill', status: 'follow_up', nextFollowUp: dayStr(-2),
    notes: [{ id: 'ln-1', at: daysAgo(3), by: 'Ravi (Counter)', text: 'Asked for model number photo on WhatsApp.' }] }, 4),
  lead(3, { name: 'Sri Lakshmi Traders', phone: '9445098765', city: 'Ambattur', customerType: 'Reseller / Shop owner', source: 'WhatsApp', requirement: 'Monthly order: copper elbows ×200, insulation ×50, brazing rods ×10', status: 'follow_up',
    quotationSent: true, quoteAmount: 18450, quoteSentAt: daysAgo(2), nextFollowUp: dayStr(1), notes: [{ id: 'ln-2', at: daysAgo(2), by: 'Store Manager', text: 'Quotation sent on WhatsApp. Waiting for confirmation.' }] }, 6),
  lead(4, { name: 'Rahim Electricals', phone: '9840556677', city: 'Perambur', source: 'Walk-in', requirement: 'LG washing machine drain pump × 3', status: 'new' }, 9),
  lead(5, { name: 'Cool Point Services', phone: '9789012345', city: 'Porur', customerType: 'Wholesale buyer', source: 'Reference', requirement: 'R32 gas cylinders × 5', status: 'won',
    quotationSent: true, quoteAmount: 27500, quoteSentAt: daysAgo(8), closedAt: daysAgo(5) }, 11),
  lead(6, { name: 'Anand K', phone: '9962112233', customerType: 'Consumer', source: 'WhatsApp', requirement: 'Microwave magnetron (IFB 25 L)', status: 'lost', lostReason: 'Bought elsewhere — price', closedAt: daysAgo(3),
    quotationSent: true, quoteAmount: 2350, quoteSentAt: daysAgo(6) }, 8),
];

export const seedActivity: Activity[] = [
  { id: 'ac-1', at: daysAgo(0, 3), user: 'Catalogue', action: 'Enquiry received', detail: 'ENQ-0001 from Suresh Kumar (2 items)' },
  { id: 'ac-2', at: daysAgo(0, 6), user: 'Admin', action: 'Stock updated', detail: 'AC-PCB-001 adjusted to 4 pcs' },
  { id: 'ac-3', at: daysAgo(1, 2), user: 'Admin', action: 'Product edited', detail: 'WM-SUS-235 · specifications updated' },
  { id: 'ac-4', at: daysAgo(1, 5), user: 'Catalogue', action: 'Enquiry received', detail: 'ENQ-0002 from Sri Balaji Electricals (3 items)' },
  { id: 'ac-5', at: daysAgo(2, 4), user: 'Admin', action: 'Product created', detail: 'TL-ROD-001 · Brazing Rod Pack' },
];

export const seedStaff: StaffUser[] = [
  { id: 'st-1', name: 'Owner (Super Admin)', email: 'owner@pushpak.demo', phone: '98400 00000', role: 'super_admin', pin: '1111', active: true, lastLoginAt: null, createdAt: daysAgo(200) },
  { id: 'st-2', name: 'Store Manager', email: 'manager@pushpak.demo', phone: '98400 00001', role: 'admin', pin: '2222', active: true, lastLoginAt: daysAgo(1), createdAt: daysAgo(150) },
  { id: 'st-3', name: 'Ravi (Counter)', email: 'ravi@pushpak.demo', phone: '98400 00002', role: 'sub_admin', pin: '3333', active: true, lastLoginAt: daysAgo(0, 4), createdAt: daysAgo(90) },
];

export const seedCustomers: Customer[] = [
  { id: 'cu-1', name: 'Suresh Kumar', phone: '9840012345', city: 'Chennai', type: 'Technician', accessCode: '482193', active: true, expiresAt: null, allowedCategoryIds: [], canSeePrices: true, canShare: false, lastSeenAt: daysAgo(0, 3), views: 42, createdAt: daysAgo(40) },
  { id: 'cu-2', name: 'Sri Balaji Electricals', phone: '9444055667', city: 'Tambaram', type: 'Reseller / Shop owner', accessCode: '715320', active: true, expiresAt: null, allowedCategoryIds: [], canSeePrices: true, canShare: true, lastSeenAt: daysAgo(1, 5), views: 118, createdAt: daysAgo(80) },
  { id: 'cu-3', name: 'Priya R', phone: '9003077889', city: 'Anna Nagar', type: 'Consumer', accessCode: '206648', active: true, expiresAt: daysAgo(-30), allowedCategoryIds: ['cat-wm', 'cat-rf'], canSeePrices: false, canShare: false, lastSeenAt: daysAgo(2, 2), views: 9, createdAt: daysAgo(5) },
  { id: 'cu-4', name: 'Cool Air Services', phone: '9841022334', city: 'Porur', type: 'Wholesale buyer', accessCode: '903114', active: false, expiresAt: null, allowedCategoryIds: [], canSeePrices: true, canShare: false, lastSeenAt: daysAgo(20), views: 64, createdAt: daysAgo(100) },
];

export const seedShares: Share[] = [
  { id: 'sh-1', token: 'k7p2x9', recipientId: 'cu-1', scope: 'product', refIds: ['prd-001'], note: 'Capacitor you asked about', expiresAt: daysAgo(-7), revoked: false, views: 3, lastOpenedAt: daysAgo(0, 2), createdBy: 'Store Manager', createdAt: daysAgo(1) },
  { id: 'sh-2', token: 'm4q8w1', recipientId: 'cu-2', scope: 'category', refIds: ['cat-cu'], note: 'Full copper range for your monthly order', expiresAt: null, revoked: false, views: 7, lastOpenedAt: daysAgo(1), createdBy: 'Owner (Super Admin)', createdAt: daysAgo(3) },
  { id: 'sh-3', token: 'z3n6v5', recipientId: 'cu-3', scope: 'selection', refIds: ['prd-009', 'prd-010'], note: 'Both suspension rod options', expiresAt: daysAgo(-3), revoked: false, views: 1, lastOpenedAt: daysAgo(2), createdBy: 'Ravi (Counter)', createdAt: daysAgo(2) },
];

export const seedGuides: Guide[] = [
  {
    id: 'gd-1', title: 'How to choose the right AC capacitor', categoryId: 'cat-ac', status: 'published', updatedAt: daysAgo(4),
    summary: 'Match µF, voltage and terminals in 3 quick checks — avoid a burnt compressor.',
    productIds: ['prd-001', 'prd-002'],
    sections: [
      { id: 's1', heading: '1. Read the old capacitor label', body: 'Note the two values printed like "45 + 5 µF". The bigger number is for the compressor (HERM), the smaller for the fan.' },
      { id: 's2', heading: '2. Voltage must be equal or higher', body: 'Use 440/450 VAC rated capacitors for Indian supply. Never fit a lower voltage rating.' },
      { id: 's3', heading: '3. Check terminals & size', body: 'Dual capacitors have 3 terminals: C (common), FAN and HERM. Make sure the body fits the bracket in your outdoor unit.' },
      { id: 's4', heading: 'When to call us', body: 'If the label is burnt or unreadable, send a photo of the outdoor unit nameplate on WhatsApp — we will tell you the correct part.' },
    ],
  },
  {
    id: 'gd-2', title: 'Washing machine shaking? Suspension rod buying guide', categoryId: 'cat-wm', status: 'published', updatedAt: daysAgo(8),
    summary: 'Pick the correct rod length and load class for top-load washers.',
    productIds: ['prd-009', 'prd-010'],
    sections: [
      { id: 's1', heading: 'Measure the rod length', body: 'Measure the old rod from hook to bottom cup. Common lengths are 215 mm (6.5–7 kg) and 235 mm (8–9 kg).' },
      { id: 's2', heading: 'Always replace all four', body: 'Replacing only one rod leaves the drum unbalanced. Our sets come with 4 rods.' },
    ],
  },
  {
    id: 'gd-3', title: 'Refrigerant gas: R32 vs R410A vs R134a', categoryId: 'cat-gas', status: 'draft', updatedAt: daysAgo(1),
    summary: 'Which gas goes in which appliance, and what never to mix.',
    productIds: ['prd-020', 'prd-021', 'prd-022'],
    sections: [{ id: 's1', heading: 'Never mix refrigerants', body: 'Always recover and vacuum the system before charging a different gas.' }],
  },
];

export function buildSeed(): DB {
  return {
    version: 2,
    categories: structuredClone(seedCategories),
    brands: structuredClone(seedBrands),
    products: structuredClone(seedProducts),
    movements: structuredClone(seedMovements),
    enquiries: structuredClone(seedEnquiries),
    leads: structuredClone(seedLeads),
    staff: structuredClone(seedStaff),
    customers: structuredClone(seedCustomers),
    shares: structuredClone(seedShares),
    guides: structuredClone(seedGuides),
    activity: structuredClone(seedActivity),
    settings: {
      companyName: 'Pushpak Refrigeration Centre',
      tagline: 'The right part. Every time.',
      about: 'Appliance & HVAC spare parts since 2001 — serving consumers, technicians, resellers and wholesale buyers across Chennai.',
      address: 'Purasawalkam, Chennai, Tamil Nadu 600007',
      mapQuery: 'Purasawalkam, Chennai',
      hours: 'Mon–Sat 9:30 AM – 8:30 PM · Sunday closed',
      phone: '+91 98400 00000',
      whatsapp: '919840101130',
      email: 'sales@pushpak.example',
      gstin: '33ABCDE1234F1Z5',
      facebook: 'https://facebook.com/',
      instagram: 'https://instagram.com/',
      youtube: 'https://youtube.com/',
      showPricesInCatalogue: true,
      showStockInCatalogue: true,
      requireCatalogueLogin: true,
      protectContent: true,
    },
  };
}
