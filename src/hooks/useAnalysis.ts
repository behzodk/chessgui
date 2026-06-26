import { useEffect } from 'react'
import { useGameStore } from '../store/gameStore'
import { useEngineStore } from '../store/engineStore'
import { useSettingsStore } from '../store/settingsStore'
import {
  analyse,
  disposeEngine,
  getActiveSearchId,
  initEngine,
  stopSearch,
} from '../engine/stockfishWorker'
import {
  classifyMove,
  normalizeScore,
} from '../engine/evaluation'
import { parseUci, uciToSan } from '../lib/notation'
import { matchOpening } from '../lib/openings'
import { usePageVisible } from './usePageVisible'
import type { Color, EngineLine, PromotionPiece, Square } from '../types'

/**
 * Drives continuous Stockfish analysis. Runs once at the app root. On every
 * position change it (re)starts a search, streams metrics + MultiPV lines into
 * engineStore, records per-ply eval + move quality, updates the opening name,
 * and — only when auto-move is enabled — plays the engine's move.
 */
export function useAnalysis() {
  const fen = useGameStore((s) => s.fen)
  const isGameOver = useGameStore((s) => s.status.isGameOver)
  const mode = useGameStore((s) => s.mode)
  const editing = useGameStore((s) => s.editing)
  const pageVisible = usePageVisible()

  const depth = useSettingsStore((s) => s.depth)
  const movetime = useSettingsStore((s) => s.movetime)
  const multipv = useSettingsStore((s) => s.multipv)
  const autoMove = useSettingsStore((s) => s.autoMove)
  const autoMoveColor = useSettingsStore((s) => s.autoMoveColor)
  const enableStockfish = useSettingsStore((s) => s.enableStockfish)
  // While a whole-game analysis pass owns the engine, the live loop yields.
  const batchRunning = useEngineStore((s) => s.batch?.running ?? false)

  // One-time engine init.
  useEffect(() => {
    if (!enableStockfish) {
      disposeEngine()
      useEngineStore.getState().clear()
      useEngineStore.getState().setStatus('idle')
      return
    }
    let alive = true
    useEngineStore.getState().setLoading()
    initEngine()
      .then((info) => {
        if (alive) useEngineStore.getState().setReady(info)
      })
      .catch((error) => {
        if (!alive) return
        useEngineStore
          .getState()
          .setError(error instanceof Error ? error.message : 'Stockfish failed to start.')
      })
    return () => {
      alive = false
    }
  }, [enableStockfish])

  // Opening name follows the move list.
  useEffect(() => {
    const sans = useGameStore.getState().history.map((m) => m.san)
    useGameStore.getState().setOpeningName(matchOpening(sans)?.name ?? null)
  }, [fen])

  // Main analysis loop.
  useEffect(() => {
    const engine = useEngineStore.getState()

    if (!enableStockfish || isGameOver || editing || !pageVisible) {
      if (!pageVisible) void stopSearch('live')
      engine.clear()
      return
    }
    // Yield the engine to the whole-game analysis pass; resume when it ends.
    if (batchRunning) return

    const sideToMove = (fen.split(' ')[1] as Color) ?? 'w'
    const ply = useGameStore.getState().history.length
    const linesMap = new Map<
      number,
      { raw: { scoreCp?: number; scoreMate?: number }; pv: string[] }
    >()
    const metrics = { depth: 0, seldepth: 0, nodes: 0, nps: 0 }
    let flushTimer: number | undefined

    const flush = () => {
      const lines: EngineLine[] = [...linesMap.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([mpv, d]) => {
          const score = normalizeScore(d.raw, sideToMove)
          const parsed = parseUci(d.pv[0] ?? '')
          return {
            multipv: mpv,
            score: score ?? { cp: 0 },
            pv: d.pv,
            firstMoveSan: uciToSan(fen, d.pv[0] ?? '') ?? '',
            from: parsed?.from as Square,
            to: parsed?.to as Square,
          }
        })
        .filter((l) => l.from && l.to)

      const top = lines.find((l) => l.multipv === 1) ?? lines[0]
      engine.update({
        depth: metrics.depth,
        seldepth: metrics.seldepth,
        nodes: metrics.nodes,
        nps: metrics.nps,
        score: top ? top.score : null,
        bestMove: top ? top.pv[0] : null,
        lines,
      })

      // Record this position's eval + the quality of the move that reached it.
      // Done on every flush (not just settle) so quality is available even when
      // a deep search is interrupted by the next move.
      if (top) {
        const g = useGameStore.getState()
        const existing = g.plyEvals[ply]
        const changed =
          !existing ||
          existing.cp !== top.score.cp ||
          existing.mate !== top.score.mate
        if (changed) g.setPlyEval(ply, top.score)
        const prev = g.plyEvals[ply - 1]
        if (ply >= 1 && prev) {
          const side = g.history[ply - 1].color
          const label = classifyMove(prev, top.score, side)
          if (g.moveQuality[ply - 1] !== label) g.setMoveQuality(ply - 1, label)
        }
      }
    }

    const onSettle = (best: string | null, meta: { searchId: number; fen: string }) => {
      flush()
      engine.setAnalysing(false)

      // Auto-move only when explicitly enabled, in analysis mode, for the
      // configured side(s). Default behaviour (autoMove=false) never plays.
      if (
        mode === 'analysis' &&
        autoMove &&
        best &&
        getActiveSearchId() === meta.searchId &&
        useGameStore.getState().fen === meta.fen
      ) {
        const live = useGameStore.getState()
        if (!live.status.isGameOver) {
          const turn = live.status.turn
          if (autoMoveColor === 'both' || autoMoveColor === turn) {
            const p = parseUci(best)
            if (p) {
              live.applyEngineMove(
                p.from,
                p.to,
                p.promotion as PromotionPiece | undefined,
              )
            }
          }
        }
      }
    }

    const delay = useSettingsStore.getState().analysisDelayMs
    const startTimer = window.setTimeout(() => {
      engine.setAnalysing(true)
      analyse(
        fen,
        { depth, movetime, multipv, owner: 'live' },
        {
          onInfo: (info) => {
            if (info.depth !== undefined) metrics.depth = info.depth
            if (info.seldepth !== undefined) metrics.seldepth = info.seldepth
            if (info.nodes !== undefined) metrics.nodes = info.nodes
            if (info.nps !== undefined) metrics.nps = info.nps
            if (
              info.pv &&
              (info.scoreCp !== undefined || info.scoreMate !== undefined)
            ) {
              linesMap.set(info.multipv ?? 1, {
                raw: { scoreCp: info.scoreCp, scoreMate: info.scoreMate },
                pv: info.pv,
              })
            }
          },
          onBestMove: onSettle,
        },
      ).catch((error) => {
        engine.setError(error instanceof Error ? error.message : 'Stockfish analysis failed.')
      })
      flushTimer = window.setInterval(flush, 130)
    }, delay)

    return () => {
      window.clearTimeout(startTimer)
      if (flushTimer) window.clearInterval(flushTimer)
      void stopSearch('live')
    }
  }, [
    fen,
    isGameOver,
    depth,
    movetime,
    multipv,
    autoMove,
    autoMoveColor,
    mode,
    enableStockfish,
    batchRunning,
    editing,
    pageVisible,
  ])
}
