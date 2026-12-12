import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, HeartPulse, LogOut, Menu, Phone, type LucideIcon } from 'lucide-react'
import { notificationsApi } from '../api'
import { useApi } from '../hooks/useApi'
import { useAuth } from '../hooks/useAuth'
import { Avatar } from './ui'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
  roles?: string[]
}

export function AppLayout({ nav, portal, notificationsPath }: { nav: NavItem[]; portal: string; notificationsPath: string }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [openPath, setOpenPath] = useState<string | null>(null)
  // The mobile drawer closes itself whenever the route changes.
  const menuOpen = openPath === location.pathname
  const { data: unread } = useApi(() => notificationsApi.list({ read: false }).then((n) => n.length), [location.pathname])

  const items = nav.filter((n) => !n.roles || (user && n.roles.includes(user.role)))

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar--open' : ''}`}>
        <Link to="/" className="brand">
          <span className="brand__logo">
            <HeartPulse size={20} />
          </span>
          <span>
            CarePlus
            <small>{portal}</small>
          </span>
        </Link>
        <nav className="nav">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav__link ${isActive ? 'nav__link--active' : ''}`}>
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__help">
          <Phone size={16} />
          <div>
            <strong>Emergency 24×7</strong>
            <span>108 · +91 40 2345 9999</span>
          </div>
        </div>
      </aside>
      {menuOpen && <div className="sidebar-backdrop" onClick={() => setOpenPath(null)} />}

      <div className="main">
        <header className="topbar">
          <button className="icon-btn topbar__menu" onClick={() => setOpenPath(location.pathname)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div className="topbar__spacer" />
          <Link to={notificationsPath} className="icon-btn bell" aria-label="Notifications">
            <Bell size={20} />
            {!!unread && <span className="bell__count">{unread > 9 ? '9+' : unread}</span>}
          </Link>
          <div className="topbar__user">
            <Avatar name={user?.name ?? '?'} size={36} />
            <div className="topbar__who">
              <strong>{user?.name}</strong>
              <span>{user?.role}</span>
            </div>
          </div>
          <button className="icon-btn" onClick={handleLogout} title="Sign out" aria-label="Sign out">
            <LogOut size={18} />
          </button>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
