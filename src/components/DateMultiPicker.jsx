import { useState } from 'react'
import {
  WEEKDAY_LABELS,
  addMonths,
  initialPickerMonth,
  monthGrid,
  monthLabel,
  todayLocal,
} from '../lib/departures'

/**
 * A month grid for picking several dates. Click a day to add or remove it.
 *
 * `locked` — Map of date → reason: selected and cannot be removed (tickets
 *            sold or a checkout in progress). Shown with a dot and a tooltip.
 * `cancelled` — Set of dates: still selected, drawn struck through.
 * Days before today cannot be added; one already selected can still be
 * removed (if not locked), so a past date is never trapped in the list.
 */
export default function DateMultiPicker({
  value = [],
  onToggle,
  locked = new Map(),
  cancelled = new Set(),
  disabled = false,
}) {
  const today = todayLocal()
  const [month, setMonth] = useState(() => initialPickerMonth(value, today))
  const selected = new Set(value)
  const rows = monthGrid(month)

  return (
    <div className="w-full max-w-sm select-none rounded-lg border border-gray-200 p-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m, -1))}
          disabled={disabled}
          aria-label="Previous month"
          className="rounded-md px-2 py-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
        >
          ‹
        </button>
        <span className="text-sm font-medium text-gray-900">{monthLabel(month)}</span>
        <button
          type="button"
          onClick={() => setMonth((m) => addMonths(m, 1))}
          disabled={disabled}
          aria-label="Next month"
          className="rounded-md px-2 py-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-50"
        >
          ›
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 text-center text-xs font-medium text-gray-400">
        {WEEKDAY_LABELS.map((label, i) => (
          <span key={i} className="py-1">
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center text-sm">
        {rows.flat().map((date, i) => {
          if (!date) return <span key={`blank-${i}`} />
          const isSelected = selected.has(date)
          const isLocked = locked.has(date)
          const isCancelled = cancelled.has(date)
          const isPast = date < today
          const isToday = date === today
          const cannotToggle = disabled || isLocked || (isPast && !isSelected)
          const day = Number(date.slice(-2))

          let look = 'text-gray-700 hover:bg-gray-100'
          if (isSelected) look = 'bg-brand text-white hover:bg-brand-dark'
          if (isSelected && isCancelled) look = 'bg-red-50 text-red-700 line-through hover:bg-red-100'
          if (isPast && !isSelected) look = 'text-gray-300'
          if (isLocked) look += ' cursor-not-allowed'

          return (
            <button
              key={date}
              type="button"
              onClick={() => !cannotToggle && onToggle(date)}
              disabled={cannotToggle}
              aria-pressed={isSelected}
              aria-label={date}
              title={isLocked ? `Can't remove: ${locked.get(date)}` : isCancelled ? 'Cancelled' : undefined}
              className={`relative mx-auto flex size-9 items-center justify-center rounded-full transition-colors disabled:hover:bg-transparent ${look} ${
                isToday && !isSelected ? 'ring-1 ring-brand' : ''
              }`}
            >
              {day}
              {isLocked && (
                <span
                  aria-hidden="true"
                  className="absolute right-0.5 bottom-0.5 size-1.5 rounded-full bg-amber-400"
                />
              )}
            </button>
          )
        })}
      </div>

      <p className="mt-2 text-xs text-gray-500">
        Click a day to add or remove it. A dot marks a date with tickets sold or a checkout in progress — it
        can be cancelled below, not removed.
      </p>
    </div>
  )
}
