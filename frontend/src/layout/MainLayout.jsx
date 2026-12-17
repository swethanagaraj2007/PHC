import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  CalendarCheck,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Stethoscope,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import AuthService from '../services/AuthService.js';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'NURSE', 'DOCTOR'] },
  { to: '/queue/today', label: "Today's Queue", icon: ClipboardList, roles: ['ADMIN'] },
  { to: '/queue/vitals', label: 'Vitals Queue', icon: Activity, roles: ['NURSE'] },
  { to: '/queue/consultation', label: 'Consultation Queue', icon: Stethoscope, roles: ['DOCTOR'] },
  { to: '/patients', label: 'Patients', icon: Users, roles: ['ADMIN', 'NURSE', 'DOCTOR'] },
  { to: '/follow-ups', label: 'Follow-ups', icon: RefreshCw, roles: ['ADMIN', 'NURSE', 'DOCTOR'] },
  { to: '/investigations', label: 'Investigations', icon: FlaskConical, roles: ['NURSE', 'DOCTOR'] },
  { to: '/appointments', label: 'Appointments', icon: CalendarCheck, roles: ['ADMIN'] },
  { to: '/doctors', label: 'Doctors', icon: Stethoscope, roles: ['ADMIN', 'DOCTOR'] },
  { to: '/staff', label: 'Staff Accounts', icon: UserCog, roles: ['ADMIN'] },
];

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = AuthService.getRole() || 'NURSE';
  const username = AuthService.getUsername() || 'Staff';

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(role));

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const handleLogout = () => {
    AuthService.logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-vh-100 d-flex flex-column">
      {/* Top Bar */}
      <header
        className="no-print sticky-top bg-white border-bottom px-3 px-lg-4 d-flex align-items-center justify-content-between"
        style={{ height: '56px', zIndex: 1030 }}
      >
        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="btn btn-light btn-sm d-lg-none border"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <Link to="/dashboard" className="fw-bold text-dark text-decoration-none text-nowrap fs-6">
            PHC Continuity Care
          </Link>
        </div>

        <div className="d-none d-md-flex align-items-center gap-2 small text-secondary text-nowrap">
          <span className="fw-semibold text-dark">{username}</span>
          <span aria-hidden="true">·</span>
          <span>{role}</span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1 text-nowrap"
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </header>

      <div className="d-flex flex-grow-1">
        {/* Sidebar */}
        <aside className={`no-print phc-sidebar p-3 ${mobileOpen ? 'd-block phc-sidebar-mobile shadow' : 'd-none d-lg-block'}`}>
          <nav className="d-flex flex-column gap-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`nav-phc-link ${active ? 'active' : ''}`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-grow-1 p-3 p-sm-4 p-lg-5" style={{ minWidth: 0 }}>
          <div className="container-xl px-0">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
