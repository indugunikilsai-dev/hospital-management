import type { Appointment } from '../types'

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

/** Downloads an .ics file so the patient can add the visit to their calendar. */
export function downloadIcs(a: Appointment) {
  const start = new Date(`${a.date}T${a.time}:00`)
  const end = new Date(start.getTime() + (a.doctor?.schedule.slotMinutes ?? 30) * 60000)
  const location = a.type === 'video' ? 'Video consultation (CarePlus patient portal)' : `CarePlus Hospital, Room ${a.doctor?.room ?? ''}`
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CarePlus//HMS//EN',
    'BEGIN:VEVENT',
    `UID:appointment-${a.id}@careplus`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:Appointment with ${a.doctor?.name ?? 'doctor'}`,
    `DESCRIPTION:Token #${a.tokenNumber} - ${a.reason.replace(/\n/g, ' ')}`,
    `LOCATION:${location}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Appointment reminder',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `appointment-${a.date}.ics`
  link.click()
  URL.revokeObjectURL(url)
}
