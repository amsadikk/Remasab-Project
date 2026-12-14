import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

const NAV = {
  citizen: [
    ['/citizen', 'Map', true],
    ['/citizen/report', 'Report'],
    ['/citizen/pickup', 'Pickup'],
    ['/citizen/activity', 'My activity'],
  ],
  admin: [
    ['/admin', 'Dashboard', true],
    ['/admin/bins', 'Bins'],
    ['/admin/routes', 'Routes'],
    ['/admin/complaints', 'Complaints'],
    ['/admin/pickups', 'Pickups'],
  ],
  driver: [['/driver', 'My routes', true]],
};

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="logo">&#9851;</span> SmartWaste <small>REMASAB Kano</small>
        </div>
        <div className="who">
          <span>{user.name} <em>({user.role})</em></span>
          <button className="btn small ghost" onClick={() => { logout(); navigate('/login'); }}>Log out</button>
        </div>
      </header>
      <nav className="nav">
        {NAV[user.role].map(([to, label, end]) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>
        ))}
      </nav>
      <main className="content">{children}</main>
    </div>
  );
}
