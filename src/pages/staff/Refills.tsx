import { Link } from 'react-router-dom'
import { Check, Pill, X } from 'lucide-react'
import { prescriptionsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../hooks/useAuth'
import { Button, DataView, EmptyState, PageHeader, StatusBadge } from '../../components/ui'
import { formatDate, formatDateTime, patientName } from '../../utils/format'
import { toast } from '../../utils/toast'

export default function Refills() {
  const { user } = useAuth()
  const state = useApi(
    () =>
      prescriptionsApi.list({
        doctorId: user?.role === 'doctor' ? user.doctorId : undefined,
        _expand: ['patient', 'doctor'],
        _sort: 'refillRequestedAt',
        _order: 'desc',
        refillStatus_ne: 'none',
      }),
    [user?.doctorId],
  )

  const decide = async (id: number, approved: boolean) => {
    try {
      await prescriptionsApi.decideRefill(id, approved, approved ? '' : 'Please book a follow-up consultation before continuing this medicine.')
      toast.success(approved ? 'Refill approved' : 'Refill declined')
      state.reload()
    } catch (e) {
      toast.error(e)
    }
  }

  return (
    <div className="stack">
      <PageHeader title="Prescription refills" subtitle="Review refill requests raised by patients." />
      <DataView {...state}>
        {(list) =>
          list.length ? (
            <div className="table-wrap card">
              <table className="table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Medicines</th>
                    <th>Prescribed</th>
                    <th>Requested</th>
                    <th>Status</th>
                    <th className="text-right">Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link to={`/staff/patients/${p.patientId}`}>{patientName(p.patient)}</Link>
                        <div className="muted small">{p.patient?.allergies.length ? `Allergies: ${p.patient.allergies.join(', ')}` : 'No known allergies'}</div>
                      </td>
                      <td className="cell-wrap">
                        {p.medications.map((m) => `${m.name} ${m.dosage}`).join(', ')}
                        {p.refillNote && <div className="muted small">“{p.refillNote}”</div>}
                      </td>
                      <td>
                        {formatDate(p.date)}
                        <div className="muted small">{p.doctor?.name}</div>
                      </td>
                      <td>{formatDateTime(p.refillRequestedAt)}</td>
                      <td>
                        <StatusBadge status={p.refillStatus} />
                      </td>
                      <td className="text-right nowrap">
                        {p.refillStatus === 'requested' && (
                          <>
                            <Button size="sm" variant="success" icon={Check} onClick={() => decide(p.id, true)}>
                              Approve
                            </Button>
                            <Button size="sm" variant="ghost" className="text-red" icon={X} onClick={() => decide(p.id, false)}>
                              Decline
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={Pill} title="No refill requests" />
          )
        }
      </DataView>
    </div>
  )
}
