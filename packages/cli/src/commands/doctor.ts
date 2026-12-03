import { ensureCatalogLoaded, resolveCacheDir } from '@gisknife/core'
import { probeRoadnetWasmNode } from '@gisknife/roadnet/node'
import type { Command } from 'commander'
import { checkUvInstalled, probePythonEngine } from '../engineBridge.js'
import { resolveGeoLibreScript } from '../geolibreRuntime.js'

export function registerDoctorCommand(program: Command): void {
  program
    .command('doctor')
    .description('Check Node/TS core, Python engine, GeoLibre scripts, cache, and BYOK config')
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
