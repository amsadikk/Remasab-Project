import { createContext, useContext, useEffect, useState } from 'react';
import { api, setToken } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem('token')) { setLoading(false); return; }
    api.get('/auth/me')
      .then((r) => setUser(r.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const accept = ({ token, user: u }) => { setToken(token); setUser(u); return u; };

  const value = {
    user,
    loading,
    login: async (email, password) => accept(await api.post('/auth/login', { email, password })),
    register: async (form) => accept(await api.post('/auth/register', form)),
    logout: () => { setToken(null); setUser(null); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const homeFor = (role) => ({ admin: '/admin', driver: '/driver', citizen: '/citizen' }[role] || '/login');
