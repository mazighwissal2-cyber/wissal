import { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import { Modal, Loading, EmptyState, PageHeader, Pagination, TopBar, ConfirmDialog } from '../components/UI';
import { Plus, Search, Edit2, Eye, Stethoscope, Calendar, ChevronRight, Trash2 } from 'lucide-react';

const EMPTY_FORM = { name: '', email: '', password: '', specialite: '', telephone: '', cabinet_adresse: '' };
const EMPTY_AVAIL = { date: '', heure_debut: '', heure_fin: '', duree_consultation: 30 };

export default function DoctorsPage() {
  const [doctors, setDoctors]     = useState([]);
  const [meta, setMeta]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [page, setPage]           = useState(1);
  const [modal, setModal]         = useState(null);
  const [selected, setSelected]   = useState(null);
  const [form, setForm]           = useState(EMPTY_FORM);
  const [availForm, setAvailForm] = useState(EMPTY_AVAIL);
  const [availabilities, setAvailabilities] = useState([]);
  const [errors, setErrors]       = useState({});
  const [saving, setSaving]       = useState(false);
  const [confirm, setConfirm]     = useState(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/doctors', { params: { search, page, per_page: 10 } });
      setDoctors(r.data.data); setMeta(r.data);
    } finally { setLoading(false); }
  }, [search, page]);

  useEffect(() => { fetch(); }, [fetch]);

  const openCreate = () => { setForm(EMPTY_FORM); setErrors({}); setSelected(null); setModal('create'); };
  const openEdit   = (d) => { setForm({ name: d.user?.name, email: d.user?.email, password: '', specialite: d.specialite, telephone: d.telephone || '', cabinet_adresse: d.cabinet_adresse || '' }); setErrors({}); setSelected(d); setModal('edit'); };
  const openAvail  = async (d) => {
    setSelected(d); setAvailForm(EMPTY_AVAIL); setErrors({});
    const r = await api.get(`/doctors/${d.id}/availabilities`, { params: { upcoming: 1 } });
    setAvailabilities(r.data); setModal('avail');
  };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({});
    try {
      if (modal === 'create') await api.post('/doctors', form);
      else await api.put(`/doctors/${selected.id}`, form);
      setModal(null); fetch();
    } catch (err) {
      setErrors(err.response?.data?.errors || {});
    } finally { setSaving(false); }
  };

  const handleAddAvail = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({});
    try {
      const r = await api.post(`/doctors/${selected.id}/availabilities`, availForm);
      setAvailabilities(p => [...p, r.data].sort((a, b) => a.date.localeCompare(b.date)));
      setAvailForm(EMPTY_AVAIL);
    } catch (err) {
      setErrors(err.response?.data?.errors || { general: err.response?.data?.message });
    } finally { setSaving(false); }
  };

  const deleteAvail = async (availId) => {
    await api.delete(`/doctors/${selected.id}/availabilities/${availId}`);
    setAvailabilities(p => p.filter(a => a.id !== availId));
  };

  const sf = (name) => (e) => setForm(p => ({ ...p, [name]: e.target.value }));
  const saf = (name) => (e) => setAvailForm(p => ({ ...p, [name]: e.target.value }));

  return (
    <>
      <TopBar title="Médecins" />
      <div className="page-body">
        <PageHeader title="Médecins" subtitle="Gestion des médecins contrôleurs"
          action={<button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Nouveau médecin</button>} />

        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-body">
            <div className="search-bar">
              <Search className="search-icon" size={16} />
              <input className="form-control" placeholder="Nom, email, spécialité..." value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
          </div>
        </div>

        <div className="card">
          {loading ? <Loading /> : doctors.length === 0 ? (
            <EmptyState icon={Stethoscope} title="Aucun médecin" description="Ajoutez un médecin contrôleur."
              action={<button className="btn btn-primary" onClick={openCreate}><Plus size={16} />Ajouter</button>} />
          ) : (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Médecin</th><th>Spécialité</th><th>Email</th><th>Téléphone</th><th>RDV</th><th>Statut</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {doctors.map(d => (
                      <tr key={d.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--teal-dim)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.75rem', fontWeight: 700, color: 'var(--teal)' }}>
                              {d.user?.name?.split(' ').map(w => w[0]).slice(0, 2).join('')}
                            </div>
                            <strong>{d.user?.name}</strong>
                          </div>
                        </td>
                        <td>{d.specialite}</td>
                        <td>{d.user?.email}</td>
                        <td>{d.telephone || '—'}</td>
                        <td>{d.rendez_vous_count}</td>
                        <td>
                          <span style={{ fontSize: '.75rem', fontWeight: 600, padding: '3px 10px', borderRadius: 99, background: d.is_active ? 'rgba(16,185,129,.12)' : 'rgba(107,114,153,.1)', color: d.is_active ? '#059669' : '#6b7280' }}>
                            {d.is_active ? 'Actif' : 'Inactif'}
                          </span>
                        </td>
                        <td>
                          <div className="flex-center gap-2">
                            <button className="btn btn-ghost btn-sm" onClick={() => openAvail(d)} title="Disponibilités"><Calendar size={15} /></button>
                            <button className="btn btn-ghost btn-sm" onClick={() => openEdit(d)} title="Modifier"><Edit2 size={15} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={meta} onPageChange={setPage} />
            </>
          )}
        </div>
      </div>

      {/* Create/Edit modal */}
      {(modal === 'create' || modal === 'edit') && (
        <Modal title={modal === 'create' ? 'Nouveau médecin' : 'Modifier le médecin'} onClose={() => setModal(null)} size="modal-lg">
          <form onSubmit={handleSave}>
            <div className="modal-body">
              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label className="form-label">Nom complet *</label>
                  <input className="form-control" value={form.name} onChange={sf('name')} required />
                  {errors.name && <div className="form-error">{errors.name[0]}</div>}
                </div>
                <div className="form-group">
                  <label className="form-label">Email *</label>
                  <input className="form-control" type="email" value={form.email} onChange={sf('email')} required />
                  {errors.email && <div className="form-error">{errors.email[0]}</div>}
                </div>
              </div>
              {modal === 'create' && (
                <div className="form-group">
                  <label className="form-label">Mot de passe *</label>
                  <input className="form-control" type="password" value={form.password} onChange={sf('password')} required minLength={8} />
                  {errors.password && <div className="form-error">{errors.password[0]}</div>}
                </div>
              )}
              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label className="form-label">Spécialité *</label>
                  <input className="form-control" value={form.specialite} onChange={sf('specialite')} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Téléphone</label>
                  <input className="form-control" value={form.telephone} onChange={sf('telephone')} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Adresse du cabinet</label>
                <input className="form-control" value={form.cabinet_adresse} onChange={sf('cabinet_adresse')} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Annuler</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Enregistrement...' : 'Enregistrer'}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Availabilities modal */}
      {modal === 'avail' && selected && (
        <Modal title={`Disponibilités — ${selected.user?.name}`} onClose={() => setModal(null)} size="modal-lg">
          <div className="modal-body">
            {/* Add new slot */}
            <form onSubmit={handleAddAvail}>
              <div style={{ background: 'var(--cream)', borderRadius: 'var(--r-md)', padding: 16, marginBottom: 20 }}>
                <div style={{ fontWeight: 700, marginBottom: 12, fontSize: '.9rem' }}>Ajouter une disponibilité</div>
                {errors.general && <div className="alert alert-error">{errors.general}</div>}
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Date *</label>
                    <input className="form-control" type="date" value={availForm.date} onChange={saf('date')} required min={new Date().toISOString().slice(0, 10)} />
                    {errors.date && <div className="form-error">{errors.date[0]}</div>}
                  </div>
                  <div className="form-group">
                    <label className="form-label">Durée consultation (min)</label>
                    <input className="form-control" type="number" value={availForm.duree_consultation} onChange={saf('duree_consultation')} min={10} max={120} />
                  </div>
                </div>
                <div className="form-grid form-grid-2">
                  <div className="form-group">
                    <label className="form-label">Heure début *</label>
                    <input className="form-control" type="time" value={availForm.heure_debut} onChange={saf('heure_debut')} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Heure fin *</label>
                    <input className="form-control" type="time" value={availForm.heure_fin} onChange={saf('heure_fin')} required />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}><Plus size={14} /> Ajouter</button>
              </div>
            </form>

            {/* List */}
            <div style={{ fontWeight: 700, marginBottom: 10 }}>Créneaux à venir ({availabilities.length})</div>
            {availabilities.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '.875rem' }}>Aucune disponibilité configurée.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {availabilities.map(a => (
                  <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', background: 'var(--white)' }}>
                    <Calendar size={16} color="var(--teal)" />
                    <div style={{ flex: 1 }}>
                      <strong style={{ fontSize: '.875rem' }}>{a.date}</strong>
                      <span style={{ color: 'var(--text-muted)', fontSize: '.8rem', marginLeft: 10 }}>{a.heure_debut} – {a.heure_fin} · {a.duree_consultation} min/consultation</span>
                    </div>
                    <button className="btn btn-danger btn-sm" onClick={() => deleteAvail(a.id)}><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setModal(null)}>Fermer</button>
          </div>
        </Modal>
      )}
    </>
  );
}
