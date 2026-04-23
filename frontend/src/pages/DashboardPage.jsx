import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { Loading, Badge, TopBar } from '../components/UI';
import {
  CalendarDays, CheckCircle2, Clock, XCircle, Users,
  FolderOpen, Stethoscope, TrendingUp
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

const DECISION_COLORS = {
  remboursement_accorde:    '#10b981',
  remboursement_partiel:    '#3b82f6',
  remboursement_refuse:     '#ef4444',
  expertise_complementaire: '#f59e0b',
};
const DECISION_LABELS = {
  remboursement_accorde:    'Accordé',
  remboursement_partiel:    'Partiel',
  remboursement_refuse:     'Refusé',
  expertise_complementaire: 'Expertise',
};

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [stats, setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/stats').then(r => setStats(r.data)).finally(() => setLoading(false));
  }, []);

  if (loading) return <><TopBar title="Tableau de bord" /><Loading /></>;
  if (!stats)  return null;

  const statCards = [
    { label: 'Total Rendez-vous', value: stats.rdv.total,    icon: CalendarDays,  color: '#3b82f6', bg: 'rgba(59,130,246,.1)' },
    { label: 'Planifiés',         value: stats.rdv.planifies, icon: Clock,         color: '#f59e0b', bg: 'rgba(245,158,11,.1)' },
    { label: 'Complétés',         value: stats.rdv.completes, icon: CheckCircle2,  color: '#10b981', bg: 'rgba(16,185,129,.1)' },
    { label: 'Annulés / Absents', value: stats.rdv.annules + stats.rdv.absents, icon: XCircle, color: '#ef4444', bg: 'rgba(239,68,68,.1)' },
  ];

  if (isAdmin()) {
    statCards.push(
      { label: 'Adhérents', value: stats.total_adherents, icon: Users,      color: '#8b5cf6', bg: 'rgba(139,92,246,.1)' },
      { label: 'Dossiers',  value: stats.total_dossiers,  icon: FolderOpen, color: '#06b6d4', bg: 'rgba(6,182,212,.1)' },
    );
  }

  const pieData = (stats.decisions || []).map(d => ({
    name:  DECISION_LABELS[d.decision] || d.decision,
    value: d.total,
    color: DECISION_COLORS[d.decision] || '#9ca3af',
  }));

  const monthData = (stats.rdv.per_month || []).map(m => ({
    month: m.month,
    total: m.total,
  }));

  return (
    <>
      <TopBar title="Tableau de bord">
        <span style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>
          {format(new Date(), "EEEE d MMMM yyyy", { locale: fr })}
        </span>
      </TopBar>

      <div className="page-body">
        {/* Welcome */}
        <div style={{ marginBottom: 28 }}>
          <h1 className="page-title">Bonjour, {user?.name.split(' ')[0]} 👋</h1>
          <p className="page-sub">Voici un aperçu de l'activité de votre plateforme.</p>
        </div>

        {/* Stat cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16, marginBottom: 28 }}>
          {statCards.map(({ label, value, icon: Icon, color, bg }) => (
            <div className="stat-card" key={label}>
              <div className="stat-icon" style={{ background: bg }}>
                <Icon size={20} color={color} />
              </div>
              <div className="stat-value">{value}</div>
              <div className="stat-label" style={{ marginTop: 4, marginBottom: 0 }}>{label}</div>
            </div>
          ))}
        </div>

        {/* Charts row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20, marginBottom: 24 }}>
          {/* Area chart */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Rendez-vous / 6 derniers mois</span>
              <TrendingUp size={18} color="var(--teal)" />
            </div>
            <div className="card-body" style={{ paddingTop: 16 }}>
              {monthData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={monthData}>
                    <defs>
                      <linearGradient id="tealGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#00c2a0" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#00c2a0" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                    <Area type="monotone" dataKey="total" stroke="#00c2a0" strokeWidth={2} fill="url(#tealGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: '.85rem' }}>Pas encore de données</div>
              )}
            </div>
          </div>

          {/* Pie chart */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Décisions médicales</span>
            </div>
            <div className="card-body" style={{ paddingTop: 8 }}>
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} dataKey="value">
                      {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Legend iconSize={10} iconType="circle" formatter={v => <span style={{ fontSize: 11 }}>{v}</span>} />
                    <Tooltip formatter={v => [v, 'Total']} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: '.85rem' }}>Aucun résultat enregistré</div>
              )}
            </div>
          </div>
        </div>

        {/* Today's appointments */}
        <div className="card">
          <div className="card-header" style={{ paddingBottom: 16 }}>
            <span className="card-title">Rendez-vous d'aujourd'hui</span>
            <span style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>{stats.rdv.today?.length || 0} planifié(s)</span>
          </div>
          {stats.rdv.today?.length > 0 ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Heure</th><th>Référence</th><th>Adhérent</th><th>Médecin</th><th>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.rdv.today.map(rdv => (
                    <tr key={rdv.id}>
                      <td><strong>{rdv.heure_rdv?.slice(0, 5)}</strong></td>
                      <td style={{ fontFamily: 'monospace', fontSize: '.8rem' }}>{rdv.reference}</td>
                      <td>{rdv.dossier?.adherent?.prenom} {rdv.dossier?.adherent?.nom}</td>
                      <td>{rdv.doctor?.user?.name}</td>
                      <td><Badge status={rdv.statut} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card-body">
              <p style={{ color: 'var(--text-muted)', fontSize: '.875rem', textAlign: 'center', padding: '20px 0' }}>
                Aucun rendez-vous planifié pour aujourd'hui.
              </p>
            </div>
          )}
        </div>

        {/* Admin: dossiers par statut */}
        {isAdmin() && stats.dossiers_par_statut && (
          <div className="card" style={{ marginTop: 20 }}>
            <div className="card-header"><span className="card-title">Dossiers récents</span></div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>N° Dossier</th><th>Adhérent</th><th>Type de soin</th><th>Montant réclamé</th><th>Statut</th></tr>
                </thead>
                <tbody>
                  {(stats.recent_dossiers || []).map(d => (
                    <tr key={d.id}>
                      <td style={{ fontFamily: 'monospace', fontSize: '.8rem' }}>{d.numero_dossier}</td>
                      <td>{d.adherent?.prenom} {d.adherent?.nom}</td>
                      <td>{d.type_soin}</td>
                      <td>{Number(d.montant_reclame).toLocaleString('fr-MA')} MAD</td>
                      <td><Badge status={d.statut} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
