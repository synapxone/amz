import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Loader2 } from 'lucide-react';

import ThemeToggle from './components/ThemeToggle';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import SuperadminPanel from './pages/SuperadminPanel';
import OcorrenciaDetail from './pages/OcorrenciaDetail';
import UserManagement from './pages/UserManagement';
import EmpresaManagement from './pages/EmpresaManagement';

const AppContent = () => {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex-center" style={{ height: '100dvh', background: 'var(--bg-deep)' }}>
        <Loader2 className="animate-spin" size={32} color="var(--primary)" />
      </div>
    );
  }

  return (
    <Router>
      {/* Navigation Bar Header (visible only when logged in) */}
      {user && (
        <nav style={{ background: 'var(--glass)', borderBottom: '1px solid var(--glass-border)', padding: '0.75rem 1rem', display: 'flex', gap: '1rem', alignItems: 'center', justifyContent: 'center' }}>
          <a href="#/" style={{ color: 'var(--text-primary)', textDecoration: 'none', fontWeight: 600, fontSize: '0.9rem' }}>Painel Inicial</a>
          {(profile?.role === 'admin' || profile?.role === 'superadmin') && (
            <>
              <a href="#/admin/users" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 600, fontSize: '0.9rem' }}>Usuários</a>
              <a href="#/admin/empresas" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 600, fontSize: '0.9rem' }}>Empresas</a>
            </>
          )}
          {profile?.role === 'superadmin' && (
            <a href="#/admin/webhooks" style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 600, fontSize: '0.9rem' }}>Webhooks</a>
          )}
          <div style={{ marginLeft: 'auto' }}><ThemeToggle /></div>
        </nav>
      )}

      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
        <Route path="/" element={user ? <Dashboard /> : <Navigate to="/login" />} />
        <Route path="/ocorrencia/:id" element={user ? <OcorrenciaDetail /> : <Navigate to="/login" />} />

        {/* Admin Routes */}
        <Route path="/admin/users" element={user && (profile?.role === 'admin' || profile?.role === 'superadmin') ? <UserManagement /> : <Navigate to="/" />} />
        <Route path="/admin/empresas" element={user && (profile?.role === 'admin' || profile?.role === 'superadmin') ? <EmpresaManagement /> : <Navigate to="/" />} />
        <Route path="/admin/webhooks" element={user && profile?.role === 'superadmin' ? <SuperadminPanel /> : <Navigate to="/" />} />

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Router>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
