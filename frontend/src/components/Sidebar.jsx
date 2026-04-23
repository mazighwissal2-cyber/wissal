import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, Users, FolderOpen, UserRound,
  CalendarDays, ClipboardList, Activity, LogOut, Stethoscope
} from 'lucide-react';

const adminNav = [
  { to: '/dashboard',    icon: LayoutDashboard, label: 'Tableau de bord' },
  { to: '/adherents',    icon: Users,           label: 'Adhérents' },
  { to: '/dossiers',     icon: FolderOpen,      label: 'Dossiers' },
  { to: '/doctors',      icon: Stethoscope,     label: 'Médecins' },
  { to: '/rendez-vous',  icon: CalendarDays,    label: 'Rendez-vous' },
  { to: '/resultats',    icon: ClipboardList,   label: 'Résultats' },
];

const doctorNav = [
  { to: '/dashboard',    icon: LayoutDashboard, label: 'Tableau de bord' },
  { to: '/rendez-vous',  icon: CalendarDays,    label: 'Mes Rendez-vous' },
  { to: '/resultats',    icon: ClipboardList,   label: 'Mes Résultats' },
];

export default function Sidebar() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const navItems = isAdmin() ? adminNav : doctorNav;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initials = user?.name?.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'U';

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="logo-mark">
          <div className="logo-icon">
            <Activity size={20} color="var(--navy)" strokeWidth={2.5} />
          </div>
          <div>
            <div className="logo-text">MutuelleControl</div>
          </div>
        </div>
        <div className="logo-sub" style={{ marginTop: 6, paddingLeft: 2 }}>Contre-visites médicales</div>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <div className="nav-section-label">Navigation</div>
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
          >
            <Icon className="nav-icon" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* User footer */}
      <div className="sidebar-footer">
        <div className="user-chip" onClick={handleLogout} title="Se déconnecter">
          <div className="user-avatar">{initials}</div>
          <div className="user-info">
            <div className="user-name">{user?.name}</div>
            <div className="user-role">{user?.role === 'admin' ? 'Administrateur' : 'Médecin'}</div>
          </div>
          <LogOut size={16} style={{ color: 'rgba(255,255,255,.3)', flexShrink: 0 }} />
        </div>
      </div>
    </aside>
  );
}
