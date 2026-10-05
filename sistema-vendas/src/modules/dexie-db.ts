import Dexie, { Table } from 'dexie'

// --- INTERFACES PARA TABELAS OFFLINE ---

export interface OfflineProduct {
  id: string
  sku: string
  name: string
  costPrice: number
  active: boolean
}

export interface OfflineLocation {
  id: string
  name: string
  city: string
  state: string
  active: boolean
}

export interface OfflineBasePrice {
  id: string
  productId: string
  locationId: string
  price: number
}

export interface OfflineSellerProfile {
  sellerId: string
  defaultMarginPercent: number
  minMarginPercent: number
  maxMarginPercent: number
  allowOrderMarginChange: boolean
}

export interface OfflineVolumeDiscount {
  id: string
  productId?: string | null
  minQuantity: number
  discountPercent: number
}

export interface OfflineOrderItem {
  productId: string
  productName: string
  quantity: number
  enteredUnit?: string
  finalUnitPrice: number
}

export interface OfflineDraftOrder {
  localId?: number
  serverId?: string
  customerId: string
  notes?: string
  sellerId?: string
  total: number
  items: OfflineOrderItem[]
  createdAt: string
  syncStatus: 'PENDING_SYNC' | 'SYNCING' | 'SYNCED' | 'SYNC_ERROR'
  syncError?: string | null
}

export interface OfflinePageSnapshot {
  id: string
  userId: string
  role: string
  route: string
  savedAt: string
  data: unknown
}

// --- CLASSE DO BANCO INDEXEDDB COM DEXIE.JS ---

export class LocalSalesDB extends Dexie {
  products!: Table<OfflineProduct>
  locations!: Table<OfflineLocation>
  basePrices!: Table<OfflineBasePrice>
  sellerProfiles!: Table<OfflineSellerProfile>
  volumeDiscounts!: Table<OfflineVolumeDiscount>
  draftOrders!: Table<OfflineDraftOrder>
  offlinePageSnapshots!: Table<OfflinePageSnapshot, string>

  constructor() {
    super('LocalSalesDB')

    this.version(1).stores({
      products: 'id, sku, name, active',
      locations: 'id, name, city, state, active',
      basePrices: 'id, [productId+locationId], productId, locationId',
      sellerProfiles: 'sellerId',
      volumeDiscounts: 'id, productId, minQuantity',
      draftOrders: '++localId, serverId, customerId, sellerId, syncStatus, createdAt',
    })

    this.version(2).stores({
      products: 'id, sku, name, active',
      locations: 'id, name, city, state, active',
      basePrices: 'id, [productId+locationId], productId, locationId',
      sellerProfiles: 'sellerId',
      volumeDiscounts: 'id, productId, minQuantity',
      draftOrders: '++localId, serverId, customerId, sellerId, syncStatus, createdAt',
      offlinePageSnapshots: 'id, userId, role, route, savedAt',
    })
  }
}

export const db = new LocalSalesDB()

// --- CALCULO OFFLINE DO PREÇO FINAL ---
// Fórmula: FinalPrice = BasePrice * (1 + Margin / 100) * (1 - Discount / 100)
export function calculateOfflinePrice(
  basePrice: number,
  marginPercent: number,
  discountPercent: number = 0
): number {
  if (basePrice <= 0) return 0
  const priceWithMargin = basePrice * (1 + marginPercent / 100)
  const finalPrice = priceWithMargin * (1 - discountPercent / 100)
  return Math.max(0, finalPrice)
}
