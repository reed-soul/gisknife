import { decompress } from 'fzstd'
import { parquetReadObjects, type AsyncBuffer } from 'hyparquet'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import type { ProviderConfig } from '../../types.js'
import { isStreetPolygon, nanshanSnapshot } from '../streetCoverage.js'
import { COMPLIANCE_NOTES, type FetchedBoundary } from './types.js'

const { streets, version, parent, rosterUrl } = nanshanSnapshot
const shard = `release/${version}/theme=divisions/type=division_area/part-00006-957354d9-b4b7-5ab2-ac20-d03cefe8e801-c000.zstd.parquet`
const stores = ['https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com', 'https://overturemapswestus2.blob.core.windows.net']
const byteLength = 681091968
const catalogUrl = `https://stac.overturemaps.org/${version}/divisions/division_area/00006/00006.json`

function rangeFile(url: string, fetchImpl: typeof fetch, signal: AbortSignal): AsyncBuffer {
  return {
    byteLength,
    async slice(start, end = byteLength) {
      if (start === end) return new ArrayBuffer(0)
      if (start < 0 || end > byteLength || start >= end || end - start > 16 * 1024 * 1024) throw new Error('Unexpected GeoParquet range')
      const range = `${start}-${end - 1}`
      const response = await fetchImpl(url, { headers: { Range: `bytes=${range}` }, signal })
      if (response.status !== 206 || response.headers.get('content-range') !== `bytes ${range}/${byteLength}`) {
        await response.body?.cancel()
        throw new Error(`Expected a partial GeoParquet response from ${new URL(url).host} (HTTP ${response.status}).`)
      }
      const buffer = await response.arrayBuffer()
      if (buffer.byteLength !== end - start) throw new Error('Truncated GeoParquet range')
      return buffer
    },
  }
}

async function readSnapshot(url: string, fetchImpl: typeof fetch): Promise<FetchedBoundary> {
  const file = rangeFile(url, fetchImpl, AbortSignal.timeout(60_000))
  const rows = await parquetReadObjects({
    file, rowStart: 117459, rowEnd: 119075, columns: ['id', 'geometry', 'names', 'sources'],
    filter: { id: { $in: streets.map(street => street.id) } }, useOffsetIndex: true,
    compressors: { ZSTD: (input, length) => decompress(input, new Uint8Array(length)) },
  })
  if (rows.length !== streets.length) throw new Error(`Incomplete Overture snapshot: ${rows.length} of ${streets.length} features.`)
  const features: Feature<Polygon | MultiPolygon>[] = streets.map(street => {
    const row = rows.find(candidate => candidate.id === street.id)
    const origin = row?.sources?.find((source: { dataset?: string }) => source.dataset === 'OpenStreetMap')
    if (row?.names?.primary !== street.name || !isStreetPolygon(row.geometry) || origin?.license !== 'ODbL-1.0' ||
      !new RegExp(`^r${street.relation}@\\d+$`).test(origin.record_id)) {
      throw new Error(`Unexpected Overture identity, geometry or license for ${street.name}.`)
    }
    return { type: 'Feature', id: street.id, geometry: row.geometry, properties: {
      name: street.name, adcode: street.code, parentAdcode: parent, level: 'street', osm_id: street.relation, osm_record: origin.record_id,
    } }
  })
  return {
    geojson: { type: 'FeatureCollection', features }, source: 'overture-division-area', crs: 'EPSG:4326',
    provenance: { version, url: catalogUrl, license: 'ODbL-1.0', attribution: 'Overture Maps Foundation; © OpenStreetMap contributors', rosterUrl },
    complianceNote: `${COMPLIANCE_NOTES.osm} Geometry from Overture Maps, not an official boundary survey.`, warnings: [],
  }
}

export async function fetchOvertureStreets(adcode: string, config: ProviderConfig): Promise<FetchedBoundary | null> {
  if (adcode !== parent) return null
  const errors: string[] = []
  for (const store of stores) {
    try {
      return await readSnapshot(`${store}/${shard}`, config.fetchImpl ?? fetch)
    } catch (err) {
      errors.push(`${new URL(store).host}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
  throw new Error(`Overture ${version}: ${errors.join('; ')}`)
}
