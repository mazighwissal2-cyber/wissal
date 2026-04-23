import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, Eye, EyeOff, Activity } from 'lucide-react';

export default function LoginPage() {
  const { login, loading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm]     = useState({ email: '', password: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError]   = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const result = await login(form.email, form.password);
    if (result.success) {
      navigate('/dashboard');
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="login-page">
      {/* Left panel */}
      <div className="login-left">
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 48 }}>
            <div style={{ width: 44, height: 44, background: 'var(--teal)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Activity size={22} color="var(--navy)" strokeWidth={2.5} />
            </div>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700, color: 'white' }}>MutuelleControl</span>
          </div>

          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.8rem', fontWeight: 800, color: 'white', lineHeight: 1.1, marginBottom: 20 }}>
            Gestion des<br />
            <span style={{ color: 'var(--teal)' }}>Contre-Visites</span><br />
            Médicales
          </h1>
          <p style={{ color: 'rgba(255,255,255,.5)', fontSize: '.95rem', maxWidth: 380, lineHeight: 1.7 }}>
            Plateforme centralisée pour le contrôle médical des dossiers de remboursement. Planifiez, suivez et gérez les contre-visites en toute efficacité.
          </p>

          <div style={{ marginTop: 48, display: 'flex', gap: 32 }}>
            {[['Dossiers', 'Gestion centralisée'], ['Rendez-vous', 'Planification intelligente'], ['Résultats', 'Décisions médicales']].map(([t, s]) => (
              <div key={t}>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'white', fontSize: '.95rem' }}>{t}</div>
                <div style={{ color: 'rgba(255,255,255,.4)', fontSize: '.78rem', marginTop: 2 }}>{s}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="login-right">
        <div className="login-form-card">
          <div className="login-logo-large">
            <Shield size={26} color="var(--navy)" strokeWidth={2.5} />
          </div>
          <h2 className="login-heading">Connexion</h2>
          <p className="login-sub">Accédez à votre espace de gestion</p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Adresse email</label>
              <input
                className="form-control"
                type="email"
                placeholder="votre@email.ma"
                value={form.email}
                onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                required
                autoFocus
              />
            </div>
            <div className="form-group">
              <label className="form-label">Mot de passe</label>
              <div style={{ position: 'relative' }}>
                <input
                  className="form-control"
                  type={showPwd ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  required
                  style={{ paddingRight: 40 }}
                />
                <button type="button" onClick={() => setShowPwd(p => !p)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                  {showPwd ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              </div>
            </div>
            <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}>
              {loading ? <><span className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> Connexion...</> : 'Se connecter'}
            </button>
          </form>

          <div style={{ marginTop: 24, padding: '14px 16px', background: 'var(--cream-dark)', borderRadius: 'var(--r-md)', fontSize: '.78rem', color: 'var(--text-muted)' }}>
            <strong style={{ display: 'block', marginBottom: 4, color: 'var(--text-main)' }}>Comptes de démonstration</strong>
            Admin: admin@mutuelle.ma / password123<br />
            Médecin: k.benali@mutuelle.ma / password123
          </div>
        </div>
      </div>
    </div>
  );
}
