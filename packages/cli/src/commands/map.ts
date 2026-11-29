import type { Command } from 'commander'
import { geoLibreEnvelope, runGeoLibreTool } from '../geolibreRuntime.js'

interface MapOptions {
  output: string
  title?: string
  layerName: string[]
  classify?: string
  classifyLayer?: string
  classes?: string
  colormap?: string
  scheme?: string
  legend?: string
}

export function registerMapCommand(program: Command): void {
  program
    .command('map <geojson...>')
    .description('Build an editable GeoLibre project from local WGS84 GeoJSON')
    .requiredOption('-o, --output <path>', 'New .geolibre.json path')
    .option('--title <title>', 'Project name')
    .option('--layer-name <name>', 'Repeat once per input to override file stems', collectStrings, [])
    .option('--classify <field>', 'Style a layer by a numeric property')
    .option('--classify-layer <name>', 'Required with --classify for multi-layer projects')
    .option('--classes <n>', 'Number of classes, 2-12 (default: 5)')
    .option('--colormap <name>', 'Color ramp (default: viridis)')
    .option('--scheme <name>', 'equal-interval or quantile (default: equal-interval)')
    .option('--legend <title>', 'Show a map legend with this title')
    .action(async (geojson: string | string[], opts: MapOptions) => {
      const inputs = Array.isArray(geojson) ? geojson : [geojson]
      const argv = [...inputs, '-o', opts.output]
      if (opts.title !== undefined) argv.push('--title', opts.title)
      for (const name of opts.layerName) argv.push('--layer-name', name)
      if (opts.classify !== undefined) argv.push('--classify', opts.classify)
      if (opts.classifyLayer !== undefined) argv.push('--classify-layer', opts.classifyLayer)
      if (opts.classes !== undefined) argv.push('--classes', opts.classes)
      if (opts.colormap !== undefined) argv.push('--colormap', opts.colormap)
      if (opts.scheme !== undefined) argv.push('--scheme', opts.scheme)
      if (opts.legend !== undefined) argv.push('--legend', opts.legend)
      const result = await runGeoLibreTool('map', argv)
      console.log(JSON.stringify(geoLibreEnvelope('map', result), null, 2))
    })
}

function collectStrings(value: string, previous: string[]): string[] {
  previous.push(value)
  return previous
}
