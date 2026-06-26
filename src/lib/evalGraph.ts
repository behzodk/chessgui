export const EVAL_GRAPH_W = 600
export const EVAL_GRAPH_H = 140

export interface EvalGraphPoint {
  ply: number
  x: number
  y: number
}

export interface EvalGraphSegment {
  points: EvalGraphPoint[]
  startX: number
  endX: number
  linePath: string
  areaPath: string
}

export function buildMoveAxisLabels(maxPly: number, hasData: boolean): number[] {
  if (!hasData || maxPly <= 0) return []
  const maxMove = Math.ceil(maxPly / 2)
  if (maxMove <= 1) return [1]
  const count = Math.min(5, maxMove)
  const labels = new Set<number>()
  for (let i = 0; i < count; i++) {
    labels.add(1 + Math.round((i / (count - 1)) * (maxMove - 1)))
  }
  return [...labels]
}

function pathsFor(points: EvalGraphPoint[], anchorToZero: boolean): EvalGraphSegment {
  const first = points[0]
  const plotPoints =
    anchorToZero && first.x > 0 ? [{ ...first, x: 0 }, ...points] : points
  const firstPlot = plotPoints[0]
  const lastPlot = plotPoints[plotPoints.length - 1]
  const linePath = plotPoints.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ')
  const areaPath = `${linePath} L${lastPlot.x},${EVAL_GRAPH_H} L${firstPlot.x},${EVAL_GRAPH_H} Z`
  return {
    points,
    startX: firstPlot.x,
    endX: lastPlot.x,
    linePath,
    areaPath,
  }
}

export function buildEvaluatedSegments(points: EvalGraphPoint[]): EvalGraphSegment[] {
  const segments: EvalGraphPoint[][] = []
  for (const point of points) {
    const current = segments[segments.length - 1]
    const prev = current?.[current.length - 1]
    if (!current || (prev && point.ply !== prev.ply + 1)) {
      segments.push([point])
    } else {
      current.push(point)
    }
  }
  return segments.map((segment, index) => pathsFor(segment, index === 0))
}
