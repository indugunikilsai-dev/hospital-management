import { Activity, HeartPulse, Ruler, Scale, Thermometer, Wind } from 'lucide-react'
import type { LabReport, Vitals } from '../types'
import { formatDate } from '../utils/format'
import { KeyValue, StatusBadge } from './ui'

export function VitalsGrid({ vitals }: { vitals: Vitals }) {
  const items = [
    { icon: HeartPulse, label: 'Blood pressure', value: vitals.bloodPressure, unit: 'mmHg' },
    { icon: Activity, label: 'Pulse', value: vitals.pulse, unit: 'bpm' },
    { icon: Thermometer, label: 'Temperature', value: vitals.temperature, unit: '°F' },
    { icon: Wind, label: 'SpO₂', value: vitals.spo2, unit: '%' },
    { icon: Scale, label: 'Weight', value: vitals.weight, unit: 'kg' },
    { icon: Ruler, label: 'Height', value: vitals.height, unit: 'cm' },
  ].filter((v) => v.value !== undefined && v.value !== null && v.value !== '')
  if (!items.length) return null
  return (
    <div className="vitals">
      {items.map(({ icon: Icon, label, value, unit }) => (
        <div key={label} className="vital">
          <Icon size={16} />
          <div>
            <span>{label}</span>
            <strong>
              {value} <small>{unit}</small>
            </strong>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Printable lab report with flagged results. */
export function LabReportView({ report }: { report: LabReport }) {
  return (
    <div className="stack">
      <KeyValue
        items={[
          ['Test', `${report.testName} (${report.testCode})`],
          ['Ordered on', formatDate(report.orderedDate)],
          ['Reported on', formatDate(report.resultDate)],
          ['Referred by', report.doctor?.name ?? 'Self'],
          ['Status', <StatusBadge status={report.status} />],
        ]}
      />
      {report.results.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Result</th>
                <th>Unit</th>
                <th>Reference range</th>
                <th>Flag</th>
              </tr>
            </thead>
            <tbody>
              {report.results.map((r) => (
                <tr key={r.parameter} className={r.flag !== 'normal' ? 'row-flag' : ''}>
                  <td>{r.parameter}</td>
                  <td>
                    <strong>{r.value}</strong>
                  </td>
                  <td>{r.unit}</td>
                  <td className="muted">{r.range}</td>
                  <td>
                    <StatusBadge status={r.flag} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">Results are not available yet.</p>
      )}
      {report.remarks && (
        <p className="record-notes">
          <strong>Remarks: </strong>
          {report.remarks}
        </p>
      )}
    </div>
  )
}
