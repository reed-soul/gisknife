import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Feature, Polygon } from 'geojson'
import { parquetReadObjects } from 'hyparquet'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { fetchBoundary } from '../src/index.js'
import { nanshanSnapshot } from '../src/fetch/streetCoverage.js'

vi.mock('hyparquet', () => ({ parquetReadObjects: vi.fn() }))

const polygon: Polygon = { type: 'Polygon', coordinates: [[[113.9, 22.54], [113.91, 22.54], [113.9, 22.55], [113.9, 22.54]]] }
const streets = nanshanSnapshot.streets
const sampleRows = streets.map(street => ({
  id: street.id, names: { primary: street.name }, geometry: polygon,
  sources: [{ dataset: 'OpenStreetMap', license: 'ODbL-1.0', record_id: `r${street.relation}@1` }],
}))
const indexed = (): Feature[] => streets.map(street => ({ type: 'Feature', geometry: polygon, properties: { adcode: street.code, name: street.name } }))
const indexUrl = 'https://index.test/v1/manifest.json'
const options = { level: 'street', noCache: true } as const
const read = vi.mocked(parquetReadObjects)
let directory: string

function manifest() {
  return { version: 1, datasetVersion: '2026-09', crs: 'EPSG:4326', name: 'Fixture', license: 'ODbL-1.0', templates: { china_adm4_geojson: './{adcode}.geojson' } }
}

beforeEach(() => {
  vi.stubEnv('GISKNIFE_INDEX_URL', '')
  vi.stubEnv('AMAP_KEY', '')
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'gk-streets-'))
  read.mockReset()
  read.mockResolvedValue(sampleRows)
})

afterEach(() => {
  vi.unstubAllEnvs()
  fs.rmSync(directory, { recursive: true, force: true })
})

describe('district street boundaries', () => {
  it('returns the entire, attributed snapshot on cold auto without a key, an index or Overpass', async () => {
    const out = path.join(directory, 'streets.geojson')
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new Error('unexpected request'))
    const result = await fetchBoundary('深圳市南山区', { ...options, fetchImpl, outputPath: out })
    expect(result).toMatchObject({ ok: true, featureCount: 8, crs: 'EPSG:4326', source: 'overture-division-area', provenance: { license: 'ODbL-1.0', version: '2026-11-18.0' } })
    const saved = JSON.parse(fs.readFileSync(out, 'utf8'))
    expect(saved.provenance).toEqual(result.provenance)
    expect(saved.features.map((feature: Feature) => feature.properties?.adcode)).toEqual(['440305001', '440305002', '440305003', '440305005', '440305006', '440305007', '440305008', '440305009'])
    expect(read).toHaveBeenCalledOnce()
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('rejects a full-file HTTP 200 without consuming the body and reads bounded ranges from the mirror', async () => {
    const calls: string[] = []
    const discarded = vi.fn()
    const fetchImpl: typeof fetch = async (url, init) => {
      calls.push(new URL(String(url)).host)
      expect(new Headers(init?.headers).get('range')).toBe('bytes=0-3')
      if (calls.length === 1) return new Response(new ReadableStream({ cancel: discarded }))
      return new Response('PAR1', { status: 206, headers: { 'content-range': 'bytes 0-3/681091968' } })
    }
    read.mockImplementation(async ({ file }) => {
      expect(await file.slice(0, 4)).toHaveProperty('byteLength', 4)
      return sampleRows
    })
    expect((await fetchBoundary('440305', { ...options, source: 'overture', fetchImpl })).featureCount).toBe(8)
    expect(calls).toEqual(['overturemaps-us-west-2.s3.us-west-2.amazonaws.com', 'overturemapswestus2.blob.core.windows.net'])
    expect(discarded).toHaveBeenCalledOnce()
  })

  it.each(['missing', 'duplicate', 'wrong relation', 'wrong license', 'point', 'different city'])('rejects %s snapshot data and preserves an existing delivery', async problem => {
    const rows = structuredClone(sampleRows)
    if (problem === 'missing') rows.pop()
    if (problem === 'duplicate') rows[0] = rows[1]
    if (problem === 'wrong relation') rows[0].sources[0].record_id = 'r123@1'
    if (problem === 'wrong license') rows[0].sources[0].license = 'unknown'
    if (problem === 'point') Object.assign(rows[0], { geometry: { type: 'Point', coordinates: [113.9, 22.54] } })
    if (problem === 'different city') rows[0].geometry = { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }
    read.mockResolvedValue(rows)
    const out = path.join(directory, 'existing.geojson')
    fs.writeFileSync(out, 'previous delivery')
    await expect(fetchBoundary('深圳南山区', { ...options, source: 'overture', outputPath: out, fetchImpl: vi.fn() })).rejects.toThrow('No verified street')
    expect(fs.readFileSync(out, 'utf8')).toBe('previous delivery')
  })

  it('isolates custom indexes in the cache and retries a temporary miss', async () => {
    let ready = false
    const fetchImpl = vi.fn<typeof fetch>(async url => String(url).endsWith('manifest.json') ? Response.json(manifest()) : Response.json({ type: 'FeatureCollection', features: ready ? indexed() : [] }))
    const settings = { level: 'street', source: 'index', cacheDir: directory, staticIndexUrl: indexUrl, fetchImpl } as const
    expect((await fetchBoundary('深圳南山区', settings)).ok).toBe(false)
    ready = true
    expect((await fetchBoundary('深圳南山区', settings)).provenance?.url).toBe('https://index.test')
    expect(fetchImpl.mock.calls[3][0]).toBe('https://index.test/v1/440305.geojson')
    expect(fetchImpl).toHaveBeenCalledTimes(4)
    expect((await fetchBoundary('深圳南山区', settings)).warnings).toContainEqual(expect.objectContaining({ code: 'CACHE_HIT' }))
    ready = false
    expect((await fetchBoundary('深圳南山区', { ...settings, staticIndexUrl: 'https://second.test/manifest.json' })).ok).toBe(false)
    expect(read).not.toHaveBeenCalled()
  })

  it.each(['parent', 'wrong district', 'partial', 'duplicate', 'no CRS'])('does not accept %s from a custom index; only auto can fall back', async problem => {
    const features = indexed()
    const config = manifest()
    if (problem === 'parent') features[0].properties = { adcode: 440305, name: '南山区' }
    if (problem === 'wrong district') features[0].properties!.adcode = '440304001'
    if (problem === 'partial') features.pop()
    if (problem === 'duplicate') features[1] = features[0]
    if (problem === 'no CRS') config.crs = ''
    const fetchImpl: typeof fetch = async url => Response.json(String(url) === indexUrl ? config : { type: 'FeatureCollection', features })
    const settings = { ...options, staticIndexUrl: indexUrl, fetchImpl }
    await expect(fetchBoundary('深圳南山区', { ...settings, source: 'index' })).rejects.toThrow('No verified street')
    expect(read).not.toHaveBeenCalled()
    expect((await fetchBoundary('深圳南山区', settings)).source).toBe('overture-division-area')
  })

  it('falls back to verified live relations when the snapshot is unavailable, never to a parent', async () => {
    read.mockRejectedValue(new Error('static hosts unavailable'))
    const mirror = 'https://overpass.test/api/interpreter'
    const elements = streets.map(street => ({
      type: 'relation', id: street.relation, tags: { name: street.name, 'ref:admin:CN:mca': street.code, admin_level: '8', boundary: 'administrative' },
      members: [{ type: 'way', ref: 1, role: 'outer', geometry: polygon.coordinates[0].map(([lon, lat]) => ({ lon, lat })) }],
    }))
    const fetchImpl = vi.fn<typeof fetch>(async url => String(url) === mirror ? Response.json({ elements, osm3s: { timestamp_osm_base: '2026-11-20T00:00:00Z' } }) : new Response(null, { status: 503 }))
    const settings = { ...options, fetchImpl, overpassMirrors: [mirror] }
    expect(await fetchBoundary('深圳南山区', settings)).toMatchObject({ featureCount: 8, source: 'osm-overpass', provenance: { version: '2026-11-20T00:00:00Z' } })
    elements.pop()
    await expect(fetchBoundary('深圳南山区', { ...settings, source: 'overpass' })).rejects.toThrow('7 of 8')
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('does not invent snapshot coverage or repeat every mirror when a service is offline', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }))
    expect(await fetchBoundary('深圳盐田区', { ...options, source: 'overture', fetchImpl })).toMatchObject({ ok: false, error: expect.stringContaining('440308') })
    expect((await fetchBoundary('深圳市未知区', { ...options, fetchImpl })).ok).toBe(false)
    expect((await fetchBoundary('999999', { ...options, fetchImpl })).ok).toBe(false)
    expect(fetchImpl).not.toHaveBeenCalled()
    await expect(fetchBoundary('深圳盐田区', { ...options, fetchImpl, overpassMirrors: ['https://offline.test'] })).rejects.toThrow('No verified street')
    expect(fetchImpl).toHaveBeenCalledOnce()
    expect(read).not.toHaveBeenCalled()
  })

  it('disambiguates Nanshan without returning Shenzhen polygons for Hegang', async () => {
    const fetchImpl = vi.fn<typeof fetch>()
    const result = await fetchBoundary('中国南山区', { ...options, fetchImpl })
    expect(result.status).toBe('disambiguation_required')
    expect(result.candidates?.map(candidate => candidate.id)).toEqual(['440305', '230404'])
    expect(await fetchBoundary('鹤岗市南山区', { ...options, source: 'overture', fetchImpl })).toMatchObject({ ok: false, error: expect.stringContaining('230404') })
    expect(fetchImpl).not.toHaveBeenCalled()
    expect(read).not.toHaveBeenCalled()
  })

  it('keeps the bounded parent lookup for uncoded streets when the coded query has no match', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async (url, init) => {
      if (String(url).includes('geo.datav.aliyun.com')) return Response.json({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { adcode: 440308 }, geometry: { type: 'Polygon', coordinates: [[[113.7, 22.3], [114.3, 22.3], [114.3, 22.8], [113.7, 22.8], [113.7, 22.3]]] } }] })
      if (String(init?.body).includes('nbs')) return Response.json({ elements: [] })
      return Response.json({ elements: [{ type: 'relation', id: 1234, tags: { name: '测试街道', admin_level: '8', boundary: 'administrative' }, members: [{ type: 'way', ref: 1, role: 'outer', geometry: polygon.coordinates[0].map(([lon, lat]) => ({ lon, lat })) }] }] })
    })
    expect(await fetchBoundary('深圳盐田区', { ...options, source: 'overpass', fetchImpl, overpassMirrors: ['https://overpass.test'] })).toMatchObject({ ok: true, featureCount: 1, source: 'osm-overpass' })
    expect(fetchImpl).toHaveBeenCalledTimes(3)
    expect(read).not.toHaveBeenCalled()
  })

  it('accepts Amap street polygons with a shared district code only under the exact returned parent', async () => {
    const district = { adcode: '440305', districts: streets.map(street => ({ adcode: '440305', name: street.name, level: 'street', polyline: '113.9,22.54;113.91,22.54;113.9,22.55' })) }
    const settings = { ...options, source: 'amap', amapKey: 'fixture', fetchImpl: async () => Response.json({ status: '1', districts: [district] }) } as const
    expect((await fetchBoundary('深圳南山区', settings)).featureCount).toBe(8)
    district.adcode = '230404'
    expect((await fetchBoundary('深圳南山区', settings)).ok).toBe(false)
    expect(read).not.toHaveBeenCalled()
  })
})
