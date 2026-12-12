import { Link } from 'react-router-dom'
import { ArrowRight, CalendarCheck, Clock, CreditCard, FlaskConical, HeartPulse, MapPin, Phone, ShieldCheck, Video } from 'lucide-react'
import { departmentsApi, doctorsApi, hospitalApi, reviewsApi } from '../../api'
import { useApi } from '../../hooks/useApi'
import { useAuth } from '../../hooks/useAuth'
import { Avatar, DeptIcon, Stars } from '../../components/ui'
import { formatCurrency } from '../../utils/format'
import { homeFor } from '../../routes/paths'

const FEATURES = [
  { icon: CalendarCheck, title: 'Book in seconds', text: 'Pick a specialist, choose a live slot and get a token number instantly.' },
  { icon: Video, title: 'Video consultations', text: 'Consult top doctors from home with secure video appointments.' },
  { icon: FlaskConical, title: 'Lab tests & reports', text: 'Book tests with home sample collection and view reports online.' },
  { icon: CreditCard, title: 'Easy payments', text: 'Pay bills by UPI, card or net banking with automatic insurance deduction.' },
]

export default function Landing() {
  const { user } = useAuth()
  const { data: hospital } = useApi(() => hospitalApi.get())
  const { data: departments } = useApi(() => departmentsApi.list())
  const { data: doctors } = useApi(() => doctorsApi.list({ _sort: 'rating', _order: 'desc', _limit: 4, available: true }))
  const { data: reviews } = useApi(() => reviewsApi.list({ _sort: 'createdAt', _order: 'desc', _limit: 3, rating_gte: 4 }))
  const portal = user ? homeFor(user.role) : '/login'
  const bookPath = user?.role === 'patient' ? '/patient/doctors' : user ? portal : '/login?next=/patient/doctors'

  return (
    <div className="landing">
      <header className="landing__nav">
        <Link to="/" className="brand">
          <span className="brand__logo">
            <HeartPulse size={20} />
          </span>
          <span>CarePlus</span>
        </Link>
        <nav>
          <a href="#departments">Departments</a>
          <a href="#doctors">Doctors</a>
          <a href="#contact">Contact</a>
          {user ? (
            <Link className="btn btn--primary btn--sm" to={portal}>
              Go to my portal
            </Link>
          ) : (
            <>
              <Link className="btn btn--ghost btn--sm" to="/login">
                Sign in
              </Link>
              <Link className="btn btn--primary btn--sm" to="/register">
                Register
              </Link>
            </>
          )}
        </nav>
      </header>

      <section className="hero">
        <div className="hero__text">
          <span className="pill">
            <ShieldCheck size={14} /> NABH-standard multispeciality care
          </span>
          <h1>{hospital?.tagline ?? 'Compassionate care, advanced medicine'}</h1>
          <p>Book appointments with {doctors ? '12+' : 'our'} experienced specialists, access your medical records, lab reports and prescriptions, and pay bills — all from one secure patient portal.</p>
          <div className="hero__cta">
            <Link className="btn btn--primary btn--lg" to={bookPath}>
              Book an appointment <ArrowRight size={18} />
            </Link>
            <a className="btn btn--secondary btn--lg" href={`tel:${hospital?.phone ?? ''}`}>
              <Phone size={18} /> {hospital?.phone ?? 'Call us'}
            </a>
          </div>
          <div className="hero__stats">
            <div>
              <strong>{departments?.length ?? 8}</strong>
              <span>Specialities</span>
            </div>
            <div>
              <strong>24×7</strong>
              <span>Emergency</span>
            </div>
            <div>
              <strong>4.7★</strong>
              <span>Patient rating</span>
            </div>
          </div>
        </div>
        <div className="hero__card">
          <h3>Why patients choose CarePlus</h3>
          <ul className="feature-list">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className="feature-list__icon">
                  <Icon size={18} />
                </span>
                <div>
                  <strong>{title}</strong>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" id="departments">
        <h2>Our departments</h2>
        <p className="muted">Comprehensive care across specialities under one roof.</p>
        <div className="dept-grid">
          {departments?.map((d) => (
            <Link key={d.id} to={user?.role === 'patient' ? `/patient/doctors?department=${d.id}` : bookPath} className="dept-card">
              <span className="dept-card__icon">
                <DeptIcon name={d.icon} />
              </span>
              <strong>{d.name}</strong>
              <p>{d.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="section" id="doctors">
        <h2>Top rated doctors</h2>
        <div className="doctor-grid">
          {doctors?.map((d) => (
            <div key={d.id} className="doctor-card">
              <Avatar name={d.name} size={56} />
              <strong>{d.name}</strong>
              <span className="muted">{d.specialization}</span>
              <span className="doctor-card__meta">
                <Stars value={d.rating} /> {d.rating} · {d.experienceYears} yrs
              </span>
              <span className="doctor-card__fee">{formatCurrency(d.fee)} consultation</span>
              <Link className="btn btn--secondary btn--sm" to={user?.role === 'patient' ? `/patient/doctors/${d.id}` : bookPath}>
                Book visit
              </Link>
            </div>
          ))}
        </div>
      </section>

      {!!reviews?.length && (
        <section className="section">
          <h2>What our patients say</h2>
          <div className="review-grid">
            {reviews.map((r) => (
              <blockquote key={r.id} className="review-card">
                <Stars value={r.rating} />
                <p>“{r.comment}”</p>
                <cite>— {r.patientName}</cite>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      <footer className="landing__footer" id="contact">
        <div>
          <strong>{hospital?.name}</strong>
          <p>
            <MapPin size={14} /> {hospital?.address}
          </p>
          <p>
            <Phone size={14} /> {hospital?.phone} · Emergency {hospital?.emergencyPhone}
          </p>
          <p>
            <Clock size={14} /> {hospital?.openingHours}
          </p>
        </div>
        <p className="muted">© {new Date().getFullYear()} CarePlus Hospitals. All rights reserved.</p>
      </footer>
    </div>
  )
}
