import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { checkUvInstalled } from './engineBridge.js'

export type GeoLibreTool = 'map' | 'terrain'

export function resolveGeoLibreScript(tool: GeoLibreTool): string {
  const script = fileURLToPath(new URL(`../scripts/geolibre_${tool}.py`, import.meta.url))
  if (!fs.existsSync(script)) {
    throw new Error(
      `GeoLibre ${tool} script is missing from the gisknife CLI package (${script}). Reinstall gisknife.`,
    )
  }
  return script
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    return null
  }
  return null
}

export function geoLibreEnvelope(
  tool: GeoLibreTool,
  result: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...result,
    ok: true,
    status: 'completed',
    command: tool,
    engine: 'geolibre',
  }
}

export async function runGeoLibreTool(
  tool: GeoLibreTool,
  argv: string[],
  options: { timeoutMs?: number } = {},
): Promise<Record<string, unknown>> {
  const uv = checkUvInstalled()
  if (!uv.installed) {
    throw new Error(
      `uv is not installed or not in PATH. Install uv (https://docs.astral.sh/uv/) to run gisknife ${tool}.`,
    )
  }

  const script = resolveGeoLibreScript(tool)
  const timeoutMs = options.timeoutMs ?? 600_000

  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const child = spawn(
      'uv',
      ['run', '--quiet', '--no-project', '--python', '3.12', '--script', script, ...argv],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env },
      },
    )

    let stdout = ''
    let stderr = ''
    let finished = false

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true
        child.kill('SIGTERM')
        reject(new Error(`gisknife ${tool} timed out after ${timeoutMs} ms`))
      }
    }, timeoutMs)

    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      stdout += chunk
    })
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk
    })

    child.on('error', err => {
      if (!finished) {
        finished = true
        clearTimeout(timer)
        reject(err)
      }
    })

    child.on('close', code => {
      if (finished) return
      finished = true
      clearTimeout(timer)

      const fromStdout = parseJsonObject(stdout)
      if (code === 0 && fromStdout && fromStdout.ok !== false) {
        resolve(fromStdout)
        return
      }

      const fromStderr = parseJsonObject(stderr)
      const detail =
        (fromStderr && typeof fromStderr.error === 'string' && fromStderr.error) ||
        (fromStdout && typeof fromStdout.error === 'string' && fromStdout.error) ||
        stderr.trim() ||
        stdout.trim() ||
        'no output'
      reject(new Error(detail))
    })
  })
}
