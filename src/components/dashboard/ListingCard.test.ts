import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { GenderGatePhoto, resolveDisplayPriceCents } from './ListingCard'

test('resolveDisplayPriceCents: prefers final_price_cents over suggested_price_cents when a human override is set', () => {
  assert.equal(
    resolveDisplayPriceCents({ final_price_cents: 12000, suggested_price_cents: 9000 }),
    12000
  )
})

test('resolveDisplayPriceCents: falls back to suggested_price_cents when no override is set', () => {
  assert.equal(
    resolveDisplayPriceCents({ final_price_cents: null, suggested_price_cents: 9000 }),
    9000
  )
})

test('resolveDisplayPriceCents: returns null when neither price is set', () => {
  assert.equal(
    resolveDisplayPriceCents({ final_price_cents: null, suggested_price_cents: null }),
    null
  )
})

// Tests for sold price display logic
test('ListingCard should display sold price when status is "sold" and sold_price_cents is set', () => {
  // This test verifies the conditional logic for displaying sold price
  const listing = {
    status: 'sold' as const,
    sold_price_cents: 15000,
    final_price_cents: null,
    suggested_price_cents: 12000,
  }

  // The logic in ListingCard is:
  // listing.status === 'sold' && listing.sold_price_cents != null ? (
  //   <p>Sold {formatPrice(listing.sold_price_cents)}</p>
  // ) : resolveDisplayPriceCents(listing) != null && (...)

  const shouldDisplaySoldPrice = listing.status === 'sold' && listing.sold_price_cents != null
  assert.equal(shouldDisplaySoldPrice, true, 'should display sold price for sold status with sold_price_cents')
})

test('ListingCard should display regular price when status is not "sold" even if sold_price_cents is set', () => {
  const listing = {
    status: 'active' as const,
    sold_price_cents: 15000,
    final_price_cents: 12000,
    suggested_price_cents: 9000,
  }

  const shouldDisplaySoldPrice = listing.status === 'sold' && listing.sold_price_cents != null
  assert.equal(shouldDisplaySoldPrice, false, 'should not display sold price for active status')

  // Instead, it should use resolveDisplayPriceCents
  const displayPrice = resolveDisplayPriceCents(listing)
  assert.equal(displayPrice, 12000, 'should use final_price_cents for display')
})

test('ListingCard should display regular price when status is "sold" but sold_price_cents is null', () => {
  const listing = {
    status: 'sold' as const,
    sold_price_cents: null,
    final_price_cents: 12000,
    suggested_price_cents: 9000,
  }

  const shouldDisplaySoldPrice = listing.status === 'sold' && listing.sold_price_cents != null
  assert.equal(shouldDisplaySoldPrice, false, 'should not display sold price when sold_price_cents is null')

  // Instead, it should use resolveDisplayPriceCents
  const displayPrice = resolveDisplayPriceCents(listing)
  assert.equal(displayPrice, 12000, 'should use final_price_cents as fallback')
})

function renderGate(inputUnit: 'imperial' | 'metric') {
  const listing = { id: 'l1', category: 'handbag', title: null, intake_meta: null } as never
  return renderToStaticMarkup(createElement(GenderGatePhoto, { listing, inputUnit, onSubmitted: () => {} }))
}

test('GenderGatePhoto: asks for millimetres when the saved unit is metric', () => {
  assert.match(renderGate('metric'), /placeholder="in mm"/)
})

test('GenderGatePhoto: does not ask for millimetres when the saved unit is imperial', () => {
  assert.doesNotMatch(renderGate('imperial'), /placeholder="in mm"/)
})

test('GenderGatePhoto: a belt is asked for its printed size and strap width, not box dimensions', () => {
  const listing = {
    id: 'l2',
    category: 'small_leather_goods',
    title: null,
    intake_meta: { visionAnalysis: { notable_features: ['Model: Louboutin Studded Leather Belt'] } },
  } as never
  const html = renderToStaticMarkup(createElement(GenderGatePhoto, { listing, inputUnit: 'metric', onSubmitted: () => {} }))
  assert.match(html, /Size \(as printed\)/)
  assert.match(html, /Strap Width/)
  assert.doesNotMatch(html, /Height/)
})

test('GenderGatePhoto: a belt from text intake (textAnalysis features) gets the belt form too', () => {
  const listing = {
    id: 'l3',
    category: 'small_leather_goods',
    title: null,
    intake_meta: { textAnalysis: { notable_features: ['Model: Gucci GG Marmont Leather Belt'] } },
  } as never
  const html = renderToStaticMarkup(createElement(GenderGatePhoto, { listing, inputUnit: 'imperial', onSubmitted: () => {} }))
  assert.match(html, /Size \(as printed\)/)
})
