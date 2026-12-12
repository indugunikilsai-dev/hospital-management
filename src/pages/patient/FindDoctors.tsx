import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Briefcase, Languages, Search, Stethoscope } from 'lucide-react'
import { departmentsApi, doctorsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { Avatar, Badge, DataView, DeptIcon, EmptyState, PageHeader, Stars } from '../../components/ui'
import { formatCurrency, formatDays } from '../../utils/format'

const SORTS = {
  rating: { _sort: 'rating', _order: 'desc', label: 'Top rated' },
  experience: { _sort: 'experienceYears', _order: 'desc', label: 'Most experienced' },
  feeLow: { _sort: 'fee', _order: 'asc', label: 'Fee: low to high' },
  feeHigh: { _sort: 'fee', _order: 'desc', label: 'Fee: high to low' },
} as const

export default function FindDoctors() {
  const [params, setParams] = useSearchParams()
  const department = params.get('department') ?? ''
  const [search, setSearch] = useState('')
  const [gender, setGender] = useState('')
  const [sort, setSort] = useState<keyof typeof SORTS>('rating')

  const { data: departments } = useApi(() => departmentsApi.list())
  const doctors = useApi(
    () =>
      doctorsApi.list({
        q: search.trim() || undefined,
        departmentId: department || undefined,
        gender: gender || undefined,
        _sort: SORTS[sort]._sort,
        _order: SORTS[sort]._order,
        _expand: 'department',
      }),
    [search, department, gender, sort],
  )

  const setDepartment = (id: string) => {
    const next = new URLSearchParams(params)
    if (id) next.set('department', id)
    else next.delete('department')
    setParams(next, { replace: true })
  }

  return (
    <div className="stack">
      <PageHeader title="Find a doctor" subtitle="Search by name, speciality or language and book an available slot." />

      <div className="chips">
        <button className={`chip ${!department ? 'chip--active' : ''}`} onClick={() => setDepartment('')}>
          All departments
        </button>
        {departments?.map((d) => (
          <button key={d.id} className={`chip ${department === String(d.id) ? 'chip--active' : ''}`} onClick={() => setDepartment(String(d.id))}>
            <DeptIcon name={d.icon} size={14} /> {d.name}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <div className="search">
          <Search size={16} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search doctor, speciality, language…" />
        </div>
        <select value={gender} onChange={(e) => setGender(e.target.value)} aria-label="Doctor gender">
          <option value="">Any gender</option>
          <option value="female">Female doctors</option>
          <option value="male">Male doctors</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} aria-label="Sort by">
          {Object.entries(SORTS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      <DataView {...doctors}>
        {(list) =>
          list.length ? (
            <div className="doctor-list">
              {list.map((d) => (
                <article key={d.id} className={`doctor-row ${d.available ? '' : 'doctor-row--off'}`}>
                  <Avatar name={d.name} size={64} />
                  <div className="doctor-row__info">
                    <div className="doctor-row__title">
                      <h3>{d.name}</h3>
                      {!d.available && <Badge tone="gray">Not available</Badge>}
                    </div>
                    <span className="muted">
                      {d.specialization} · {d.department?.name}
                    </span>
                    <span className="small">{d.qualification}</span>
                    <div className="doctor-row__meta">
                      <span>
                        <Stars value={d.rating} /> {d.rating} ({d.reviewCount})
                      </span>
                      <span>
                        <Briefcase size={14} /> {d.experienceYears} yrs
                      </span>
                      <span>
                        <Languages size={14} /> {d.languages.join(', ')}
                      </span>
                    </div>
                    <span className="small muted">
                      OPD: {formatDays(d.schedule.days)} · {d.schedule.start}–{d.schedule.end}
                    </span>
                  </div>
                  <div className="doctor-row__cta">
                    <strong>{formatCurrency(d.fee)}</strong>
                    <span className="muted small">Consultation fee</span>
                    <Link to={`/patient/doctors/${d.id}`} className={`btn btn--primary btn--sm ${d.available ? '' : 'btn--disabled'}`}>
                      View & book
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState icon={Stethoscope} title="No doctors match your search">
              Try a different name or department.
            </EmptyState>
          )
        }
      </DataView>
    </div>
  )
}
