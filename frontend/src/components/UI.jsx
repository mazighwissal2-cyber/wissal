import { X } from 'lucide-react';

/* ── Modal ──────────────────────────────────────────────── */
export function Modal({ title, onClose, children, size = '' }) {
  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${size}`} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ── Status Badge ───────────────────────────────────────── */
const STATUS_LABELS = {
  planifie:  'Planifié',
  complete:  'Complété',
  annule:    'Annulé',
  absent:    'Absent',
  en_attente:              'En attente',
  selectionne:             'Sélectionné',
  contre_visite_requise:   'Contre-visite',
  clos:                    'Clos',
  remboursement_accorde:   'Accordé',
  remboursement_partiel:   'Partiel',
  remboursement_refuse:    'Refusé',
  expertise_complementaire:'Expertise',
};

export function Badge({ status }) {
  return (
    <span className={`badge badge-${status}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

/* ── Loading spinner ────────────────────────────────────── */
export function Loading({ message = 'Chargement...' }) {
  return (
    <div className="loading-full">
      <div className="spinner" />
      <span style={{ fontSize: '.85rem' }}>{message}</span>
    </div>
  );
}

/* ── Empty state ────────────────────────────────────────── */
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={48} />}
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div style={{ marginTop: 20 }}>{action}</div>}
    </div>
  );
}

/* ── Page Header ────────────────────────────────────────── */
export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="page-header">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ── Pagination ─────────────────────────────────────────── */
export function Pagination({ meta, onPageChange }) {
  if (!meta || meta.last_page <= 1) return null;
  const pages = Array.from({ length: meta.last_page }, (_, i) => i + 1);
  return (
    <div className="pagination">
      <span style={{ fontSize: '.8rem', color: 'var(--text-muted)', marginRight: 8 }}>
        {meta.from}–{meta.to} sur {meta.total}
      </span>
      <button className="page-btn" disabled={meta.current_page === 1} onClick={() => onPageChange(meta.current_page - 1)}>‹</button>
      {pages.map(p => (
        <button key={p} className={`page-btn${p === meta.current_page ? ' active' : ''}`} onClick={() => onPageChange(p)}>{p}</button>
      ))}
      <button className="page-btn" disabled={meta.current_page === meta.last_page} onClick={() => onPageChange(meta.current_page + 1)}>›</button>
    </div>
  );
}

/* ── Confirm dialog ─────────────────────────────────────── */
export function ConfirmDialog({ message, onConfirm, onCancel, danger = false }) {
  return (
    <div className="modal-overlay">
      <div className="modal" style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <h3 className="modal-title">Confirmation</h3>
        </div>
        <div className="modal-body">
          <p style={{ color: 'var(--text-muted)' }}>{message}</p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onCancel}>Annuler</button>
          <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>Confirmer</button>
        </div>
      </div>
    </div>
  );
}

/* ── Top bar ────────────────────────────────────────────── */
export function TopBar({ title, children }) {
  return (
    <div className="topbar">
      <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', fontWeight: 700, marginRight: 'auto' }}>{title}</h2>
      {children}
    </div>
  );
}
