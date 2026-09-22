import React from 'react'
import MargensEPrecosPage from './margins-page'
import {
  getLocations,
  getProducts,
  getBasePrices,
  getSellersWithProfiles,
} from './pricing-queries'

// Desabilita cache estático para garantir dados sempre atualizados
export const dynamic = 'force-dynamic'

export default async function PrecosEMargensRoute() {
  // Busca em paralelo todos os dados necessários no banco via Prisma
  const [locations, products, basePrices, sellers] = await Promise.all([
    getLocations(),
    getProducts(),
    getBasePrices(),
    getSellersWithProfiles(),
  ])

  return (
    <MargensEPrecosPage
      locations={locations}
      products={products}
      basePrices={basePrices}
      sellers={sellers}
    />
  )
}
