'use client'

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ListingCard, type ListingWithCover } from './ListingCard'
import { UploadZone } from './UploadZone'

function applyInsert(prev: ListingWithCover[], row: ListingWithCover) {
  if (prev.some((l) => l.id === row.id)) return prev
  return [row, ...prev]
}

function applyUpdate(prev: ListingWithCover[], row: ListingWithCover) {
  if (row.status === 'archived') return prev.filter((l) => l.id !== row.id)
  return prev.map((l) => (l.id === row.id ? { ...l, ...row } : l))
}

export function ListingsGrid({
  initialListings,
  inputUnit,
}: Readonly<{ initialListings: ListingWithCover[]; inputUnit: 'imperial' | 'metric' }>) {
  const [listings, setListings] = useState(initialListings)
  const listingsRef = useRef(listings)
  listingsRef.current = listings

  // AutoRefresh's router.refresh() re-fetches this data on the server and passes a new
  // initialListings prop, but useState only reads its initializer on mount -- without this,
  // every non-realtime, non-polled transition (gender_gate, in_loop, finalizing, published,
  // photo URLs) was invisible until a hard browser reload (ai-listings dashboard report,
  // 2026-08-23).
  useEffect(() => {
    setListings(initialListings)
  }, [initialListings])

  // Poll every 5s while any listing is actively processing.
  useEffect(() => {
    const supabase = createClient()
    const ACTIVE = new Set(['intake', 'id_gate'])

    const interval = setInterval(async () => {
      const activeIds = listingsRef.current
        .filter((l) => ACTIVE.has(l.status))
        .map((l) => l.id)
      if (activeIds.length === 0) return

      const { data } = await supabase
        .from('listings')
        .select('id, sku, status, title, brand, category, condition, condition_notes, intake_meta, suggested_price_cents, final_price_cents, sold_price_cents, agent_blocked, agent_blocked_reason, agent_blocked_kind, copy_approved_at, listing_urls, gender, sub_type, pipeline_step, pipeline_total, skip_background_removal')
        .in('id', activeIds)
      if (data) {
        setListings((prev) => {
          let next = prev
          for (const row of data) next = applyUpdate(next, row as ListingWithCover)
          return next
        })
      }
    }, 5000)

    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const supabase = createClient()

    const channel = supabase
      .channel('listings-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'listings' },
        (payload) => setListings((prev) => applyInsert(prev, payload.new as ListingWithCover))
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'listings' },
        (payload) => setListings((prev) => applyUpdate(prev, payload.new as ListingWithCover))
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [])

  function handleArchive(id: string) {
    setListings((prev) => prev.filter((l) => l.id !== id))
  }

  return (
    <div className="space-y-6">
      <UploadZone onUpload={(listing) => setListings((prev) => applyInsert(prev, listing))} />
      {listings.length === 0 ? (
        <p className="text-center text-sm text-gray-600 py-16">
          No listings yet — drop some photos above to get started
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
          {listings.map((listing, index) => (
            <ListingCard key={listing.id} listing={listing} isPriority={index < 6} inputUnit={inputUnit} onArchive={handleArchive} />
          ))}
        </div>
      )}
    </div>
  )
}
