import { createClient } from '@/lib/supabase/server'
import { ListingsGrid } from '@/components/dashboard/ListingsGrid'
import type { ListingWithCover } from '@/components/dashboard/ListingCard'
import { DashboardHeader } from '@/components/dashboard/DashboardHeader'
import { AutoRefresh } from '@/components/shared/AutoRefresh'
import { getSetting } from '@/lib/user-settings'

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ showSold?: string }>
}) {
  const supabase = await createClient()
  const params = await searchParams
  const showSold = params.showSold === '1'

  const { data: { user } } = await supabase.auth.getUser()
  let measurementInputUnit: 'imperial' | 'metric' = 'imperial'
  if (user) {
    try {
      measurementInputUnit = (await getSetting(user.id, 'measurement_input_unit')) === 'metric' ? 'metric' : 'imperial'
    } catch (err) {
      console.error(`Failed to read measurement_input_unit for user ${user.id}:`, err)
    }
  }

  let query = supabase
    .from('listings')
    .select('id, sku, status, title, brand, category, condition, condition_notes, intake_meta, suggested_price_cents, final_price_cents, sold_price_cents, sold_at, agent_blocked, agent_blocked_reason, agent_blocked_kind, copy_approved_at, listing_urls, gender, sub_type, pipeline_step, pipeline_total, skip_background_removal')
    .neq('status', 'archived')
  if (!showSold) {
    query = query.neq('status', 'sold')
  }

  const { data: listings } = await query
    .order('created_at', { ascending: false })
    .limit(100)

  const listingIds = (listings ?? []).map((l) => l.id)

  const { data: photos } = listingIds.length > 0
    ? await supabase
        .from('photos')
        .select('listing_id, raw_url, processed_url, type')
        .in('listing_id', listingIds)
        .order('display_order', { ascending: true })
    : { data: [] }

  const coverByListing = new Map<string, { raw_url: string; processed_url: string | null }>()
  const studioListingIds = new Set<string>()
  for (const p of photos ?? []) {
    if (p.type === 'studio') studioListingIds.add(p.listing_id as string)
    const existing = coverByListing.get(p.listing_id as string)
    if (!existing || (p.processed_url && !existing.processed_url)) {
      coverByListing.set(p.listing_id as string, {
        raw_url: p.raw_url as string,
        processed_url: p.processed_url as string | null,
      })
    }
  }

  const listingsWithCovers: ListingWithCover[] = (listings ?? []).map((l) => ({
    ...l,
    agent_blocked: (l.agent_blocked as boolean) ?? false,
    coverPhoto: coverByListing.get(l.id) ?? undefined,
    hasStudioPhotos: studioListingIds.has(l.id),
  }))

  return (
    <main className="max-w-screen-2xl mx-auto px-6 py-8 space-y-6">
      <AutoRefresh />
      <DashboardHeader listingsCount={listingsWithCovers.length} showSold={showSold} />
      <ListingsGrid initialListings={listingsWithCovers} inputUnit={measurementInputUnit} />
    </main>
  )
}
