/**
 * Deterministic shared dataset for Foothill Fermentation Co. (fictional).
 * Uses a fixed Mulberry32 PRNG seed so every load produces identical IDs,
 * batches, events, materials, and customer accounts across all 7 modules.
 */

export const DATASET_SEED = 20261229;
export const COMPANY_NAME = 'Foothill Fermentation Co.';

export function createRng(seed: number = DATASET_SEED): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type TankType = 'Fermenter' | 'Bright Tank';

export interface Tank {
  id: string;
  name: string;
  type: TankType;
  capacityBbl: number;
  zone: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  style: string;
  fermentDays: number;
  crashDays: number;
  baseWeeklyDemandBbl: number;
  /** Recipe requirements per barrel (bbl) */
  bom: {
    maltLbs: number;
    hopsLbs: number;
    yeastUnits: number;
    cans: number;
    lids: number;
  };
}

export type BatchStatus = 'Completed' | 'In Progress' | 'Delayed' | 'Planned';

export interface Batch {
  id: string;
  productId: string;
  productName: string;
  tankId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startDay: number; // 0..89
  endDay: number; // 1..90
  plannedVolumeBbl: number;
  actualVolumeBbl: number;
  status: BatchStatus;
  onSchedule: boolean;
}

export type EventType = 'Downtime' | 'Alarm' | 'CIP';

export interface PlantEvent {
  id: string;
  tankId: string;
  batchId: string;
  type: EventType;
  category: string;
  date: string; // YYYY-MM-DD
  day: number; // 0..89
  durationHours: number;
  note: string;
}

export interface Material {
  id: string;
  name: string;
  unit: string;
  stockOnHand: number;
  leadTimeDays: number;
  reorderPoint: number;
  costPerUnit: number;
}

export type CustomerSegment =
  | 'Brewpub'
  | 'Regional Distributor'
  | 'Bottle Shop'
  | 'Taproom Partner';

export type CustomerRegion =
  | 'North Valley'
  | 'West Coast'
  | 'Mountain'
  | 'Front Range';

export interface CustomerOrder {
  orderId: string;
  date: string;
  productName: string;
  cases: number;
  amountUsd: number;
}

export interface Customer {
  id: string;
  accountName: string;
  contactFirstName: string; // Intentionally blank on a few accounts for QA Gate demo
  contactEmail: string;
  segment: CustomerSegment;
  region: CustomerRegion;
  suppressed: boolean;
  suppressionReason?: string;
  daysSinceLastOrder: number;
  totalOrders: number;
  lastProduct: string;
  orders: CustomerOrder[];
}

export interface SharedDataset {
  seed: number;
  startDate: string;
  endDate: string;
  tanks: Tank[];
  products: Product[];
  batches: Batch[];
  events: PlantEvent[];
  materials: Material[];
  customers: Customer[];
}

export const TANKS: Tank[] = [
  { id: 'FV-01', name: 'Fermenter 01', type: 'Fermenter', capacityBbl: 120, zone: 'Cellar A' },
  { id: 'FV-02', name: 'Fermenter 02', type: 'Fermenter', capacityBbl: 120, zone: 'Cellar A' },
  { id: 'FV-03', name: 'Fermenter 03', type: 'Fermenter', capacityBbl: 120, zone: 'Cellar A' },
  { id: 'FV-04', name: 'Fermenter 04', type: 'Fermenter', capacityBbl: 120, zone: 'Cellar B' },
  { id: 'FV-05', name: 'Fermenter 05', type: 'Fermenter', capacityBbl: 120, zone: 'Cellar B' },
  { id: 'FV-06', name: 'Fermenter 06', type: 'Fermenter', capacityBbl: 120, zone: 'Cellar B' },
  { id: 'BT-01', name: 'Bright Tank 01', type: 'Bright Tank', capacityBbl: 120, zone: 'Packaging' },
  { id: 'BT-02', name: 'Bright Tank 02', type: 'Bright Tank', capacityBbl: 120, zone: 'Packaging' },
];

export const PRODUCTS: Product[] = [
  {
    id: 'ridge-lager',
    sku: 'FF-RL-120',
    name: 'Ridge Lager',
    style: 'Crisp Lager',
    fermentDays: 10,
    crashDays: 3,
    baseWeeklyDemandBbl: 115,
    bom: { maltLbs: 48, hopsLbs: 1.6, yeastUnits: 0.25, cans: 248, lids: 248 },
  },
  {
    id: 'canal-ipa',
    sku: 'FF-CI-120',
    name: 'Canal IPA',
    style: 'Hop-Forward IPA',
    fermentDays: 8,
    crashDays: 2,
    baseWeeklyDemandBbl: 135,
    bom: { maltLbs: 56, hopsLbs: 4.8, yeastUnits: 0.3, cans: 248, lids: 248 },
  },
  {
    id: 'granite-stout',
    sku: 'FF-GS-120',
    name: 'Granite Stout',
    style: 'Dry Stout',
    fermentDays: 9,
    crashDays: 2,
    baseWeeklyDemandBbl: 72,
    bom: { maltLbs: 64, hopsLbs: 1.9, yeastUnits: 0.25, cans: 248, lids: 248 },
  },
  {
    id: 'orchard-wheat',
    sku: 'FF-OW-120',
    name: 'Orchard Wheat',
    style: 'Wheat Ale',
    fermentDays: 7,
    crashDays: 2,
    baseWeeklyDemandBbl: 88,
    bom: { maltLbs: 50, hopsLbs: 1.4, yeastUnits: 0.28, cans: 248, lids: 248 },
  },
];

const BASE_DATE_UTC = Date.UTC(2026, 9, 1); // 2026-10-01 -> 90 days ends 2026-12-29

export function formatDayOffset(offsetDays: number): string {
  const dt = new Date(BASE_DATE_UTC + offsetDays * 86400000);
  return dt.toISOString().slice(0, 10);
}

const FIRST_NAMES = [
  'Maya', 'Jordan', 'Elena', 'Devon', 'Caleb', 'Hannah', 'Tomas', 'Priya',
  'Owen', 'Nadia', 'Lucas', 'Tessa', 'Grant', 'Sofia', 'Mateo', 'Claire',
  'Rachel', 'Samir', 'Ben', 'Keiko', 'Andre', 'Lydia', 'Darius', 'Fiona',
];

const BIZ_PREFIX = [
  'Cedar', 'Mill', 'Riverbend', 'Copper', 'Pine', 'Summit', 'Ironwood', 'Harbor',
  'Redrock', 'Alder', 'Beacon', 'Valley', 'Mesa', 'Quarry', 'Spruce', 'Lantern',
  'Highline', 'Trailhead', 'Basalt', 'Canyon', 'Station', 'Foundry', 'Bridge', 'Meadow',
];

const BIZ_SUFFIX = [
  'Taproom', 'Bottles', 'Market', 'Provisions', 'Public House', 'Distribution',
  'Cellars', 'Commons', 'Kitchen', 'Beverage Co.', 'Corner Store', 'Grocers',
];

const DOWNTIME_CATEGORIES = [
  { category: 'Cooling Valve Fault', weight: 0.34, minH: 1.5, maxH: 6.2 },
  { category: 'CIP Changeover Overrun', weight: 0.26, minH: 1.0, maxH: 4.5 },
  { category: 'Canning Line Jam', weight: 0.20, minH: 0.8, maxH: 3.4 },
  { category: 'Sensor Calibration Drift', weight: 0.12, minH: 0.9, maxH: 2.8 },
  { category: 'Glycol Chiller Trip', weight: 0.08, minH: 2.0, maxH: 5.5 },
];

const SEGMENTS: CustomerSegment[] = [
  'Brewpub',
  'Regional Distributor',
  'Bottle Shop',
  'Taproom Partner',
];

const REGIONS: CustomerRegion[] = [
  'North Valley',
  'West Coast',
  'Mountain',
  'Front Range',
];

function pickDowntimeCategory(r: number) {
  let acc = 0;
  for (const item of DOWNTIME_CATEGORIES) {
    acc += item.weight;
    if (r <= acc) return item;
  }
  return DOWNTIME_CATEGORIES[0];
}

export function generateSharedDataset(seed: number = DATASET_SEED): SharedDataset {
  const rng = createRng(seed);
  const batches: Batch[] = [];
  const events: PlantEvent[] = [];

  let batchCounter = 1;
  let eventCounter = 1;

  // Generate 90 days of non-overlapping batches across the 6 fermenters + bright tanks
  for (const tank of TANKS) {
    let cursorDay = tank.type === 'Fermenter' ? Math.floor(rng() * 3) : Math.floor(rng() * 4);
    while (cursorDay < 86) {
      const product = PRODUCTS[Math.floor(rng() * PRODUCTS.length)];
      const duration =
        tank.type === 'Fermenter'
          ? product.fermentDays + product.crashDays
          : 4 + Math.floor(rng() * 3);

      const endDay = Math.min(90, cursorDay + duration);
      if (endDay - cursorDay < 3) break;

      const plannedVolumeBbl = tank.capacityBbl === 120 ? (rng() < 0.18 ? 60 : 120) : 112;
      const yieldFactor = 0.90 + rng() * 0.095; // 90% - 99.5%
      const isDelayed = rng() < 0.19;
      const actualVolumeBbl = Math.round(plannedVolumeBbl * yieldFactor * 10) / 10;

      const status: BatchStatus =
        endDay >= 90
          ? 'In Progress'
          : isDelayed
            ? 'Delayed'
            : 'Completed';

      const batchId = `B-26-${String(batchCounter).padStart(3, '0')}`;
      batchCounter++;

      batches.push({
        id: batchId,
        productId: product.id,
        productName: product.name,
        tankId: tank.id,
        startDate: formatDayOffset(cursorDay),
        endDate: formatDayOffset(endDay),
        startDay: cursorDay,
        endDay,
        plannedVolumeBbl,
        actualVolumeBbl: status === 'In Progress' ? Math.round(plannedVolumeBbl * 0.95 * 10) / 10 : actualVolumeBbl,
        status,
        onSchedule: !isDelayed,
      });

      // Mandatory cleaning cycle (CIP) tied to tank & batch
      events.push({
        id: `EV-${String(eventCounter++).padStart(4, '0')}`,
        tankId: tank.id,
        batchId,
        type: 'CIP',
        category: 'Standard CIP Cycle',
        date: formatDayOffset(Math.min(89, endDay)),
        day: Math.min(89, endDay),
        durationHours: Math.round((1.4 + rng() * 0.9) * 10) / 10,
        note: `Caustic/acid rinse cycle following ${product.name} transfer.`,
      });

      // Stochastic downtime event (more likely on delayed batches or FV-03)
      const downtimeProb = isDelayed ? 0.85 : tank.id === 'FV-03' ? 0.55 : 0.32;
      if (rng() < downtimeProb) {
        const picked =
          tank.id === 'FV-03' && rng() < 0.65
            ? DOWNTIME_CATEGORIES[0]
            : pickDowntimeCategory(rng());
        const eventDay = Math.min(89, cursorDay + Math.floor(rng() * Math.max(1, endDay - cursorDay)));
        const hours = Math.round((picked.minH + rng() * (picked.maxH - picked.minH)) * 10) / 10;
        events.push({
          id: `EV-${String(eventCounter++).padStart(4, '0')}`,
          tankId: tank.id,
          batchId,
          type: 'Downtime',
          category: picked.category,
          date: formatDayOffset(eventDay),
          day: eventDay,
          durationHours: hours,
          note: `${picked.category} logged during ${batchId} on ${tank.id}.`,
        });
      }

      // Stochastic alarm event
      if (rng() < 0.38) {
        const alarmDay = Math.min(89, cursorDay + Math.floor(rng() * Math.max(1, endDay - cursorDay)));
        events.push({
          id: `EV-${String(eventCounter++).padStart(4, '0')}`,
          tankId: tank.id,
          batchId,
          type: 'Alarm',
          category: rng() < 0.5 ? 'High Temp Deviation' : 'Low Glycol Flow',
          date: formatDayOffset(alarmDay),
          day: alarmDay,
          durationHours: Math.round((0.3 + rng() * 1.1) * 10) / 10,
          note: `Operator acknowledged alert on ${tank.id} (${product.name}).`,
        });
      }

      // Leave a 1-day cleaning gap between batches
      cursorDay = endDay + 1;
    }
  }

  const materials: Material[] = [
    {
      id: 'MAT-MALT',
      name: '2-Row Base Malt',
      unit: 'lbs',
      stockOnHand: 92000,
      leadTimeDays: 10,
      reorderPoint: 36000,
      costPerUnit: 0.72,
    },
    {
      id: 'MAT-HOPS',
      name: 'Citra / Cascade Hops',
      unit: 'lbs',
      stockOnHand: 2850,
      leadTimeDays: 18,
      reorderPoint: 1800,
      costPerUnit: 14.5,
    },
    {
      id: 'MAT-YEAST',
      name: 'House Yeast Pitch',
      unit: 'units',
      stockOnHand: 460,
      leadTimeDays: 7,
      reorderPoint: 180,
      costPerUnit: 68.0,
    },
    {
      id: 'MAT-CANS',
      name: '16 oz Aluminum Cans',
      unit: 'cans',
      stockOnHand: 390000,
      leadTimeDays: 21,
      reorderPoint: 210000,
      costPerUnit: 0.14,
    },
    {
      id: 'MAT-LIDS',
      name: '202 B64 Can Lids',
      unit: 'lids',
      stockOnHand: 410000,
      leadTimeDays: 14,
      reorderPoint: 220000,
      costPerUnit: 0.04,
    },
  ];

  // Generate 200 fictional customer accounts
  const customers: Customer[] = [];
  for (let i = 0; i < 200; i++) {
    const id = `ACCT-${1001 + i}`;
    const prefix = BIZ_PREFIX[i % BIZ_PREFIX.length];
    const suffix = BIZ_SUFFIX[Math.floor(i / BIZ_PREFIX.length) % BIZ_SUFFIX.length];
    const uniqueTag = i >= BIZ_PREFIX.length ? ` #${Math.floor(i / BIZ_PREFIX.length) + 1}` : '';
    const accountName = `${prefix} ${suffix}${uniqueTag}`;
    const slug = `${prefix}-${suffix}-${i + 1}`.toLowerCase().replace(/[^a-z0-9]+/g, '.');
    const contactFirstName = rng() < 0.08 ? '' : FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
    const segment = SEGMENTS[Math.floor(rng() * SEGMENTS.length)];
    const region = REGIONS[Math.floor(rng() * REGIONS.length)];
    const suppressed = rng() < 0.07; // ~14 suppressed contacts
    const suppressionReasons = ['Unsubscribed', 'Hard bounce', 'Do-not-contact'];
    const totalOrders = 1 + Math.floor(rng() * 14);
    const daysSinceLastOrder = Math.floor(rng() * 120);
    const lastProduct = PRODUCTS[Math.floor(rng() * PRODUCTS.length)].name;

    const orders: CustomerOrder[] = [];
    const previewCount = Math.min(totalOrders, 3);
    for (let o = 0; o < previewCount; o++) {
      const daysAgo = Math.max(1, daysSinceLastOrder + o * (12 + Math.floor(rng() * 18)));
      const cases = 6 + Math.floor(rng() * 34);
      orders.push({
        orderId: `ORD-${1001 + i}-${o + 1}`,
        date: formatDayOffset(Math.max(0, 89 - Math.min(89, daysAgo))),
        productName: o === 0 ? lastProduct : PRODUCTS[Math.floor(rng() * PRODUCTS.length)].name,
        cases,
        amountUsd: cases * 42,
      });
    }

    customers.push({
      id,
      accountName,
      contactFirstName,
      contactEmail: `buyer@${slug}.example`,
      segment,
      region,
      suppressed,
      suppressionReason: suppressed
        ? suppressionReasons[Math.floor(rng() * suppressionReasons.length)]
        : undefined,
      daysSinceLastOrder,
      totalOrders,
      lastProduct,
      orders,
    });
  }

  return {
    seed,
    startDate: formatDayOffset(0),
    endDate: formatDayOffset(89),
    tanks: TANKS,
    products: PRODUCTS,
    batches,
    events,
    materials,
    customers,
  };
}

export const SHARED_DATASET: SharedDataset = generateSharedDataset(DATASET_SEED);
