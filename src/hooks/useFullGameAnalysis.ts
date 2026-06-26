import { useEffect } from 'react'
import { getGame, useGameStore } from '../store/gameStore'
import { useEngineStore } from '../store/engineStore'
import { useSettingsStore } from '../store/settingsStore'
import { useWorkspaceStore } from '../store/workspaceStore'
import {
  evaluateFen,
  isSearchCancellation,
  stopSearch,
} from '../engine/stockfishWorker'
import { classifyMove, normalizeScore } from '../engine/evaluation'
import { positionFens } from '../lib/chess'
import { usePageVisible } from './usePageVisible'
import type { Color, Score } from '../types'

/** Depth for the whole-game pass — shallower than live analysis so a full game
 *  evaluates in a few seconds. */
const BATCH_DEPTH = 8
const BATCH_TIMEOUT_MS = 5_000
const MAX_BATCH_POSITIONS = 80

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0))
}

/**
 * Whenever a whole game is loaded (import / open / FEN / new game), evaluate
 * every position once so the evaluation graph + move-quality reflect the entire
 * game — not just the positions visited live. Results are cached per-FEN in the
 * active game file so reopening is instant and avoids recompute.
 */
export function useFullGameAnalysis() {
  const loadId = useGameStore((s) => s.loadId)
  const enableStockfish = useSettingsStore((s) => s.enableStockfish)
  const enableFullGameAnalysis = useSettingsStore((s) => s.enableFullGameAnalysis)
  const showEvalGraph = useSettingsStore((s) => s.showEvalGraph)
  const showMoveLabels = useSettingsStore((s) => s.showMoveLabels)
  const pageVisible = usePageVisible()

  useEffect(() => {
    if (!enableStockfish || !enableFullGameAnalysis || !pageVisible) return
    if (!showEvalGraph && !showMoveLabels) return
    const game = useGameStore.getState()
    const history = game.history
    if (history.length === 0) return

    const fens = positionFens(getGame())
    if (fens.length <= 1) return
    if (fens.length > MAX_BATCH_POSITIONS) return

    let cancelled = false
    const controller = new AbortController()
    const engine = useEngineStore.getState()
    const workspace = useWorkspaceStore.getState()
    const cache = workspace.activeGame()?.analysisSnapshots ?? {}

    const run = async () => {
      engine.startBatch(fens.length)
      const evals: (Score | null)[] = []
      const fresh: Record<string, Score> = {}

      try {
        for (let i = 0; i < fens.length; i++) {
          if (cancelled) break
          const fen = fens[i]
          let score = cache[fen]
          if (!score) {
            const raw = await evaluateFen(fen, BATCH_DEPTH, {
              owner: 'batch',
              signal: controller.signal,
              timeoutMs: BATCH_TIMEOUT_MS,
            })
            if (cancelled) break
            const side = (fen.split(' ')[1] as Color) ?? 'w'
            score = normalizeScore(raw, side) ?? { cp: 0 }
            fresh[fen] = score
          }
          evals[i] = score

          const g = useGameStore.getState()
          g.setPlyEval(i, score)
          if (i >= 1 && evals[i - 1]) {
            const moverSide = history[i - 1].color
            g.setMoveQuality(i - 1, classifyMove(evals[i - 1]!, score, moverSide))
          }
          useEngineStore.getState().tickBatch(i + 1)
          await yieldToBrowser()
        }

        if (!cancelled && Object.keys(fresh).length > 0) {
          useWorkspaceStore.getState().cacheAnalysis(fresh)
        }
      } catch (error) {
        if (!cancelled && !isSearchCancellation(error)) {
          useEngineStore
            .getState()
            .setError(error instanceof Error ? error.message : 'Full-game analysis failed.')
        }
      } finally {
        useEngineStore.getState().endBatch()
      }
    }

    void run()

    return () => {
      cancelled = true
      controller.abort()
      void stopSearch('batch')
      useEngineStore.getState().endBatch()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loadId,
    enableStockfish,
    enableFullGameAnalysis,
    showEvalGraph,
    showMoveLabels,
    pageVisible,
  ])
}
