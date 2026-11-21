import fs from 'node:fs'
import path from 'node:path'

function normalizeFsPath(target: string): string {
  const resolved = path.resolve(target)
  let canonical = resolved
  try {
    canonical = fs.realpathSync.native(resolved)
  } catch {
    try {
      canonical = path.join(
        fs.realpathSync.native(path.dirname(resolved)),
        path.basename(resolved),
      )
    } catch {
      canonical = resolved
    }
  }
  return process.platform === 'win32' ? canonical.toLowerCase() : canonical
}

export function assertDistinctOutput(input: string, output: string): void {
  const source = fs.statSync(input, { bigint: true })
  const target = fs.statSync(output, { throwIfNoEntry: false, bigint: true })
  if (
    normalizeFsPath(input) === normalizeFsPath(output) ||
    (target && source.ino !== 0n && source.dev === target.dev && source.ino === target.ino)
  ) {
    throw new Error('Output would overwrite the input. Choose a separate output file.')
  }
}

export function crsOutputPath(input: string, crs: string, extension: string): string {
  const { dir, name } = path.parse(input)
  return path.join(dir, `${name}_${crs.replace(/[^a-zA-Z0-9_-]/g, '_')}.${extension}`)
}

export function coordinateNumber(value: string | undefined): number {
  return value?.trim() ? Number(value) : NaN
}
