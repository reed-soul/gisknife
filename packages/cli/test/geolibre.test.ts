import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { geoLibreEnvelope, resolveGeoLibreScript } from '../src/geolibreRuntime.js'

const repoRoot = path.resolve(__dirname, '../../..')

describe('GeoLibre CLI runtime', () => {
  it('keeps the Skill as CLI routing, not a second runtime', () => {
    const skill = fs.readFileSync(path.join(repoRoot, 'skills/gisknife/SKILL.md'), 'utf8')
    const geolibre = fs.readFileSync(path.join(repoRoot, 'skills/gisknife/references/geolibre.md'), 'utf8')
    expect(skill).toMatch(/## Install Contract/)
    expect(skill).toMatch(/gisknife map/)
    expect(skill).toMatch(/gisknife terrain/)
    expect(skill).not.toMatch(/SKILL_DIR/)
    expect(skill).not.toMatch(/scripts\/geolibre_/)
    expect(geolibre).toMatch(/gisknife map /)
    expect(geolibre).toMatch(/gisknife terrain /)
    expect(geolibre).not.toMatch(/SKILL_DIR/)
  })

  it('ships map and terrain scripts next to the compiled CLI', () => {
    for (const tool of ['map', 'terrain'] as const) {
      const script = resolveGeoLibreScript(tool)
      expect(path.basename(script)).toBe(`geolibre_${tool}.py`)
      expect(fs.existsSync(script)).toBe(true)
    }
  })

  it('normalizes script JSON into the CLI envelope', () => {
    expect(geoLibreEnvelope('map', { ok: true, outputPath: '/tmp/a.geolibre.json', featureCount: 2 })).toMatchObject({
      ok: true,
      status: 'completed',
      command: 'map',
      engine: 'geolibre',
      featureCount: 2,
    })
  })
})
