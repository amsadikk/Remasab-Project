import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../AuthContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login(email, password);
      navigate(homeFor(user.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="authpage">
      <form className="card authcard" onSubmit={submit}>
        <h1><span className="logo">&#9851;</span> SmartWaste</h1>
        <p className="muted">Smart waste management for Kano (REMASAB case study)</p>
        {error && <div className="alert error">{error}</div>}
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>
        <button className="btn primary" disabled={busy}>{busy ? 'Signing in...' : 'Log in'}</button>
        <p className="muted center">New resident? <Link to="/register">Create an account</Link></p>
        {import.meta.env.DEV && (
          <p className="hint">Demo (after <code>npm run seed</code>): admin@remasab.test / admin123, driver@remasab.test / driver123, citizen@remasab.test / citizen123</p>
        )}
      </form>
    </div>
  );
}
