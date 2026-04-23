import { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import { Modal, Badge, Loading, EmptyState, PageHeader, Pagination, TopBar, ConfirmDialog } from '../components/UI';
import { Plus, Search, Edit2, Trash2, Eye, FolderOpen } from 'lucide-react';

const STATUTS = ['en_attente', 'selectionne', 'contre_visite_requise', 'clos'];
const STATUT_LABELS = { en_attente: 'En attente', selectionne: 'Sélectionné', contre_visite_requise: 'Contre-visite requise', clos: 'Clos' };

const EMPTY_FORM = {
  adherent_id: '', type_soin: '', montant_reclame: '', montant_liquide: '',
  date_liquidation: '', statut: 'contre_visite_requise', motif_controle: '', notes: ''
};

export default function DossiersPage() {
  const [dossiers, setDossiers]   = useState([]);
  const [adherents, setAdherents] = useState([]);
  const [meta, setMeta]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [filterStatut, setFilter] = useState('');
  const [page, setPage]           = useState(1);
  const [modal, setModal]         = useState(null);
  const [selected, setSelected]   = useState(null);
  const [form, setForm]           = useState(EMPTY_FORM);
  const [errors, setErrors]       = useState({});
  const [saving, setSaving]       = useState(false);
  const [confirm, setConfirm]     = useState(null);

  const fetchDossiers = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/dossiers', { params: { search, page, per_page: 10, statut: filterStatut || undefined } });
      setDossiers(r.data.data);
      setMeta(r.data);
    } finally { setLoading(false); }
  }, [search, page, filterStatut]);

  useEffect(() => { fetchDossiers(); }, [fetchDossiers]);
  useEffect(() => {
    api.get('/adherents', { params: { per_page: 200 } }).then(r => setAdherents(r.data.data));
  }, []);

  const openCreate = () => { setForm(EMPTY_FORM); setErrors({}); setSelected(null); setModal('create'); };
  const openEdit   = (d) => {
    setForm({ ...d, date_liquidation: d.date_liquidation?.slice(0, 10) || '', adherent_id: d.adherent_id });
    setErrors({}); setSelected(d); setModal('edit');
  };
  const openView = async (d) => {
    const r = await api.get(`/dossiers/${d.id}`);
    setSelected(r.data); setModal('view');
  };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({});
    try {
      if (modal === 'create') await api.post('/dossiers', form);
      else await api.put(`/dossiers/${selected.id}`, form);
      setModal(null); fetchDossiers();
    } catch (err) {
      setErrors(err.response?.data?.errors || {});
    } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    await api.delete(`/dossiers/${id}`);
    setConfirm(null); fetchDossiers();
  };

  const sf = (name) => (e) => setForm(p => ({ ...p, [name]: e.target.value }));

  return (
    <>
      <TopBar title="Dossiers" />
      <div className="page-body">
        <PageHeader title="Dossiers médicaux" subtitle="Gestion des dossiers sélectionnés pour contrôle"
          action={<button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Nouveau dossier</button>} />

        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-body" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div className="search-bar">
              <Search className="search-icon" size={16} />
              <input className="form-control" placeholder="N° dossier, adhérent..." value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <select className="form-control" style={{ width: 200 }} value={filterStatut} onChange={e => { setFilter(e.target.value); setPage(1); }}>
              <option value="">Tous les statuts</option>
              {STATUTS.map(s => <option key={s} value={s}>{STATUT_LABELS[s]}</option>)}
            </select>
          </div>
        </div>

        <div className="card">
          {loading ? <Loading /> : dossiers.length === 0 ? (
            <EmptyState icon={FolderOpen} title="Aucun dossier" description="Aucun dossier ne correspond à vos critères."
              action={<button className="btn btn-primary" onClick={openCreate}><Plus size={16} />Nouveau</button>} />
          ) : (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>N° Dossier</th><th>Adhérent</th><th>Type de soin</th><th>Montant réclamé</th><th>Montant liquidé</th><th>Statut</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {dossiers.map(d => (
                      <tr key={d.id}>
                        <td><span style={{ fontFamily: 'monospace', fontSize: '.8rem', color: 'var(--teal)' }}>{d.numero_dossier}</span></td>
                        <td><strong>{d.adherent?.prenom} {d.adherent?.nom}</strong><br /><span style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>{d.adherent?.cin}</span></td>
                        <td>{d.type_soin}</td>
                        <td>{Number(d.montant_reclame).toLocaleString('fr-MA')} MAD</td>
                        <td>{Number(d.montant_liquide).toLocaleString('fr-MA')} MAD</td>
                        <td><Badge status={d.statut} /></td>
                        <td>
                          <div className="flex-center gap-2">
                            <button className="btn btn-ghost btn-sm" onClick={() => openView(d)}><Eye size={15} /></button>
                            <button className="btn btn-ghost btn-sm" onClick={() => openEdit(d)}><Edit2 size={15} /></button>
                            <button className="btn btn-danger btn-sm" onClick={() => setConfirm(d.id)}><Trash2 size={15} /></button>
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

      {/* Create/Edit */}
      {(modal === 'create' || modal === 'edit') && (
        <Modal title={modal === 'create' ? 'Nouveau dossier' : 'Modifier le dossier'} onClose={() => setModal(null)} size="modal-lg">
          <form onSubmit={handleSave}>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Adhérent *</label>
                <select className="form-control" value={form.adherent_id} onChange={sf('adherent_id')} required disabled={modal === 'edit'}>
                  <option value="">Sélectionner un adhérent...</option>
                  {adherents.map(a => <option key={a.id} value={a.id}>{a.prenom} {a.nom} — {a.cin}</option>)}
                </select>
                {errors.adherent_id && <div className="form-error">{errors.adherent_id[0]}</div>}
              </div>
              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label className="form-label">Type de soin *</label>
                  <input className="form-control" value={form.type_soin} onChange={sf('type_soin')} required />
                  {errors.type_soin && <div className="form-error">{errors.type_soin[0]}</div>}
                </div>
                <div className="form-group">
                  <label className="form-label">Date de liquidation *</label>
                  <input className="form-control" type="date" value={form.date_liquidation} onChange={sf('date_liquidation')} required />
                </div>
              </div>
              <div className="form-grid form-grid-2">
                <div className="form-group">
                  <label className="form-label">Montant réclamé (MAD) *</label>
                  <input className="form-control" type="number" step="0.01" value={form.montant_reclame} onChange={sf('montant_reclame')} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Montant liquidé (MAD) *</label>
                  <input className="form-control" type="number" step="0.01" value={form.montant_liquide} onChange={sf('montant_liquide')} required />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Statut</label>
                <select className="form-control" value={form.statut} onChange={sf('statut')}>
                  {STATUTS.map(s => <option key={s} value={s}>{STATUT_LABELS[s]}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Motif du contrôle</label>
                <textarea className="form-control" value={form.motif_controle} onChange={sf('motif_controle')} rows={3} />
              </div>
              <div className="form-group">
                <label className="form-label">Notes internes</label>
                <textarea className="form-control" value={form.notes} onChange={sf('notes')} rows={2} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Annuler</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Enregistrement...' : 'Enregistrer'}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* View */}
      {modal === 'view' && selected && (
        <Modal title="Détail du dossier" onClose={() => setModal(null)} size="modal-lg">
          <div className="modal-body">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px', marginBottom: 20 }}>
              {[
                ['N° Dossier', selected.numero_dossier],
                ['Adhérent', `${selected.adherent?.prenom} ${selected.adherent?.nom}`],
                ['CIN', selected.adherent?.cin],
                ['Type de soin', selected.type_soin],
                ['Montant réclamé', `${Number(selected.montant_reclame).toLocaleString('fr-MA')} MAD`],
                ['Montant liquidé', `${Number(selected.montant_liquide).toLocaleString('fr-MA')} MAD`],
                ['Date liquidation', selected.date_liquidation],
                ['Statut', ''],
              ].map(([k, v]) => (
                <div key={k}>
                  <div style={{ fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text-muted)', marginBottom: 2 }}>{k}</div>
                  {k === 'Statut' ? <Badge status={selected.statut} /> : <div style={{ fontWeight: 500 }}>{v || '—'}</div>}
                </div>
              ))}
            </div>
            {selected.motif_controle && (
              <div style={{ background: 'var(--cream)', borderRadius: 'var(--r-md)', padding: 14, marginBottom: 12 }}>
                <div style={{ fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 4 }}>Motif du contrôle</div>
                <p style={{ fontSize: '.875rem' }}>{selected.motif_controle}</p>
              </div>
            )}
            {selected.rendez_vous?.length > 0 && (
              <>
                <div style={{ fontWeight: 700, marginBottom: 10, marginTop: 8 }}>Rendez-vous ({selected.rendez_vous.length})</div>
                {selected.rendez_vous.map(rdv => (
                  <div key={rdv.id} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', marginBottom: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '.875rem' }}>{rdv.date_rdv} à {rdv.heure_rdv?.slice(0, 5)}</div>
                      <div style={{ fontSize: '.78rem', color: 'var(--text-muted)' }}>{rdv.doctor?.user?.name}</div>
                    </div>
                    <Badge status={rdv.statut} />
                  </div>
                ))}
              </>
            )}
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setModal(null)}>Fermer</button>
          </div>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog message="Supprimer ce dossier ?" onConfirm={() => handleDelete(confirm)} onCancel={() => setConfirm(null)} danger />
      )}
    </>
  );
}
