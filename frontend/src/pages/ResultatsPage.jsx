import { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal, Badge, Loading, EmptyState, PageHeader, Pagination, TopBar } from '../components/UI';
import { Plus, Search, Eye, ClipboardList } from 'lucide-react';

const DECISIONS = [
  { value: 'remboursement_accorde',     label: 'Remboursement accordé' },
  { value: 'remboursement_partiel',     label: 'Remboursement partiel' },
  { value: 'remboursement_refuse',      label: 'Remboursement refusé' },
  { value: 'expertise_complementaire',  label: 'Expertise complémentaire' },
];

const EMPTY_FORM = { rendez_vous_id: '', observations: '', decision: '', montant_valide: '', recommandations: '' };

export default function ResultatsPage() {
  const { isAdmin, isDoctor, user } = useAuth();
  const [resultats, setResultats]   = useState([]);
  const [meta, setMeta]             = useState(null);
  const [loading, setLoading]       = useState(true);
  const [page, setPage]             = useState(1);
  const [modal, setModal]           = useState(null);
  const [selected, setSelected]     = useState(null);
  const [form, setForm]             = useState(EMPTY_FORM);
  const [errors, setErrors]         = useState({});
  const [saving, setSaving]         = useState(false);

  // For doctor: pending appointments needing a result
  const [pendingRdvs, setPendingRdvs] = useState([]);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/resultats', { params: { page, per_page: 10 } });
      setResultats(r.data.data); setMeta(r.data);
    } finally { setLoading(false); }
  }, [page]);

  useEffect(() => { fetch(); }, [fetch]);

  useEffect(() => {
    if (!isDoctor()) return;
    // Fetch completed appointments without results for this doctor
    api.get('/rendez-vous', { params: { statut: 'planifie', per_page: 100 } })
      .then(r => setPendingRdvs(r.data.data.filter(rdv => !rdv.resultat)));
  }, [isDoctor]);

  const openCreate = () => { setForm(EMPTY_FORM); setErrors({}); setModal('create'); };
  const openView   = (r) => { setSelected(r); setModal('view'); };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({});
    try {
      await api.post('/resultats', form);
      setModal(null); fetch();
    } catch (err) {
      setErrors(err.response?.data?.errors || { general: err.response?.data?.message });
    } finally { setSaving(false); }
  };

  const sf = (name) => (e) => setForm(p => ({ ...p, [name]: e.target.value }));

  return (
    <>
      <TopBar title="Résultats médicaux" />
      <div className="page-body">
        <PageHeader title="Résultats médicaux" subtitle="Décisions et observations post-consultation"
          action={isDoctor() && <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Saisir un résultat</button>} />

        <div className="card">
          {loading ? <Loading /> : resultats.length === 0 ? (
            <EmptyState icon={ClipboardList} title="Aucun résultat" description="Les résultats médicaux apparaîtront ici après les consultations."
              action={isDoctor() && <button className="btn btn-primary" onClick={openCreate}><Plus size={16} />Saisir</button>} />
          ) : (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>Date</th><th>Adhérent</th><th>Médecin</th><th>Décision</th><th>Montant validé</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {resultats.map(r => (
                      <tr key={r.id}>
                        <td>{r.date_resultat?.slice(0, 10)}</td>
                        <td><strong>{r.rendez_vous?.dossier?.adherent?.prenom} {r.rendez_vous?.dossier?.adherent?.nom}</strong></td>
                        <td>{r.doctor?.user?.name}</td>
                        <td><Badge status={r.decision} /></td>
                        <td>
                          {r.montant_valide
                            ? <strong>{Number(r.montant_valide).toLocaleString('fr-MA')} MAD</strong>
                            : <span style={{ color: 'var(--text-light)' }}>—</span>}
                        </td>
                        <td>
                          <button className="btn btn-ghost btn-sm" onClick={() => openView(r)}><Eye size={15} /></button>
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

      {/* Saisir résultat */}
      {modal === 'create' && (
        <Modal title="Saisir un résultat médical" onClose={() => setModal(null)} size="modal-lg">
          <form onSubmit={handleSave}>
            <div className="modal-body">
              {errors.general && <div className="alert alert-error">{errors.general}</div>}

              <div className="form-group">
                <label className="form-label">Rendez-vous *</label>
                <select className="form-control" value={form.rendez_vous_id} onChange={sf('rendez_vous_id')} required>
                  <option value="">Sélectionner un rendez-vous...</option>
                  {pendingRdvs.map(rdv => (
                    <option key={rdv.id} value={rdv.id}>
                      {rdv.reference} — {rdv.dossier?.adherent?.prenom} {rdv.dossier?.adherent?.nom} — {rdv.date_rdv} {rdv.heure_rdv?.slice(0, 5)}
                    </option>
                  ))}
                </select>
                {errors.rendez_vous_id && <div className="form-error">{errors.rendez_vous_id[0]}</div>}
                {pendingRdvs.length === 0 && <div className="alert alert-info" style={{ marginTop: 8 }}>Aucun rendez-vous en attente de résultat.</div>}
              </div>

              <div className="form-group">
                <label className="form-label">Observations *</label>
                <textarea className="form-control" value={form.observations} onChange={sf('observations')} rows={4} required
                  placeholder="Décrire l'examen clinique, les constats médicaux..." />
                {errors.observations && <div className="form-error">{errors.observations[0]}</div>}
              </div>

              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label className="form-label">Décision *</label>
                  <select className="form-control" value={form.decision} onChange={sf('decision')} required>
                    <option value="">Choisir une décision...</option>
                    {DECISIONS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
                  </select>
                  {errors.decision && <div className="form-error">{errors.decision[0]}</div>}
                </div>
                <div className="form-group">
                  <label className="form-label">Montant validé (MAD)</label>
                  <input className="form-control" type="number" step="0.01" value={form.montant_valide} onChange={sf('montant_valide')}
                    placeholder="0.00" />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Recommandations</label>
                <textarea className="form-control" value={form.recommandations} onChange={sf('recommandations')} rows={3}
                  placeholder="Instructions, suivi médical recommandé..." />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Annuler</button>
              <button type="submit" className="btn btn-primary" disabled={saving || pendingRdvs.length === 0}>
                {saving ? 'Enregistrement...' : 'Enregistrer le résultat'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* View modal */}
      {modal === 'view' && selected && (
        <Modal title="Résultat médical" onClose={() => setModal(null)} size="modal-lg">
          <div className="modal-body">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px', marginBottom: 20 }}>
              {[
                ['Date', selected.date_resultat?.slice(0, 10)],
                ['Médecin', selected.doctor?.user?.name],
                ['Adhérent', `${selected.rendez_vous?.dossier?.adherent?.prenom || ''} ${selected.rendez_vous?.dossier?.adherent?.nom || ''}`],
                ['N° Dossier', selected.rendez_vous?.dossier?.numero_dossier],
              ].map(([k, v]) => (
                <div key={k}>
                  <div style={{ fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text-muted)', marginBottom: 2 }}>{k}</div>
                  <div style={{ fontWeight: 500 }}>{v || '—'}</div>
                </div>
              ))}
              <div>
                <div style={{ fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text-muted)', marginBottom: 2 }}>Décision</div>
                <Badge status={selected.decision} />
              </div>
              {selected.montant_valide && (
                <div>
                  <div style={{ fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text-muted)', marginBottom: 2 }}>Montant validé</div>
                  <strong>{Number(selected.montant_valide).toLocaleString('fr-MA')} MAD</strong>
                </div>
              )}
            </div>

            <div style={{ background: 'var(--cream)', borderRadius: 'var(--r-md)', padding: 16, marginBottom: 12 }}>
              <div style={{ fontWeight: 700, fontSize: '.85rem', marginBottom: 8, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '.04em' }}>Observations</div>
              <p style={{ fontSize: '.875rem', lineHeight: 1.7 }}>{selected.observations}</p>
            </div>

            {selected.recommandations && (
              <div style={{ background: 'var(--teal-dim)', borderRadius: 'var(--r-md)', padding: 16 }}>
                <div style={{ fontWeight: 700, fontSize: '.85rem', marginBottom: 8, color: 'var(--teal)', textTransform: 'uppercase', letterSpacing: '.04em' }}>Recommandations</div>
                <p style={{ fontSize: '.875rem', lineHeight: 1.7 }}>{selected.recommandations}</p>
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
