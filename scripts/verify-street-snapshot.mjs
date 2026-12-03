import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../packages/cli/dist/index.js', import.meta.url))
const work = process.argv[2] ? path.resolve(process.argv[2]) : mkdtempSync(path.join(tmpdir(), 'gisknife-streets-'))
mkdirSync(work, { recursive: true })
assert.equal(readdirSync(work).length, 0, 'Use an empty evidence directory')
const allowSnapshotHosts = `
  const request = globalThis.fetch;
  const allowed = new Set(['overturemaps-us-west-2.s3.us-west-2.amazonaws.com', 'overturemapswestus2.blob.core.windows.net']);
  globalThis.fetch = async (input, init) => {
    const host = new URL(input).host;
    if (!allowed.has(host)) { console.error('BLOCKED', host); throw new Error('Blocked provider: ' + host); }
    console.error('RANGE', host, new Headers(init?.headers).get('range'));
    return request(input, init);
  };
`
const run = (place, ...args) => spawnSync(process.execPath, [
  '--import', `data:text/javascript,${encodeURIComponent(allowSnapshotHosts)}`, cli, 'fetch', 'boundary', place, '--level', 'street', ...args,
], { cwd: work, encoding: 'utf8', env: { ...process.env, GISKNIFE_INDEX_URL: '', AMAP_KEY: '', GISKNIFE_CACHE_DIR: path.join(work, 'empty-cache') } })

const out = path.join(work, 'nanshan-streets.geojson')
const result = run('深圳市南山区', '--no-cache', '-o', out)
writeFileSync(path.join(work, 'requests.log'), result.stderr)
assert.equal(result.status, 0, result.stderr)
assert.doesNotMatch(result.stderr, /BLOCKED/)
assert.match(result.stderr, /RANGE .* bytes=/)
const envelope = JSON.parse(result.stdout)
const collection = JSON.parse(readFileSync(out, 'utf8'))
assert.equal(envelope.source, 'overture-division-area')
assert.equal(envelope.crs, 'EPSG:4326')
assert.equal(envelope.provenance.license, 'ODbL-1.0')
assert.equal(envelope.featureCount, 8)
assert.deepEqual(collection.provenance, envelope.provenance)
assert.deepEqual(collection.features.map(feature => feature.properties.name).sort(), ['南头街道', '南山街道', '沙河街道', '蛇口街道', '招商街道', '粤海街道', '桃源街道', '西丽街道'].sort())
assert.equal(new Set(collection.features.map(feature => feature.properties.adcode)).size, 8)
assert.ok(collection.features.every(feature => /^440305\d{3}$/.test(feature.properties.adcode) && ['Polygon', 'MultiPolygon'].includes(feature.geometry.type)))
assert.ok(envelope.bbox[0] > 113.77 && envelope.bbox[0] < 113.80 && envelope.bbox[2] > 114.0 && envelope.bbox[2] < 114.03)
assert.ok(envelope.bbox[1] > 22.39 && envelope.bbox[1] < 22.42 && envelope.bbox[3] > 22.64 && envelope.bbox[3] < 22.67)
const missingPath = path.join(work, 'must-not-exist.geojson')
const missing = run('深圳盐田区', '--source', 'overture', '-o', missingPath)
assert.equal(missing.status, 1, missing.stderr)
assert.match(missing.stderr, /No verified street coverage.*440308/)
assert.doesNotMatch(missing.stderr, /BLOCKED|RANGE/)
assert.ok(!existsSync(missingPath))
assert.ok(!existsSync(path.join(work, 'empty-cache')))
writeFileSync(path.join(work, 'receipt.json'), result.stdout)
console.log(`PASS: eight Nanshan streets, ${envelope.provenance.version}; no cache or live GIS services; uncovered district rejected. Evidence: ${work}`)
