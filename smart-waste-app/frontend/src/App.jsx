import { Navigate, Route, Routes } from 'react-router-dom';
import { homeFor, useAuth } from './AuthContext.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import CitizenHome from './pages/citizen/CitizenHome.jsx';
import ReportProblem from './pages/citizen/ReportProblem.jsx';
import RequestPickup from './pages/citizen/RequestPickup.jsx';
import MyActivity from './pages/citizen/MyActivity.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import BinsPage from './pages/admin/BinsPage.jsx';
import RoutesPage from './pages/admin/RoutesPage.jsx';
import ComplaintsPage from './pages/admin/ComplaintsPage.jsx';
import PickupsPage from './pages/admin/PickupsPage.jsx';
import DriverRoutes from './pages/driver/DriverRoutes.jsx';

function RequireRole({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted">Loading...</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return <Layout>{children}</Layout>;
}

function Home() {
  const { user, loading } = useAuth();
  if (loading) return <p className="center muted">Loading...</p>;
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/citizen" element={<RequireRole role="citizen"><CitizenHome /></RequireRole>} />
      <Route path="/citizen/report" element={<RequireRole role="citizen"><ReportProblem /></RequireRole>} />
      <Route path="/citizen/pickup" element={<RequireRole role="citizen"><RequestPickup /></RequireRole>} />
      <Route path="/citizen/activity" element={<RequireRole role="citizen"><MyActivity /></RequireRole>} />

      <Route path="/admin" element={<RequireRole role="admin"><Dashboard /></RequireRole>} />
      <Route path="/admin/bins" element={<RequireRole role="admin"><BinsPage /></RequireRole>} />
      <Route path="/admin/routes" element={<RequireRole role="admin"><RoutesPage /></RequireRole>} />
      <Route path="/admin/complaints" element={<RequireRole role="admin"><ComplaintsPage /></RequireRole>} />
      <Route path="/admin/pickups" element={<RequireRole role="admin"><PickupsPage /></RequireRole>} />

      <Route path="/driver" element={<RequireRole role="driver"><DriverRoutes /></RequireRole>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
