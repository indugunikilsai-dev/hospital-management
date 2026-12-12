import { useMemo } from 'react'
import { CalendarX2 } from 'lucide-react'
import { doctorsApi } from '../api'
import { useApi } from '../hooks/useApi'
import type { Doctor } from '../types'
import { addDays, formatTime, todayYmd } from '../utils/format'
import { Loader } from './ui'

const DAYS_AHEAD = 14

/** Date strip + live slot grid for a doctor. */
export function SlotPicker({ doctor, date, time, onChange }: { doctor: Doctor; date: string; time: string; onChange: (date: string, time: string) => void }) {
  const dates = useMemo(() => {
    const start = todayYmd()
    return Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(start, i))
  }, [])
  const { data, loading, error } = useApi(() => doctorsApi.slots(doctor.id, date), [doctor.id, date])
  const slots = data?.date === date ? data.slots : []

  const groups = [
    { label: 'Morning', list: slots.filter((s) => s.time < '12:00') },
    { label: 'Afternoon', list: slots.filter((s) => s.time >= '12:00' && s.time < '17:00') },
    { label: 'Evening', list: slots.filter((s) => s.time >= '17:00') },
  ].filter((g) => g.list.length)
  const freeCount = slots.filter((s) => s.available).length

  return (
    <div className="slot-picker">
      <div className="date-strip" role="listbox" aria-label="Choose a date">
        {dates.map((d) => {
          const dt = new Date(`${d}T00:00:00`)
          const works = doctor.schedule.days.includes(dt.getDay())
          return (
            <button key={d} type="button" role="option" aria-selected={d === date} disabled={!works} className={`date-chip ${d === date ? 'date-chip--active' : ''}`} onClick={() => onChange(d, '')}>
              <span>{dt.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <strong>{dt.getDate()}</strong>
              <span>{dt.toLocaleDateString('en-IN', { month: 'short' })}</span>
            </button>
          )
        })}
      </div>

      {loading && !slots.length ? (
        <Loader label="Checking availability…" />
      ) : error ? (
        <p className="alert alert--error">{error}</p>
      ) : !slots.length ? (
        <div className="slot-empty">
          <CalendarX2 size={20} /> Doctor does not consult on this day. Please pick another date.
        </div>
      ) : (
        <>
          <p className="small muted">{freeCount ? `${freeCount} slots available` : 'All slots are booked for this day'}</p>
          {groups.map(({ label, list }) => (
            <div key={label} className="slot-group">
              <span className="slot-group__label">{label}</span>
              <div className="slot-grid">
                {list.map((s) => (
                  <button key={s.time} type="button" disabled={!s.available} className={`slot ${time === s.time ? 'slot--active' : ''}`} onClick={() => onChange(date, s.time)}>
                    {formatTime(s.time)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

