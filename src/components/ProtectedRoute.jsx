import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Loader() {
  return (
    <div style={{
      minHeight:'100vh', display:'flex', alignItems:'center',
      justifyContent:'center', flexDirection:'column', gap:16,
      background:'var(--obsidian)'
    }}>
      <div style={{fontSize:32, color:'var(--acid)', animation:'glowPulse 1.5s ease-in-out infinite'}}>⬡</div>
      <div className="spinner" style={{width:24, height:24}} />
    </div>
  );
}

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export function OnboardingRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/register" replace />;
  if (user.onboarding_complete) return <Navigate to="/dashboard" replace />;
  return children;
}

export function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

export function AdminRoute({ children }) {
  const token = localStorage.getItem('admin_token');
  if (!token) return <Navigate to="/admin/login" replace />;
  return children;
}
