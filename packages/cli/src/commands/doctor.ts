import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { ensureCatalogLoaded, resolveCacheDir } from '@gisknife/core'
import { probeRoadnetWasmNode } from '@gisknife/roadnet/node'
import type { Command } from 'commander'
import { checkUvInstalled, probePythonEngine } from '../engineBridge.js'
import { resolveGeoLibreScript } from '../geolibreRuntime.js'

interface ExternalToolProbe {
  available: boolean
  command?: string
  version?: string
}

function probeBinary(candidates: string[], args: string[]): ExternalToolProbe {
  for (const bin of candidates) {
    if (bin.includes('/') || bin.includes('\\')) {
      if (!fs.existsSync(bin)) continue
    }
    const res = spawnSync(bin, args, { encoding: 'utf8', timeout: 4_000 })
    if (!res.error && res.status === 0) {
      const line = (res.stdout || res.stderr).trim().split(/\r?\n/)[0]?.trim()
      return { available: true, command: bin, version: line || undefined }
    }
  }
  return { available: false }
}

function probeQgisProcess(): ExternalToolProbe {
  const candidates = ['qgis_process']
  if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/QGIS.app/Contents/MacOS/bin/qgis_process',
      '/Applications/QGIS-LTR.app/Contents/MacOS/bin/qgis_process',
    )
  } else if (process.platform === 'win32') {
    candidates.push(
      'C:\\OSGeo4W\\bin\\qgis_process-qgis.bat',
      'C:\\OSGeo4W\\bin\\qgis_process-qgis-ltr.bat',
      'C:\\Program Files\\QGIS 3.40\\bin\\qgis_process-qgis.bat',
    )
  }
  return probeBinary(candidates, ['--version'])
}

export function registerDoctorCommand(program: Command): void {
  program
    .command('doctor')
    .description('Check Node/TS core, Python engine, GeoLibre scripts, external GIS tools (QGIS/GDAL), cache, and BYOK config')
    .action(async () => {
      const catalog = ensureCatalogLoaded()
      const py = await probePythonEngine()
      const uv = checkUvInstalled()
      const report = {
        ok: true,
        command: 'doctor',
        nodeVersion: process.version,
        tsCore: {
          available: true,
          epsgCount: catalog.size,
        },
        pythonEngine: py,
        geolibre: {
          uvInstalled: uv.installed,
          uvVersion: uv.version,
          mapScript: tryScript('map'),
          terrainScript: tryScript('terrain'),
        },
        externalTools: {
          qgisProcess: probeQgisProcess(),
          gdalinfo: probeBinary(['gdalinfo'], ['--version']),
          ogr2ogr: probeBinary(['ogr2ogr'], ['--version']),
        },
        roadnetWasm: probeRoadnetWasmNode(),
        cacheDir: resolveCacheDir(),
        env: {
          GISKNIFE_INDEX_URL: Boolean(process.env.GISKNIFE_INDEX_URL),
          TIANDITU_TOKEN: Boolean(process.env.TIANDITU_TOKEN),
          AMAP_KEY: Boolean(process.env.AMAP_KEY),
        },
      }
      console.log(JSON.stringify(report, null, 2))
    })
}

function tryScript(tool: 'map' | 'terrain'): string | { error: string } {
  try {
    return resolveGeoLibreScript(tool)
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) }
  }
}
