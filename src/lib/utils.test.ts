import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectSubType, getMeasurementFields, parsePrice } from './utils'

test('getMeasurementFields: jewelry ring on a plain band asks for one ID reading', () => {
  const fields = getMeasurementFields('jewelry', 'ring', ['Model: Classic Gold Band Ring', 'Style: Plain polished band'])
  assert.ok(fields.some((f) => f.key === 'ring_inscribed_size'))
  assert.ok(fields.some((f) => f.key === 'ring_id_mm'))
  assert.equal(fields.some((f) => f.key === 'ring_id_widest_mm'), false)
})

test('getMeasurementFields: jewelry ring on an irregular band asks for widest+narrowest', () => {
  const fields = getMeasurementFields('jewelry', 'ring', ['Model: Teardrop Bypass Ring', 'Style: Open bypass band'])
  assert.ok(fields.some((f) => f.key === 'ring_id_widest_mm'))
  assert.ok(fields.some((f) => f.key === 'ring_id_narrowest_mm'))
  assert.equal(fields.some((f) => f.key === 'ring_id_mm'), false)
})

test('getMeasurementFields: jewelry bangle asks for inner diameter', () => {
  const fields = getMeasurementFields('jewelry', 'bangle', ['Model: Hermès Enamel Bangle'])
  assert.deepEqual(fields.map((f) => f.key), ['bangle_id_mm'])
})

test('getMeasurementFields: jewelry necklace asks for chain length', () => {
  const fields = getMeasurementFields('jewelry', 'necklace', ['Model: Pendant Necklace'])
  assert.deepEqual(fields.map((f) => f.key), ['necklace_chain_length_in'])
})

test('getMeasurementFields: jewelry sub-types without dedicated fields fall back to generic L/W/H', () => {
  const fields = getMeasurementFields('jewelry', 'earrings', [])
  assert.deepEqual(fields.map((f) => f.key), ['width', 'depth', 'height'])
})

test('getMeasurementFields: jewelry with no detected sub-type falls back to generic L/W/H', () => {
  const fields = getMeasurementFields('jewelry', null, [])
  assert.deepEqual(fields.map((f) => f.key), ['width', 'depth', 'height'])
})

test('getMeasurementFields: existing clothing behavior is unchanged (regression check)', () => {
  const fields = getMeasurementFields('clothing', 'jeans', [])
  assert.deepEqual(fields.map((f) => f.key), ['waist', 'inseam'])
})

test('getMeasurementFields: sneakers ask for sizing system, raw size, optional US size, and one-shoe item dimensions', () => {
  const fields = getMeasurementFields('sneakers', null, [])
  assert.deepEqual(fields.map((f) => f.key), [
    'shoe_size_system',
    'shoe_size_raw',
    'us_size',
    'item_length_in',
    'item_width_in',
    'item_height_in',
  ])
})

test('getMeasurementFields: sneaker item-dimension hints say explicitly this is one shoe of the pair', () => {
  const fields = getMeasurementFields('sneakers', null, [])
  const dims = fields.filter((f) => f.key.startsWith('item_'))
  assert.equal(dims.length, 3)
  for (const field of dims) {
    assert.match(field.hint, /one shoe of the pair/)
  }
})

test('getMeasurementFields: generic L/W/H fallback hints disambiguate which physical dimension is which', () => {
  const fields = getMeasurementFields('handbag', null, [])
  assert.deepEqual(fields.map((f) => f.key), ['width', 'depth', 'height'])
  assert.deepEqual(fields.map((f) => f.label), ['Length', 'Width', 'Height'])
  const width = fields.find((f) => f.key === 'width')
  const height = fields.find((f) => f.key === 'height')
  const depth = fields.find((f) => f.key === 'depth')
  assert.match(width!.hint, /side to side/)
  assert.match(height!.hint, /base to top/)
  assert.match(depth!.hint, /front to back/)
})

test('getMeasurementFields: sneakers asks for a sizing system and a size value', () => {
  const fields = getMeasurementFields('sneakers', null, [])
  const systemField = fields.find((f) => f.key === 'shoe_size_system')
  assert.ok(systemField)
  assert.equal(systemField?.useChips, true)
  assert.ok(systemField?.chipOptions?.includes('US'))
  assert.ok(systemField?.chipOptions?.includes('EU'))
  assert.ok(fields.some((f) => f.key === 'shoe_size_raw'))
  assert.ok(fields.some((f) => f.key === 'us_size'))
})

test('getMeasurementFields: jewelry ring called without notableFeatures (2-arg form) defaults to the non-irregular single-reading path', () => {
  const fields = getMeasurementFields('jewelry', 'ring')
  assert.deepEqual(fields.map((f) => f.key), ['ring_inscribed_size', 'ring_id_mm'])
})

test('getMeasurementFields: ring_inscribed_size field is configured as free text, not numeric', () => {
  const fields = getMeasurementFields('jewelry', 'ring', [])
  const inscribedField = fields.find((f) => f.key === 'ring_inscribed_size')
  assert.equal(inscribedField?.textInput, true)
})

test('parsePrice accepts positive finite numbers and rejects everything else', () => {
  assert.equal(parsePrice('12'), 12)
  assert.equal(parsePrice(' 45.5 '), 45.5)
  for (const bad of ['', '0', '-3', 'Infinity', '12abc', 'abc', '1e999']) assert.equal(parsePrice(bad), null, bad)
})

const LV_BELT = ['Model: Louis Vuitton Smooth Leather Belt (2019)', 'Width: approx. 30mm', 'Size: unknown — not legible in photo']

test('detectSubType: a small leather goods item whose model says Belt is a belt', () => {
  assert.equal(detectSubType('small_leather_goods', LV_BELT), 'belt')
  assert.equal(detectSubType('small_leather_goods', ['Model: Loubi Studded Belt']), 'belt')
})

test('detectSubType: plural belts count, belt-named accessories do not', () => {
  assert.equal(detectSubType('small_leather_goods', ['Model: Reversible Belts Set']), 'belt')
  for (const m of ['Belt Wallet', 'Belt-Bag', 'Belt Pouch', 'Belt Charm']) {
    assert.equal(detectSubType('small_leather_goods', [`Model: ${m}`]), null, m)
  }
})

test('detectSubType: belt bags and ordinary wallets are not belts', () => {
  assert.equal(detectSubType('small_leather_goods', ['Model: Gucci Marmont Belt Bag']), null)
  assert.equal(detectSubType('small_leather_goods', ['Model: Cambon Zip Wallet']), null)
})

test('detectSubType: still routes clothing and jewelry, and returns null for other categories', () => {
  assert.equal(detectSubType('clothing', ['Model: Levi 501 Jeans']), 'jeans')
  assert.equal(detectSubType('jewelry', ['Model: Gold Band Ring']), 'ring')
  assert.equal(detectSubType('handbag', LV_BELT), null)
})

test('getMeasurementFields: belts ask for the printed size and strap width, not box dimensions', () => {
  const fields = getMeasurementFields('small_leather_goods', 'belt', LV_BELT)
  assert.deepEqual(fields.map((f) => f.key), ['belt_size_raw', 'belt_width_mm'])
  assert.equal(fields[0].textInput, true)
})

test('getMeasurementFields: other small leather goods keep the box dimensions', () => {
  assert.deepEqual(getMeasurementFields('small_leather_goods', null, []).map((f) => f.key), ['width', 'depth', 'height'])
})
