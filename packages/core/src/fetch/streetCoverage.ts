import type { Feature, Geometry, MultiPolygon, Polygon, Position } from 'geojson'
import type { FetchedBoundary } from './providers/types.js'

export const nanshanSnapshot = {
  parent: '440305',
  version: '2026-11-18.0',
  rosterUrl: 'https://www.szns.gov.cn/nsqmzj/gkmlpt/content/12/12954/mpost_12954976.html',
  streets: [
    { code: '440305001', name: '南头街道', id: 'd37afacc-6fbc-4df5-a04d-582d6c59856b', relation: 9656465 },
    { code: '440305002', name: '南山街道', id: '9b4a1fd8-c1e6-4dfb-8bde-9c74769a360b', relation: 9656466 },
    { code: '440305003', name: '沙河街道', id: '3e2213ec-8194-4113-aaef-359aabd96adf', relation: 9656467 },
    { code: '440305005', name: '蛇口街道', id: '63e97a04-70ed-4256-bf99-3569526ad60a', relation: 9656468 },
    { code: '440305006', name: '招商街道', id: '73fd780e-d100-4f15-a995-1fcffecd4457', relation: 9656469 },
    { code: '440305007', name: '粤海街道', id: '8f6115af-b493-4d46-a6e1-a8461e72a151', relation: 9656470 },
    { code: '440305008', name: '桃源街道', id: '7e0af5d2-b2de-420a-abab-e1da2bf99f53', relation: 9656471 },
    { code: '440305009', name: '西丽街道', id: 'e3014e9f-6196-426e-baa3-66734a5e81ca', relation: 9656472 },
  ],
}

const districtBounds = [113.77, 22.39, 114.03, 22.67]

function validRing(ring: Position[]): boolean {
  if (!Array.isArray(ring) || ring.length < 4 || !ring.every(point =>
    Array.isArray(point) && point.length >= 2 && Number.isFinite(point[0]) && Number.isFinite(point[1]),
  )) return false
  const [originX, originY] = ring[0]
  if (originX !== ring[ring.length - 1][0] || originY !== ring[ring.length - 1][1]) return false
  let twiceArea = 0
  for (let index = 1; index < ring.length; index++) {
    const [prevX, prevY] = ring[index - 1]
    const [nextX, nextY] = ring[index]
    twiceArea += (prevX - originX) * (nextY - originY) - (nextX - originX) * (prevY - originY)
  }
  return Number.isFinite(twiceArea) && twiceArea !== 0
}

export function isStreetPolygon(geometry: Geometry | null): geometry is Polygon | MultiPolygon {
  const polygons = geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.type === 'MultiPolygon' ? geometry.coordinates : []
  return Array.isArray(polygons) && polygons.length > 0 && polygons.every(polygon =>
    Array.isArray(polygon) && polygon.length > 0 && polygon.every(validRing),
  )
}

export function streetCodes(feature: Feature): string[] {
  const props = feature.properties ?? {}
  return [props.adcode, props['ref:admin:CN:mca'], props['ref:admin:CN:nbs']]
    .filter(code => code != null && code !== '').map(String).map(code => code.replace(/^(\d{9})000$/, '$1'))
}

export function checkStreetCoverage(result: FetchedBoundary | null, parent: string, spatiallyMatched = false): FetchedBoundary | null {
  if (!result) return null
  const roster = parent === nanshanSnapshot.parent ? nanshanSnapshot.streets : undefined
  const seen = new Set<string>()
  for (const feature of result.geojson.features) {
    const props = feature.properties ?? {}
    const childUsesParentCode = result.source === 'amap-byok' && props.level === 'street' && props.parentAdcode === parent
    const codes = streetCodes(feature).filter(code => !childUsesParentCode || code !== parent)
    const name = props.name
    if (feature.type !== 'Feature' || !isStreetPolygon(feature.geometry) ||
      (props.parentAdcode != null && String(props.parentAdcode) !== parent) ||
      (props.admin_level != null && !['8', '9'].includes(String(props.admin_level))) ||
      (props.level != null && !['street', 'town', 'township', 'subdistrict'].includes(props.level)) ||
      codes.some(code => !/^\d{9}$/.test(code) || !code.startsWith(parent) || code !== codes[0])) {
      throw new Error(`Invalid street polygon or administrative identity for district ${parent}.`)
    }
    const expected = roster?.find(street => street.name === name)
    if (roster && (!expected || (codes.length > 0 && codes[0] !== expected.code))) {
      throw new Error(`Street ${name ?? '(unnamed)'} does not match the verified roster for ${parent}.`)
    }
    if (roster && ['EPSG:4326', 'WGS84', 'OGC:CRS84'].includes(result.crs)) {
      const polygons = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates
      if (polygons.some(polygon => polygon.some(ring => ring.some(([longitude, latitude]) =>
        longitude < districtBounds[0] || longitude > districtBounds[2] || latitude < districtBounds[1] || latitude > districtBounds[3],
      )))) throw new Error(`Street coordinates are outside the verified extent for ${parent}.`)
    }
    if (!codes.length && !spatiallyMatched && !(String(props.parentAdcode) === parent && (expected || props.level === 'street'))) {
      throw new Error(`Cannot verify street parent ${parent}; supply a child adcode or an explicit parent and street level.`)
    }
    const identity = expected?.code ?? codes[0] ?? name
    if (!identity || seen.has(identity)) throw new Error(`Missing or duplicate street identity for ${parent}.`)
    seen.add(identity)
  }
  if (!seen.size || (roster && seen.size !== roster.length)) {
    throw new Error(`Incomplete street coverage for ${parent}: ${seen.size}${roster ? ` of ${roster.length}` : ''} streets.`)
  }
  return result
}
