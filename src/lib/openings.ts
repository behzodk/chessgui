/**
 * Compact bundled opening book. Each entry maps a SAN move sequence (space
 * separated) to an ECO code + name. We match by the LONGEST prefix of the game's
 * SAN history, so deeper transpositions resolve to the most specific name.
 *
 * This is a curated subset (common lines) — enough to name most games' openings
 * without shipping a multi-megabyte ECO database.
 */
interface Opening {
  eco: string
  name: string
  moves: string // space-separated SAN
}

const OPENINGS: Opening[] = [
  { eco: 'A00', name: "King's Pawn", moves: 'e4' },
  { eco: 'A40', name: "Queen's Pawn", moves: 'd4' },
  { eco: 'A04', name: 'Réti Opening', moves: 'Nf3' },
  { eco: 'A10', name: 'English Opening', moves: 'c4' },
  { eco: 'B20', name: 'Sicilian Defense', moves: 'e4 c5' },
  { eco: 'B27', name: 'Sicilian, Accelerated Dragon setup', moves: 'e4 c5 Nf3 g6' },
  { eco: 'B21', name: 'Sicilian, Smith-Morra Gambit', moves: 'e4 c5 d4' },
  { eco: 'B23', name: 'Sicilian, Closed', moves: 'e4 c5 Nc3' },
  { eco: 'B50', name: 'Sicilian Defense', moves: 'e4 c5 Nf3' },
  { eco: 'B30', name: 'Sicilian, Rossolimo', moves: 'e4 c5 Nf3 Nc6 Bb5' },
  { eco: 'B90', name: 'Sicilian, Najdorf', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' },
  { eco: 'C00', name: 'French Defense', moves: 'e4 e6' },
  { eco: 'C02', name: 'French, Advance', moves: 'e4 e6 d4 d5 e5' },
  { eco: 'C10', name: 'French, Paulsen', moves: 'e4 e6 d4 d5 Nc3' },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: 'e4 c6' },
  { eco: 'B12', name: 'Caro-Kann, Advance', moves: 'e4 c6 d4 d5 e5' },
  { eco: 'B01', name: 'Scandinavian Defense', moves: 'e4 d5' },
  { eco: 'B07', name: 'Pirc Defense', moves: 'e4 d6 d4 Nf6 Nc3 g6' },
  { eco: 'B00', name: 'Modern Defense', moves: 'e4 g6' },
  { eco: 'C20', name: "King's Pawn Game", moves: 'e4 e5' },
  { eco: 'C40', name: "King's Knight Opening", moves: 'e4 e5 Nf3' },
  { eco: 'C44', name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4' },
  { eco: 'C45', name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4' },
  { eco: 'C50', name: 'Italian Game', moves: 'e4 e5 Nf3 Nc6 Bc4' },
  { eco: 'C50', name: 'Italian, Giuoco Piano', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5' },
  { eco: 'C55', name: 'Italian, Two Knights', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
  { eco: 'C60', name: 'Ruy López', moves: 'e4 e5 Nf3 Nc6 Bb5' },
  { eco: 'C65', name: 'Ruy López, Berlin', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
  { eco: 'C68', name: 'Ruy López, Exchange', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6' },
  { eco: 'C84', name: 'Ruy López, Closed', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7' },
  { eco: 'C46', name: 'Three Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3' },
  { eco: 'C47', name: 'Four Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6' },
  { eco: 'C25', name: 'Vienna Game', moves: 'e4 e5 Nc3' },
  { eco: 'C30', name: "King's Gambit", moves: 'e4 e5 f4' },
  { eco: 'C23', name: "Bishop's Opening", moves: 'e4 e5 Bc4' },
  { eco: 'D06', name: "Queen's Gambit", moves: 'd4 d5 c4' },
  { eco: 'D20', name: "Queen's Gambit Accepted", moves: 'd4 d5 c4 dxc4' },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: 'd4 d5 c4 e6' },
  { eco: 'D10', name: 'Slav Defense', moves: 'd4 d5 c4 c6' },
  { eco: 'D43', name: 'Semi-Slav Defense', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6' },
  { eco: 'E00', name: 'Catalan Opening', moves: 'd4 Nf6 c4 e6 g3' },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  { eco: 'E60', name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6' },
  { eco: 'E12', name: "Queen's Indian Defense", moves: 'd4 Nf6 c4 e6 Nf3 b6' },
  { eco: 'D70', name: 'Grünfeld Defense', moves: 'd4 Nf6 c4 g6 Nc3 d5' },
  { eco: 'A45', name: 'Trompowsky Attack', moves: 'd4 Nf6 Bg5' },
  { eco: 'A80', name: 'Dutch Defense', moves: 'd4 f5' },
  { eco: 'A15', name: 'English, Anglo-Indian', moves: 'c4 Nf6' },
  { eco: 'B06', name: 'Robatsch / Modern', moves: 'd4 g6' },
]

// Pre-sort by descending move length so the first prefix match is the longest.
const SORTED = [...OPENINGS].sort(
  (a, b) => b.moves.split(' ').length - a.moves.split(' ').length,
)

/** Find the most specific opening whose move sequence prefixes the game. */
export function matchOpening(
  sanHistory: string[],
): { eco: string; name: string } | null {
  if (sanHistory.length === 0) return null
  const played = sanHistory.join(' ')
  for (const o of SORTED) {
    if (played === o.moves || played.startsWith(o.moves + ' ')) {
      return { eco: o.eco, name: o.name }
    }
  }
  return null
}
