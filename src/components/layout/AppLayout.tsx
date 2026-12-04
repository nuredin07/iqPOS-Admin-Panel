import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Check, ChevronsUpDown, LogOut, Menu as MenuIcon, Plus } from 'lucide-react'
import NewCafeWizard from '../NewCafeWizard'
import { NAV } from './nav'
import { useAuth } from '../../context/AuthContext'
import { useCafe } from '../../context/CafeContext'
import { initials } from '../../lib/format'

function CafeSwitcher() {
  const { cafes, selected, select } = useCafe()
  const [open, setOpen] = useState(false)
  const [wizard, setWizard] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const list = cafes.data ?? []
  return (
    <div className="switcher" ref={ref}>
      <button className="switcher-btn" onClick={() => (list.length ? setOpen((o) => !o) : setWizard(true))} aria-expanded={open}>
        <span className="cafe-avatar">{selected ? initials(selected.name) : '—'}</span>
        <span className="meta">
          <b>{cafes.loading && !list.length ? 'Loading cafés…' : (selected?.name ?? 'No cafés yet')}</b>
          <span>{list.length ? `${list.length} café${list.length === 1 ? '' : 's'} · ${selected?.slug ?? ''}` : 'Click to create your first café'}</span>
        </span>
        <ChevronsUpDown size={15} />
      </button>
      {open && (
        <div className="switcher-menu" role="listbox">
          <div className="menu-hint">Your cafés</div>
          {list.map((c) => (
            <button
              key={c.id}
              role="option"
              aria-selected={c.id === selected?.id}
              onClick={() => {
                select(c.id)
                setOpen(false)
              }}
            >
              <span className="cafe-avatar" style={{ width: 26, height: 26, fontSize: 11 }}>
                {initials(c.name)}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="truncate" style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>
                  {c.name}
                </span>
                <span style={{ display: 'block', fontSize: 11.5, color: 'var(--text-3)' }}>
                  {c.slug}
                </span>
              </span>
              {c.id === selected?.id && <Check size={15} />}
            </button>
          ))}
          <div style={{ height: 1, background: 'rgba(255,255,255,.1)', margin: '6px 0' }} />
          <button
            onClick={() => {
              setOpen(false)
              setWizard(true)
            }}
          >
            <span className="cafe-avatar" style={{ width: 26, height: 26, background: 'rgba(255,255,255,.1)' }}>
              <Plus size={14} />
            </span>
            <span style={{ fontSize: 13, fontWeight: 600 }}>New café</span>
          </button>
        </div>
      )}
      {wizard && <NewCafeWizard onClose={() => setWizard(false)} />}
    </div>
  )
}

export default function AppLayout() {
  const { email, logout } = useAuth()
  const { selected, cafes } = useCafe()
  const [mobileOpen, setMobileOpen] = useState(false)
  const loc = useLocation()
  // Close the mobile sidebar after navigating.
  const [lastPath, setLastPath] = useState(loc.pathname)
  if (lastPath !== loc.pathname) {
    setLastPath(loc.pathname)
    setMobileOpen(false)
  }

  const current = NAV.flatMap((g) => g.items).find((i) => (i.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(i.to)))

  return (
    <div className="app">
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <span className="brand-ring">
            <img src="/iqpos-mark.png" alt="iqPOS" />
          </span>
          <span className="brand-divider" />
          <div style={{ minWidth: 0 }}>
            <b>
              <span>iq<span className="grad-text">POS</span></span>
              <span className="tag">Admin</span>
            </b>
            <small>Powered by Grafiq</small>
          </div>
        </div>
        <CafeSwitcher />
        <nav className="nav" aria-label="Main">
          {NAV.map((g) => (
            <div key={g.label} className="nav">
              <div className="nav-label">{g.label}</div>
              {g.items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} end={to === '/'}>
                  <span className="nav-icon">
                    <Icon size={18} strokeWidth={1.8} />
                  </span>
                  {label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="who-avatar">{initials(email || 'Admin')}</span>
          <div className="who">
            <b>Administrator</b>
            <span title={email}>{email || 'Super admin'}</span>
          </div>
          <button className="signout-btn" onClick={() => void logout()} title="Sign out of the admin panel">
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="btn btn-ghost btn-icon mobile-only" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
            <MenuIcon size={18} />
          </button>
          <div className="crumbs">
            <span>{selected?.name ?? 'iqPOS'}</span>
            <span>/</span>
            <b>{current?.label ?? 'Not found'}</b>
          </div>
          <div className="spacer" />
          {selected && (
            <span className="session-pill" title="Data comes straight from your POS database">
              <span className={`dot ${cafes.error ? 'bad' : 'good'}`} />
              {cafes.error ? 'POS server unreachable' : `Live · ${selected.name}`}
            </span>
          )}
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
      {mobileOpen && <div className="overlay" style={{ zIndex: 50 }} onClick={() => setMobileOpen(false)} />}
    </div>
  )
}
