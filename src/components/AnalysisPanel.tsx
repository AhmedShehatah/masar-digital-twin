import { X } from 'lucide-react'
import type { Dispatch, SetStateAction } from 'react'
import { YEARS, rasterYears, type AnalysisIndex, type AnalysisState, type Year } from '../data'
import { AnalysisSection } from './AnalysisSection'

/** every spatial analysis in one panel, with the year it shows; picking a year moves the whole map */
export function AnalysisPanel({ index, state, setState, year, onYear, onClose }: {
  index: AnalysisIndex
  state: AnalysisState
  setState: Dispatch<SetStateAction<AnalysisState>>
  year: Year
  onYear: (y: Year) => void
  onClose: () => void
}) {
  const active = index.rasters.find((r) => r.id === state.raster)
  const has = active?.byYear ? new Set(rasterYears(active)) : null
  return (
    <aside className="layers glass ana-panel">
      <div className="panel-h">
        <h3>التحليلات المكانية</h3>
        <button className="tool" onClick={onClose} title="إغلاق"><X size={16} /></button>
      </div>
      <div className="group-t">السنة</div>
      <div className="ana-yearbar" role="group" aria-label="سنة التحليل">
        {YEARS.map((y) => {
          const dim = has !== null && !has.has(y)
          return (
            <button key={y} className={`num ${y === year ? 'on' : ''} ${dim ? 'dim' : ''}`} aria-pressed={y === year}
              title={dim ? `لا تتوفر بيانات ${active!.label} لعام ${y}` : undefined} onClick={() => onYear(y)}>
              {y}
            </button>
          )
        })}
      </div>
      <AnalysisSection index={index} state={state} setState={setState} year={year} onYear={onYear} />
    </aside>
  )
}
