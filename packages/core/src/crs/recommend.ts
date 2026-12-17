import { getCrsEntry, normalizeCrsCode } from './catalog.js'

export interface MeasurementCrsCheck {
  crs: string
  name?: string
  fitForMeasurement: boolean
  severity: 'ok' | 'warning' | 'error'
  units?: 'degrees' | 'meters' | 'feet' | 'unknown'
  reason: string
}

export interface CrsRecommendation {
  lon: number
  lat: number
  primary: {
    code: string
    name: string
    reason: string
  }
  utm: {
    code: string
    zone?: number
    hemisphere: 'N' | 'S' | 'polar'
    name: string
  }
  chinaCgcs2000?: {
    zone: number
    centralMeridian: number
    noZoneEpsg: string
    withZoneEpsg: string
    note: string
  }
  measurementCheck?: MeasurementCrsCheck
}

export function checkMeasurementCrs(codeOrAlias: string): MeasurementCrsCheck {
  const canonical = normalizeCrsCode(codeOrAlias)
  const entry = getCrsEntry(canonical)

  if (canonical === 'GCJ02' || canonical === 'BD09' || entry?.kind === 'china-encrypted') {
    return {
      crs: canonical,
      name: entry?.name,
      fitForMeasurement: false,
      severity: 'error',
      units: 'degrees',
      reason: `${canonical} is an encrypted geographic coordinate system in degrees with non-linear offsets. Convert to WGS84/CGCS2000 and reproject to a metric projected CRS before measuring or buffering.`,
    }
  }

  if (canonical === 'EPSG:4326' || canonical === 'EPSG:4490' || entry?.kind === 'geographic') {
    return {
      crs: canonical,
      name: entry?.name,
      fitForMeasurement: false,
      severity: 'error',
      units: 'degrees',
      reason: `${canonical} is a geographic CRS in degrees. Distances, areas, buffers, and DEM slopes computed directly in degrees are invalid; reproject to a projected CRS in meters first.`,
    }
  }

  if (canonical === 'EPSG:3857') {
    return {
      crs: canonical,
      name: entry?.name ?? 'WGS 84 / Pseudo-Mercator',
      fitForMeasurement: false,
      severity: 'error',
      units: 'meters',
      reason: 'EPSG:3857 (Web Mercator) severely exaggerates distance and area away from the equator. Use a local UTM or national projected CRS for measurements and buffering.',
    }
  }

  if (entry?.kind === 'projected') {
    const def = entry.proj4def ?? ''
    if (/\+units=(us-ft|ft)\b/.test(def)) {
      return {
        crs: canonical,
        name: entry.name,
        fitForMeasurement: true,
        severity: 'warning',
        units: 'feet',
        reason: `${canonical} is a projected CRS in feet (not meters). Convert distances/areas explicitly or reproject to a metric CRS.`,
      }
    }
    return {
      crs: canonical,
      name: entry.name,
      fitForMeasurement: true,
      severity: 'ok',
      units: 'meters',
      reason: `${canonical} is a projected metric CRS suitable for local measurements and buffering.`,
    }
  }

  return {
    crs: canonical,
    fitForMeasurement: false,
    severity: 'warning',
    units: 'unknown',
    reason: `CRS '${canonical}' was not found in the local EPSG catalog. Verify its units and distortion before measuring.`,
  }
}

export function recommendMetricCrs(
  lon: number,
  lat: number,
  options: { checkCrs?: string } = {},
): CrsRecommendation {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90) {
    throw new Error(`Invalid WGS84 lon/lat coordinates: (${lon}, ${lat}). Expected lon in [-180, 180], lat in [-90, 90].`)
  }

  let utm: CrsRecommendation['utm']
  if (lat > 84) {
    utm = {
      code: 'EPSG:3413',
      hemisphere: 'polar',
      name: 'WGS 84 / NSIDC Sea Ice Polar Stereographic North',
    }
  } else if (lat < -80) {
    utm = {
      code: 'EPSG:3031',
      hemisphere: 'polar',
      name: 'WGS 84 / Antarctic Polar Stereographic',
    }
  } else {
    let zone = Math.min(60, Math.max(1, Math.floor((lon + 180) / 6) + 1))
    if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) {
      zone = 32
    } else if (lat >= 72 && lat < 84) {
      if (lon >= 0 && lon < 9) zone = 31
      else if (lon >= 9 && lon < 21) zone = 33
      else if (lon >= 21 && lon < 33) zone = 35
      else if (lon >= 33 && lon < 42) zone = 37
    }
    const north = lat >= 0
    const code = `EPSG:${(north ? 32600 : 32700) + zone}`
    utm = {
      code,
      zone,
      hemisphere: north ? 'N' : 'S',
      name: `WGS 84 / UTM zone ${zone}${north ? 'N' : 'S'}`,
    }
  }

  let chinaCgcs2000: CrsRecommendation['chinaCgcs2000']
  if (lon >= 73.5 && lon <= 136.5 && lat >= 3 && lat <= 54) {
    const zone = Math.min(45, Math.max(25, Math.round(lon / 3)))
    const centralMeridian = zone * 3
    const withZoneEpsg = `EPSG:${4513 + (zone - 25)}`
    const noZoneEpsg = `EPSG:${4534 + (zone - 25)}`
    chinaCgcs2000 = {
      zone,
      centralMeridian,
      noZoneEpsg,
      withZoneEpsg,
      note: `Inside China longitude/latitude envelope: use ${noZoneEpsg} (no zone prefix, 6-digit Easting ~500000) or ${withZoneEpsg} (with zone prefix ${zone}, 8-digit Easting ~${zone}500000) for CGCS2000 surveying deliverables.`,
    }
  }

  const primary = {
    code: utm.code,
    name: utm.name,
    reason: chinaCgcs2000
      ? `Global metric default (${utm.name}); for Chinese national/surveying deliverables, prefer ${chinaCgcs2000.noZoneEpsg} or ${chinaCgcs2000.withZoneEpsg}.`
      : `Best local metric projection for (${lon.toFixed(4)}, ${lat.toFixed(4)}).`,
  }

  const result: CrsRecommendation = {
    lon,
    lat,
    primary,
    utm,
  }
  if (chinaCgcs2000) {
    result.chinaCgcs2000 = chinaCgcs2000
  }
  if (options.checkCrs) {
    result.measurementCheck = checkMeasurementCrs(options.checkCrs)
  }
  return result
}
