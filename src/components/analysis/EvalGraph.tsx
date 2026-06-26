import { useMemo, useRef, useState } from 'react'
import { useGameStore } from '../../store/gameStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useEngineStore } from '../../store/engineStore'
import { evalToBarPercent, formatEval } from '../../engine/evaluation'
import {
  buildEvaluatedSegments,
  buildMoveAxisLabels,
  EVAL_GRAPH_H as H,
  EVAL_GRAPH_W as W,
  type EvalGraphPoint,
} from '../../lib/evalGraph'
import type { Score } from '../../types'

const CLAMP_PAWNS = 10 // linear axis range: ±10 pawns

/** White-advantage percentage (0–100) for a score, linear or win-probability. */
function toPercent(score: Score, linear: boolean): number {
  if (!linear) return evalToBarPercent(score)
  let pawns: number
  if (score.mate !== undefined) {
    pawns = score.mate > 0 ? CLAMP_PAWNS : score.mate < 0 ? -CLAMP_PAWNS : 0
  } else {
    pawns = Math.max(-CLAMP_PAWNS, Math.min(CLAMP_PAWNS, (score.cp ?? 0) / 100))
  }
  return Math.max(2, Math.min(98, 50 + (pawns / CLAMP_PAWNS) * 50))
}

/**
 * Chess.com-style evaluation graph below the board: White advantage fills the
 * lower (white) region, Black advantage the upper (dark) region, plotted against
 * move number. Reads per-ply evals (gameStore.plyEvals) filled by the live loop
 * and the whole-game analysis pass.
 */
export default function EvalGraph() {
  const plyEvals = useGameStore((s) => s.plyEvals)
  const history = useGameStore((s) => s.history)
  const linear = useSettingsStore((s) => s.evalGraphLinear)
  const batch = useEngineStore((s) => s.batch)
  const [hover, setHover] = useState<number | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  const points = useMemo(() => {
    const pts: EvalGraphPoint[] = []
    const maxPly = Math.max(history.length, 1)
    for (let i = 0; i < plyEvals.length; i++) {
      const s = plyEvals[i]
      if (!s) continue
      const pct = toPercent(s, linear)
      pts.push({ ply: i, x: (i / maxPly) * W, y: H * (1 - pct / 100) })
    }
    return pts
  }, [plyEvals, history.length, linear])

  const hasData = points.length > 0
  const segments = useMemo(() => buildEvaluatedSegments(points), [points])

  const hoverPoint =
    hover != null ? points.find((p) => p.ply === hover) ?? null : null

  const onMove = (e: React.MouseEvent) => {
    if (!hasData || !wrapRef.current) return
    const rect = wrapRef.current.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    const targetX = ratio * W
    let nearest = points[0]
    for (const p of points) {
      if (Math.abs(p.x - targetX) < Math.abs(nearest.x - targetX)) nearest = p
    }
    setHover(nearest.ply)
  }

  const hoverSan =
    hoverPoint && hoverPoint.ply > 0 ? history[hoverPoint.ply - 1]?.san : 'start'

  // Evenly spaced move-number labels along the x-axis.
  const maxPly = history.length
  const xLabels = useMemo(() => {
    return buildMoveAxisLabels(maxPly, hasData)
  }, [hasData, maxPly])

  const batching = batch?.running
  const expectedPositions = history.length + 1
  const hasMissingAnalysis = hasData && points.length < expectedPositions

  return (
    <section className="card p-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-tight">Evaluation graph</h2>
        {batching ? (
          <span className="text-xs tabular-nums text-[var(--color-muted)]">
            Analyzing game… {batch!.done}/{batch!.total}
          </span>
        ) : hasMissingAnalysis ? (
          <span className="text-xs text-[var(--color-muted)]">
            Partial analysis
          </span>
        ) : hoverPoint ? (
          <span className="text-xs tabular-nums text-[var(--color-muted)]">
            {hoverSan} ·{' '}
            <span className="font-semibold text-[var(--color-fg)]">
              {formatEval(plyEvals[hoverPoint.ply]!)}
            </span>
          </span>
        ) : null}
      </div>

      <div
        ref={wrapRef}
        className="relative w-full"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      >
        {!hasData ? (
          <div className="flex h-[110px] items-center justify-center rounded-md border border-dashed border-[var(--color-border)] text-xs text-[var(--color-muted)]">
            {batching ? 'Analyzing game…' : 'Play moves to see the evaluation graph'}
          </div>
        ) : (
          <>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              preserveAspectRatio="none"
              className="block h-[110px] w-full rounded-md"
              role="img"
              aria-label={
                hasMissingAnalysis
                  ? 'Evaluation graph with neutral unanalyzed regions'
                  : 'Evaluation graph'
              }
            >
              <rect x={0} y={0} width={W} height={H} fill="#e5e7eb" />
              {segments.map((segment, index) => (
                <g key={`${segment.startX}-${segment.endX}-${index}`}>
                  <rect
                    x={segment.startX}
                    y={0}
                    width={Math.max(1, segment.endX - segment.startX)}
                    height={H}
                    fill="#3f4a5a"
                  />
                  <path d={segment.areaPath} fill="#f8fafc" />
                </g>
              ))}
              {hasMissingAnalysis &&
                segments.map((segment, index) =>
                  segment.endX < W ? (
                    <line
                      key={`missing-${segment.endX}-${index}`}
                      x1={segment.endX}
                      y1={0}
                      x2={segment.endX}
                      y2={H}
                      stroke="#64748b"
                      strokeWidth={1}
                      strokeDasharray="4 4"
                      opacity={0.55}
                      vectorEffect="non-scaling-stroke"
                    />
                  ) : null,
                )}
              {/* quarter gridlines */}
              {[0.25, 0.5, 0.75].map((f) => (
                <line
                  key={f}
                  x1={0}
                  y1={H * f}
                  x2={W}
                  y2={H * f}
                  stroke="#94a3b8"
                  strokeWidth={1}
                  strokeDasharray={f === 0.5 ? '4 4' : '2 6'}
                  opacity={f === 0.5 ? 0.9 : 0.4}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {segments.map((segment, index) => (
                <path
                  key={`line-${segment.startX}-${segment.endX}-${index}`}
                  d={segment.linePath}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              {hoverPoint && (
                <>
                  <line
                    x1={hoverPoint.x}
                    y1={0}
                    x2={hoverPoint.x}
                    y2={H}
                    stroke="#1d4ed8"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                  <circle cx={hoverPoint.x} cy={hoverPoint.y} r={3} fill="#1d4ed8" />
                </>
              )}
            </svg>
            {/* Move-number axis (HTML, so labels aren't distorted by the
                non-uniform SVG scaling). */}
            <div className="mt-1 flex justify-between px-0.5 text-[10px] tabular-nums text-[var(--color-muted)]">
              {xLabels.map((n, i) => (
                <span key={`${n}-${i}`}>{n}</span>
              ))}
            </div>
            {hasMissingAnalysis && (
              <p className="mt-1 text-[10px] text-[var(--color-muted)]">
                Neutral regions have not been analyzed yet.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  )
}
