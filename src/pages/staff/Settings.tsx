import { useAuth } from '../../hooks/useAuth'
import { Avatar, Badge, Card, KeyValue, PageHeader } from '../../components/ui'
import { ChangePassword } from '../../components/ChangePassword'
import { formatDateTime } from '../../utils/format'

export default function StaffSettings() {
  const { user, doctor, admin } = useAuth()
  if (!user) return null
  return (
    <div className="stack">
      <PageHeader title="Account settings" />
      <Card>
        <div className="profile-hero">
          <Avatar name={user.name} size={64} />
          <div>
            <h2>{user.name}</h2>
            <p className="muted">{user.email}</p>
            <Badge tone="blue">{user.role}</Badge>
          </div>
        </div>
        <KeyValue
          items={[
            ['Phone', user.phone],
            ['Last sign-in', formatDateTime(user.lastLoginAt)],
            ...(doctor ? ([['Specialization', doctor.specialization], ['Room', doctor.room]] as [string, string][]) : []),
            ...(admin ? ([['Designation', admin.designation], ['Department', admin.department], ['Permissions', admin.permissions.join(', ')]] as [string, string][]) : []),
          ]}
        />
      </Card>
      <ChangePassword />
    </div>
  )
}
