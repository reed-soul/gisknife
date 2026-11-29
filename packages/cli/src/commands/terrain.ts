import type { Command } from 'commander'
import { geoLibreEnvelope, runGeoLibreTool } from '../geolibreRuntime.js'

const OPERATIONS = ['slope', 'aspect', 'hillshade'] as const
type TerrainOperation = (typeof OPERATIONS)[number]

interface TerrainOptions {
  output: string
  zFactor?: string
}

export function registerTerrainCommand(program: Command): void {
  program
    .command('terrain <operation> <dem>')
    .description('Derive slope, aspect, or hillshade GeoTIFF from a local projected DEM')
    .requiredOption('-o, --output <path>', 'New .tif or .tiff path')
    .option('--z-factor <n>', 'Multiplier to convert elevation units to metres')
    .action(async (operation: string, dem: string, opts: TerrainOptions) => {
      if (!OPERATIONS.includes(operation as TerrainOperation)) {
        throw new Error('Choose slope, aspect, or hillshade')
      }
      const argv = [operation, dem, '-o', opts.output]
      if (opts.zFactor !== undefined) argv.push('--z-factor', opts.zFactor)
      const result = await runGeoLibreTool('terrain', argv)
      console.log(JSON.stringify(geoLibreEnvelope('terrain', result), null, 2))
    })
}
