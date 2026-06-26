import type { InfoUpdate } from '../types'

/**
 * Pure UCI text helpers — parsers for engine output and builders for commands.
 * No Worker / side effects here so they're trivially testable.
 */

/** Parse an `info ...` line. Returns null for lines without useful data. */
export function parseInfoLine(line: string): InfoUpdate | null {
  if (!line.startsWith('info ')) return null
  // Ignore "info string ..." diagnostic lines.
  if (line.startsWith('info string')) return null

  const tokens = line.split(/\s+/)
  const out: InfoUpdate = {}

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i]
    switch (t) {
      case 'depth':
        out.depth = Number(tokens[++i])
        break
      case 'seldepth':
        out.seldepth = Number(tokens[++i])
        break
      case 'multipv':
        out.multipv = Number(tokens[++i])
        break
      case 'nodes':
        out.nodes = Number(tokens[++i])
        break
      case 'nps':
        out.nps = Number(tokens[++i])
        break
      case 'time':
        out.time = Number(tokens[++i])
        break
      case 'score': {
        const kind = tokens[++i]
        const val = Number(tokens[++i])
        if (kind === 'cp') out.scoreCp = val
        else if (kind === 'mate') out.scoreMate = val
        break
      }
      case 'pv':
        out.pv = tokens.slice(i + 1)
        i = tokens.length
        break
      default:
        break
    }
  }

  // A line with no score and no pv isn't useful to us.
  if (out.scoreCp === undefined && out.scoreMate === undefined && !out.pv) {
    return out.depth !== undefined ? out : null
  }
  return out
}

/** Parse a `bestmove e2e4 [ponder ...]` line. */
export function parseBestMove(
  line: string,
): { best?: string; ponder?: string } | null {
  if (!line.startsWith('bestmove')) return null
  const tokens = line.split(/\s+/)
  const best = tokens[1] && tokens[1] !== '(none)' ? tokens[1] : undefined
  const ponderIdx = tokens.indexOf('ponder')
  const ponder = ponderIdx >= 0 ? tokens[ponderIdx + 1] : undefined
  return { best, ponder }
}

/** Parse the engine identity from `id name Stockfish 16 ...`. */
export function parseIdName(line: string): string | null {
  if (!line.startsWith('id name')) return null
  return line.slice('id name'.length).trim() || null
}

export const cmdPosition = (fen: string) => `position fen ${fen}`

export function cmdGo(opts: { depth?: number; movetime?: number }): string {
  if (opts.movetime && opts.movetime > 0) return `go movetime ${opts.movetime}`
  if (opts.depth && opts.depth > 0) return `go depth ${opts.depth}`
  return 'go depth 18'
}

export const cmdSetOption = (name: string, value: string | number) =>
  `setoption name ${name} value ${value}`
