import { useState, useEffect, useCallback } from 'react';
import api from '../api/client';
import { Modal, Badge, Loading, EmptyState, PageHeader, Pagination, TopBar, ConfirmDialog } from '../components/UI';
import { Plus, Search, Edit2, Trash2, Eye, Users } from 'lucide-react';

const EMPTY_FORM = { nom: '', prenom: '', cin: '', telephone: '', email: '', date_naissance: '', adresse: '' };

export default function AdherentsPage() {
  const [adherents, setAdherents] = useState([]);
  const [meta, setMeta]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [page, setPage]           = useState(1);
  const [modal, setModal]         = useState(null); // null | 'create' | 'edit' | 'view'
  const [selected, setSelected]   = useState(null);
  const [form, setForm]           = useState(EMPTY_FORM);
  const [errors, setErrors]       = useState({});
  const [saving, setSaving]       = useState(false);
  const [confirm, setConfirm]     = useState(null);

  const fetchAdherents = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.get('/adherents', { params: { search, page, per_page: 10 } });
      setAdherents(r.data.data);
      setMeta(r.data);
    } finally { setLoading(false); }
  }, [search, page]);

  useEffect(() => { fetchAdherents(); }, [fetchAdherents]);

  const openCreate = () => { setForm(EMPTY_FORM); setErrors({}); setSelected(null); setModal('create'); };
  const openEdit   = (a) => { setForm({ ...a, date_naissance: a.date_naissance?.slice(0, 10) || '' }); setErrors({}); setSelected(a); setModal('edit'); };
  const openView   = (a) => { setSelected(a); setModal('view'); };

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({});
    try {
      if (modal === 'create') {
        await api.post('/adherents', form);
      } else {
        await api.put(`/adherents/${selected.id}`, form);
      }
      setModal(null); fetchAdherents();
    } catch (err) {
      setErrors(err.response?.data?.errors || {});
    } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    await api.delete(`/adherents/${id}`);
    setConfirm(null); fetchAdherents();
  };

  const F = ({ name, label, type = 'text', required = false }) => (
    <div className="form-group">
      <label className="form-label">{label}{required && ' *'}</label>
      <input className="form-control" type={type} value={form[name] || ''} onChange={e => setForm(p => ({ ...p, [name]: e.target.value }))} />
      {errors[name] && <div className="form-error">{errors[name][0]}</div>}
    </div>
  );

  return (
    <>
      <TopBar title="Adhérents" />
      <div className="page-body">
        <PageHeader
          title="Adhérents"
          subtitle="Gestion des adhérents de la mutuelle"
          action={<button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Nouvel adhérent</button>}
        />

        {/* Search */}
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-body" style={{ paddingBottom: 16 }}>
            <div className="search-bar">
              <Search className="search-icon" size={16} />
              <input className="form-control" placeholder="Rechercher par nom, CIN..." value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="card">
          {loading ? <Loading /> : adherents.length === 0 ? (
            <EmptyState icon={Users} title="Aucun adhérent" description="Commencez par ajouter un adhérent."
              action={<button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Ajouter</button>} />
          ) : (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr><th>N° Adhérent</th><th>Nom complet</th><th>CIN</th><th>Téléphone</th><th>Email</th><th>Dossiers</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {adherents.map(a => (
                      <tr key={a.id}>
                        <td><span style={{ fontFamily: 'monospace', fontSize: '.8rem', color: 'var(--teal)' }}>{a.numero_adherent}</span></td>
                        <td><strong>{a.prenom} {a.nom}</strong></td>
                        <td>{a.cin}</td>
                        <td>{a.telephone || '—'}</td>
                        <td>{a.email || '—'}</td>
                        <td><span style={{ fontWeight: 700 }}>{a.dossiers_count}</span></td>
                        <td>
                          <div className="flex-center gap-2">
                            <button className="btn btn-ghost btn-sm" onClick={() => openView(a)} title="Voir"><Eye size={15} /></button>
                            <button className="btn btn-ghost btn-sm" onClick={() => openEdit(a)} title="Modifier"><Edit2 size={15} /></button>
                            <button className="btn btn-danger btn-sm" onClick={() => setConfirm(a.id)} title="Supprimer"><Trash2 size={15} /></button>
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

      {/* Create / Edit modal */}
      {(modal === 'create' || modal === 'edit') && (
        <Modal title={modal === 'create' ? 'Nouvel adhérent' : 'Modifier l\'adhérent'} onClose={() => setModal(null)}>
          <form onSubmit={handleSave}>
            <div className="modal-body">
              <div className="form-grid form-grid-2">
                <F name="prenom" label="Prénom" required />
                <F name="nom"    label="Nom"    required />
              </div>
              <div className="form-grid form-grid-2">
                <F name="cin"    label="CIN" required />
                <F name="date_naissance" label="Date de naissance" type="date" />
              </div>
              <div className="form-grid form-grid-2">
                <F name="telephone" label="Téléphone" />
                <F name="email"     label="Email" type="email" />
              </div>
              <F name="adresse" label="Adresse" />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Annuler</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* View modal */}
      {modal === 'view' && selected && (
        <Modal title="Fiche adhérent" onClose={() => setModal(null)}>
          <div className="modal-body">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px' }}>
              {[
                ['N° Adhérent', selected.numero_adherent],
                ['Nom complet', `${selected.prenom} ${selected.nom}`],
                ['CIN', selected.cin],
                ['Téléphone', selected.telephone || '—'],
                ['Email', selected.email || '—'],
                ['Date de naissance', selected.date_naissance || '—'],
                ['Adresse', selected.adresse || '—'],
                ['Dossiers', selected.dossiers_count],
              ].map(([k, v]) => (
                <div key={k}>
                  <div style={{ fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--text-muted)', marginBottom: 2 }}>{k}</div>
                  <div style={{ fontWeight: 500 }}>{v}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={() => setModal(null)}>Fermer</button>
            <button className="btn btn-primary" onClick={() => { setModal(null); setTimeout(() => openEdit(selected), 50); }}>Modifier</button>
          </div>
        </Modal>
      )}

      {/* Confirm delete */}
      {confirm && (
        <ConfirmDialog
          message="Êtes-vous sûr de vouloir supprimer cet adhérent ? Cette action est irréversible."
          onConfirm={() => handleDelete(confirm)}
          onCancel={() => setConfirm(null)}
          danger
        />
      )}
    </>
  );
}
