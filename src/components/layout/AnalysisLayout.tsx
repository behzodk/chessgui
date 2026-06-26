import ChessBoard from '../board/ChessBoard'
import EvaluationBar from '../board/EvaluationBar'
import GameStatus from '../GameStatus'
import Controls from '../Controls'
import MoveHistory from '../MoveHistory'
import EnginePanel from '../analysis/EnginePanel'
import EvalGraph from '../analysis/EvalGraph'
import ClockCard from '../ClockCard'
import PGNEditor from '../editor/PGNEditor'
import FENTools from '../editor/FENTools'
import PositionEditor from '../editor/PositionEditor'
import { useSettingsStore } from '../../store/settingsStore'
import { useGameStore } from '../../store/gameStore'

/**
 * Study-focused layout: board + eval bar on the left, a column of analysis /
 * editor / settings panels on the right. Collapses to a single column on small
 * screens (board first).
 */
export default function AnalysisLayout() {
  const showEvalGraph = useSettingsStore((s) => s.showEvalGraph)
  const enablePgnEditor = useSettingsStore((s) => s.enablePgnEditor)
  const enableFenTools = useSettingsStore((s) => s.enableFenTools)
  const editing = useGameStore((s) => s.editing)

  // The interactive position editor fully replaces the analysis layout while open.
  if (editing) return <PositionEditor />

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      {/* Board region: board + eval bar, with the evaluation graph beneath. */}
      <div className="flex w-full flex-col items-center gap-3 lg:w-auto lg:shrink-0">
        <div className="flex w-full max-w-[560px] items-stretch gap-2">
          <EvaluationBar />
          <div className="min-w-0 flex-1">
            <ChessBoard />
          </div>
        </div>
        {showEvalGraph && (
          <div className="flex w-full max-w-[560px] gap-2">
            <div className="w-6 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <EvalGraph />
            </div>
          </div>
        )}
      </div>

      {/* Analysis sidebar */}
      <div className="flex w-full flex-col gap-3 lg:w-[360px] lg:shrink-0">
        <GameStatus />
        <Controls />
        <ClockCard />
        <EnginePanel />
        <div className="flex min-h-0 max-h-80">
          <MoveHistory />
        </div>
        {enableFenTools && <FENTools />}
        {enablePgnEditor && <PGNEditor />}
      </div>
    </div>
  )
}
