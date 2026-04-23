import { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal, Badge, Loading, EmptyState, PageHeader, Pagination, TopBar, ConfirmDialog } from '../components/UI';
import { Plus, Search, Edit2, Eye, CalendarDays } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

const STATUTS   = ['planifie', 'complete', 'annule', 'absent'];
const STAT_LABELS = { planifie: 'Planifié', complete: 'Complété', annule: 'Annulé', absent: 'Absent' };
const EMPTY_FORM = { dossier_id: '', doctor_id: '', date_rdv: '', heure_rdv: '', notes_rdv: '' };

export default function RendezVousPage() {
  const { isAdmin }              = useAuth();
  const [rdvs, setRdvs]          = useState([]);
  const [meta, setMeta]          = useState(null);
  const [loading, setLoading]    = useState(true);
  const [search, setSearch]      = useState('');
  const [filterStat, setFilter]  = useState('');
  const [page, setPage]          = useState(1);
  const [modal, setModal]        = useState(null);
  const [selected, setSelected]  = useState(null);
  const [form, setForm]          = useState(EMPTY_FORM);
  const [errors, setErrors]      = useState({});
  const [saving, setSaving]      = useState(false);
  const [confirm, setConfirm]    = useState(null);

  // Dropdowns
  const [dossiers, setDossiers]  = useState([]);
  const [doctors, setDoctors]    = useState([]);
  const [slots, setSlots]        = useState([]);
  const [slotsLoading, setSL]    = useState(false);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/rendez-vous', { params: { search, page, per_page: 10, statut: filterStat || undefined } });
      setRdvs(r.data.data); setMeta(r.data);
    } finally { setLoading(false); }
  }, [search, page, filterStat]);

  useEffect(() => { fetch(); }, [fetch]);

  useEffect(() => {
    if (!isAdmin()) return;
    api.get('/dossiers', { params: { per_page: 200, statut: 'contre_visite_requise' } }).then(r => setDossiers(r.data.data));
    api.get('/doctors', { params: { per_page: 100 } }).then(r => setDoctors(r.data.data));
  }, [isAdmin]);

  // Fetch time slots when doctor + date selected
  useEffect(() => {
    if (!form.doctor_id || !form.date_rdv) { setSlots([]); return; }
    setSL(true);
    api.get(`/doctors/${form.doctor_id}/slots`, { params: { date: form.date_rdv } })
      .then(r => setSlots(r.data.slots || []))
      .catch(() => setSlots([]))
      .finally(() => setSL(false));
  }, [form.doctor_id, form.date_rdv]);

  const sf = (name) => (e) => setForm(p => ({ ...p, [name]: e.target.value }));

  const openCreate = () => { setForm(EMPTY_FORM); setErrors({}); setSelected(null); setSlots([]); setModal('create'); };
  const openEdit   = (r) => { setSelected(r); setForm({ statut: r.statut, notes_rdv: r.notes_rdv || '' }); setErrors({}); setModal('edit'); };
  const openView   = async (r) => {
    const res = await api.get(`/rendez-vous/${r.id}`);
    setSelected(res.data); setModal('view');
  };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({});
    try {
      if (modal === 'create') await api.post('/rendez-vous', form);
      else await api.put(`/rendez-vous/${selected.id}`, form);
      setModal(null); fetch();
    } catch (err) {
      setErrors(err.response?.data?.errors || { general: err.response?.data?.message });
    } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    await api.delete(`/rendez-vous/${id}`);
    setConfirm(null); fetch();
  };

  return (
    <>
      <TopBar title="Rendez-vous" />
      <div className="page-body">
        <PageHeader title="Rendez-vous" subtitle="Planification des contre-visites médicales"
          action={isAdmin() && <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Nouveau RDV</button>} />

        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-body" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div className="search-bar">
              <Search className="search-icon" size={16} />
              <input className="form-control" placeholder="Référence, adhérent..." value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <select className="form-control" style={{ width: 180 }} value={filterStat} onChange={e => { setFilter(e.target.value); setPage(1); }}>
              <option value="">Tous les statuts</option>
              {STATUTS.map(s => <option key={s} value={s}>{STAT_LABELS[s]}</option>)}
            </select>
          </div>
        </div>

        <div className="card">
          {loading ? <Loading /> : rdvs.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Aucun rendez-vous" description="Commencez par créer un rendez-vous."
              action={isAdmin() && <button className="btn btn-primary" onClick={openCreate}><Plus size={16} />Créer</button>} />
          ) : (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Référence</th><th>Adhérent</th><th>Médecin</th><th>Date & Heure</th><th>Statut</th><th>Résultat</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {rdvs.map(r => (
                      <tr key={r.id}>
                        <td><span style={{ fontFamily: 'monospace', fontSize: '.78rem', color: 'var(--teal)' }}>{r.reference}</span></td>
                        <td><strong>{r.dossier?.adherent?.prenom} {r.dossier?.adherent?.nom}</strong></td>
                        <td>{r.doctor?.user?.name}</td>
                        <td>
                          <strong>{r.date_rdv}</strong>
                          <span style={{ color: 'var(--text-muted)', marginLeft: 6 }}>{r.heure_rdv?.slice(0, 5)}</span>
                        </td>
                        <td><Badge status={r.statut} /></td>
                        <td>
                          {r.resultat
                            ? <span style={{ fontSize: '.75rem', color: '#059669', fontWeight: 600 }}>✓ Saisie</span>
                            : <span style={{ fontSize: '.75rem', color: 'var(--text-light)' }}>—</span>
                          }
                        </td>
                        <td>
                          <div className="flex-center gap-2">
                            <button className="btn btn-ghost btn-sm" onClick={() => openView(r)}><Eye size={15} /></button>
                            <button className="btn btn-ghost btn-sm" onClick={() => openEdit(r)}><Edit2 size={15} /></button>
                            {isAdmin() && <button className="btn btn-danger btn-sm" onClick={() => setConfirm(r.id)}>✕</button>}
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

      {/* Create modal */}
      {modal === 'create' && (
        <Modal title="Nouveau rendez-vous" onClose={() => setModal(null)} size="modal-lg">
          <form onSubmit={handleSave}>
            <div className="modal-body">
              {errors.general && <div className="alert alert-error">{errors.general}</div>}
              <div className="form-group">
                <label className="form-label">Dossier *</label>
                <select className="form-control" value={form.dossier_id} onChange={sf('dossier_id')} required>
                  <option value="">Sélectionner un dossier...</option>
                  {dossiers.map(d => <option key={d.id} value={d.id}>{d.numero_dossier} — {d.adherent?.prenom} {d.adherent?.nom}</option>)}
                </select>
              </div>
              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label className="form-label">Médecin *</label>
                  <select className="form-control" value={form.doctor_id} onChange={sf('doctor_id')} required>
                    <option value="">Sélectionner un médecin...</option>
                    {doctors.map(d => <option key={d.id} value={d.id}>{d.user?.name} — {d.specialite}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Date *</label>
                  <input className="form-control" type="date" value={form.date_rdv} onChange={sf('date_rdv')} required min={new Date().toISOString().slice(0, 10)} />
                </div>
              </div>

              {/* Time slot picker */}
              {form.doctor_id && form.date_rdv && (
                <div className="form-group">
                  <label className="form-label">Créneau horaire *</label>
                  {slotsLoading ? <div style={{ fontSize: '.85rem', color: 'var(--text-muted)' }}>Chargement des créneaux...</div> :
                    slots.length === 0 ? <div className="alert alert-info">Aucun créneau disponible ce jour.</div> : (
                      <div className="slots-grid">
                        {slots.map(s => (
                          <button type="button" key={s.time}
                            className={`time-slot ${s.available ? (form.heure_rdv === s.time ? 'selected' : 'available') : 'booked'}`}
                            onClick={() => s.available && setForm(p => ({ ...p, heure_rdv: s.time }))}
                          >{s.time}</button>
                        ))}
                      </div>
                    )
                  }
                  {errors.heure_rdv && <div className="form-error">{errors.heure_rdv[0]}</div>}
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea className="form-control" value={form.notes_rdv} onChange={sf('notes_rdv')} rows={2} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Annuler</button>
              <button type="submit" className="btn btn-primary" disabled={saving || !form.heure_rdv}>{saving ? 'Enregistrement...' : 'Planifier'}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit status modal */}
      {modal === 'edit' && selected && (
        <Modal title="Modifier le statut" onClose={() => setModal(null)}>
          <form onSubmit={handleSave}>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Statut</label>
                <select className="form-control" value={form.statut} onChange={sf('statut')}>
                  {STATUTS.map(s => <option key={s} value={s}>{STAT_LABELS[s]}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <textarea className="form-control" value={form.notes_rdv} onChange={sf('notes_rdv')} rows={3} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Annuler</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Mise à jour...' : 'Mettre à jour'}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* View modal */}
      {modal === 'view' && selected && (
        <Modal title="Détail du rendez-vous" onClose={() => setModal(null)} size="modal-lg">
          <div className="modal-body">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px', marginBottom: 16 }}>
              {[
                ['Référence', selected.reference],
                ['Adhérent', `${selected.dossier?.adherent?.prenom} ${selected.dossier?.adherent?.nom}`],
                ['N° Dossier', selected.dossier?.numero_dossier],
                ['Médecin', selected.doctor?.user?.name],
                ['Date', selected.date_rdv],
                ['Heure', selected.heure_rdv?.slice(0, 5)],
              ].map(([k, v]) => (
                <div key={k}>
                  <div style={{ fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text-muted)', marginBottom: 2 }}>{k}</div>
                  <div style={{ fontWeight: 500 }}>{v}</div>
                </div>
              ))}
              <div>
                <div style={{ fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text-muted)', marginBottom: 2 }}>Statut</div>
                <Badge status={selected.statut} />
              </div>
            </div>

            {selected.resultat && (
              <div style={{ background: 'var(--cream)', borderRadius: 'var(--r-md)', padding: 16, marginTop: 16 }}>
                <div style={{ fontWeight: 700, marginBottom: 12 }}>Résultat médical</div>
                <div style={{ display: 'grid', gap: 10 }}>
                  <div><span style={{ fontSize: '.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>DÉCISION: </span><Badge status={selected.resultat.decision} /></div>
                  <div><span style={{ fontSize: '.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>OBSERVATIONS: </span><p style={{ marginTop: 4, fontSize: '.875rem' }}>{selected.resultat.observations}</p></div>
                  {selected.resultat.montant_valide && (
                    <div><span style={{ fontSize: '.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>MONTANT VALIDÉ: </span><strong>{Number(selected.resultat.montant_valide).toLocaleString('fr-MA')} MAD</strong></div>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setModal(null)}>Fermer</button>
          </div>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog message="Supprimer ce rendez-vous ?" onConfirm={() => handleDelete(confirm)} onCancel={() => setConfirm(null)} danger />
      )}
    </>
  );
}
