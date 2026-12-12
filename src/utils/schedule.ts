import type { Doctor } from '../types'
import { addDays, todayYmd } from './format'

/** First date (from today) on which the doctor holds OPD. */
export function firstWorkingDay(doctor: Doctor) {
  let d = todayYmd()
  for (let i = 0; i < 7; i++) {
    if (doctor.schedule.days.includes(new Date(`${d}T00:00:00`).getDay())) return d
    d = addDays(d, 1)
  }
  return todayYmd()
}
