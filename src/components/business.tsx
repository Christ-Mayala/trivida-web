'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft, Building2, Car, FileDown, FileText, Home, Package, Plus, Store, Trash2, TrendingUp, Users,
} from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Badge, Card, EmptyState, ErrorBox, Field, Modal, StatCard } from '@/components/ui';
import { formatAmount, formatDate, fromDateInput, generateInvoiceNumber } from '@/lib/format';
import { ACTIVITY_TYPES } from '@/lib/constants';
import { getPerformanceInfo, recettesTotalByActivity } from '@/lib/business';
import { exportActivityHistoryToPDF } from '@/lib/export';
import { formatTransactionAmount } from '@/lib/format';
import type { Activity } from '@/lib/types';

const ACTIVITY_ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  boutique: Store,
  taxi: Car,
  maison: Home,
  autre: Building2,
};

// ─── Journal des recettes + détail d'une activité ────────────────────────────
function ActivityDetail({ activity, onBack }: { activity: Activity; onBack: () => void }) {
  const { collections, add, update, remove } = useData();
  const [tab, setTab] = useState<'recettes' | 'stocks' | 'stats'>('recettes');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [error, setError] = useState('');

  const history = useMemo(
    () => collections.activity_recette.filter((r) => r.activityId === activity.id).sort((a, b) => b.date - a.date),
    [collections.activity_recette, activity.id],
  );
  const total = history.reduce((s, r) => s + r.amount, 0);
  const perf = getPerformanceInfo(total, 0);
  const stocks = collections.stock.filter((s) => s.activityId === activity.id);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayTotal = history.filter((r) => r.date >= todayStart.getTime()).reduce((s, r) => s + r.amount, 0);
  const ActivityIcon = ACTIVITY_ICONS[activity.type] || Building2;

  const handleAddRecette = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount.replace(',', '.'));
    if (!value || value <= 0) return setError('Veuillez saisir un montant valide');
    add('activity_recette', {
      activityId: activity.id,
      customerId: customerId || undefined,
      amount: value,
      date: Date.now(),
      notes: notes.trim() || undefined,
    });
    setAmount('');
    setNotes('');
    setError('');
  };

  return (
    <div className="bz-panel">
      <div className="bz-detail-bar">
        <button className="btn btn-ghost btn-sm" onClick={onBack}><ArrowLeft size={14} /> Retour aux activités</button>
        <button
          className="btn btn-outline btn-sm"
          disabled={history.length === 0}
          onClick={() => exportActivityHistoryToPDF(activity, history)}
        >
          <FileDown size={14} /> Exporter PDF
        </button>
      </div>

      <Card hero className="bz-hero bz-hero--detail">
        <div className="bz-hero-glow" aria-hidden="true" />
        <div className="bz-hero-main">
          <div className="bz-hero-label">
            <ActivityIcon size={15} /> RECETTES CUMULÉES
          </div>
          <div className="bz-hero-amount">{formatAmount(total, false)}</div>
          <div className="bz-hero-meta">
            <span className="bz-hero-chip">Performance : <strong>{perf.label}</strong></span>
            <span className="bz-hero-chip">Entrées : <strong>{history.length}</strong></span>
            <span className="bz-hero-chip">Type : <strong>{activity.type.toUpperCase()}</strong></span>
            <span className="bz-hero-chip">Aujourd&apos;hui : <strong>{formatAmount(todayTotal, false)}</strong></span>
          </div>
        </div>
      </Card>

      <div className="chip-row bz-subtabs" role="tablist">
        <button type="button" className={`chip ${tab === 'recettes' ? 'active' : ''}`} aria-pressed={tab === 'recettes'} onClick={() => setTab('recettes')}>Journal</button>
        {activity.type === 'boutique' && (
          <button type="button" className={`chip ${tab === 'stocks' ? 'active' : ''}`} aria-pressed={tab === 'stocks'} onClick={() => setTab('stocks')}>Stocks</button>
        )}
        <button type="button" className={`chip ${tab === 'stats' ? 'active' : ''}`} aria-pressed={tab === 'stats'} onClick={() => setTab('stats')}>Stats</button>
      </div>

      {tab === 'recettes' && (
        <>
          <Card className="bz-form-card">
            <div className="bz-panel-head">
              <div className="bz-panel-title">
                <span className="bz-panel-icon"><Plus size={17} /></span>
                <div>
                  <strong>Ajouter une recette</strong>
                  <span className="bz-panel-sub">Enregistrez une vente ou une entrée d&apos;argent</span>
                </div>
              </div>
            </div>
            <ErrorBox message={error} />
            <form onSubmit={handleAddRecette} className="bz-form">
              <div className="bz-form-grid">
                <Field label="Montant (XAF)">
                  <input className="input bz-amount-input" data-tour="entry_amount_input" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </Field>
                <Field label="Client (optionnel)">
                  <select className="select" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                    <option value="">Vente au comptoir</option>
                    {collections.customer.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Notes (optionnel)">
                <input className="input" placeholder="Ex. Vente du jour" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
              <button type="submit" className="btn bz-submit"><Plus size={15} /> Enregistrer la recette</button>
            </form>
          </Card>

          <Card className="bz-list-card">
            <div className="bz-panel-head">
              <div className="bz-panel-title">
                <span className="bz-panel-icon"><FileText size={17} /></span>
                <div>
                  <strong>Historique</strong>
                  <span className="bz-panel-sub">Les dernières entrées de cette activité</span>
                </div>
              </div>
              <span className="bz-count">{history.length} entrées</span>
            </div>
            {history.length === 0 ? (
              <EmptyState title="Aucun historique disponible" subtitle="Ajoutez une première recette pour cette activité." />
            ) : (
              <div className="bz-list">
                {history.map((r) => (
                  <div key={r.id} className="list-item bz-row">
                    <span className="bz-row-icon is-revenue" aria-hidden="true"><FileText size={18} /></span>
                    <div className="bz-row-main">
                      <div className="bz-row-title"><strong>{r.notes || 'Recette'}</strong></div>
                      <div className="bz-row-sub">
                        {formatDate(r.date)}
                        {r.customerId ? ` · ${collections.customer.find((c) => c.id === r.customerId)?.name || 'Client'}` : ''}
                      </div>
                    </div>
                    <span className="bz-amount is-revenue">+{formatAmount(r.amount, false)}</span>
                    <div className="bz-row-actions">
                      <button
                        className="icon-btn bz-danger"
                        aria-label="Supprimer"
                        title="Supprimer"
                        onClick={() => { if (window.confirm('Voulez-vous supprimer cette recette ?')) remove('activity_recette', r.id); }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {tab === 'stocks' && (
        <Card className="bz-list-card">
          <div className="bz-panel-head">
            <div className="bz-panel-title">
              <span className="bz-panel-icon"><Package size={17} /></span>
              <div>
                <strong>Produits de l&apos;activité</strong>
                <span className="bz-panel-sub">Une vente décrémente le stock et crée une recette</span>
              </div>
            </div>
            <span className="bz-count">{stocks.length} produit{stocks.length > 1 ? 's' : ''}</span>
          </div>
          {stocks.length === 0 ? (
            <EmptyState icon={<Package size={32} />} title="Aucun produit en stock" subtitle="Ajoutez des produits dans l'onglet Stocks du module Business." />
          ) : (
            <div className="bz-list">
              {stocks.map((s) => (
                <div key={s.id} className="list-item bz-row">
                  <span className="bz-row-icon is-neutral" aria-hidden="true"><Package size={18} /></span>
                  <div className="bz-row-main">
                    <div className="bz-row-title"><strong>{s.name}</strong></div>
                    <div className="bz-row-sub">Quantité : {s.quantity} · Seuil : {s.minThreshold}</div>
                  </div>
                  <span className="bz-amount">{formatAmount(s.quantity * s.price)}</span>
                  <div className="bz-row-actions">
                    <button
                      className="btn btn-sm btn-outline"
                      onClick={() => {
                        if (s.quantity <= 0) return;
                        update('stock', s.id, { quantity: s.quantity - 1 });
                        add('activity_recette', { activityId: activity.id, amount: s.price, date: Date.now(), notes: `Vente · ${s.name}` });
                      }}
                    >
                      Vendre 1
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'stats' && (
        <div className="bz-stats">
          <StatCard label="Recettes cumulées" value={formatAmount(total, false)} tone="revenue" icon={<TrendingUp size={14} />} />
          <StatCard label="Entrées" value={String(history.length)} icon={<FileText size={14} />} />
          <StatCard label="Panier moyen" value={formatAmount(history.length ? total / history.length : 0, false)} icon={<TrendingUp size={14} />} />
        </div>
      )}
    </div>
  );
}

// ─── Activités ───────────────────────────────────────────────────────────────
export function ActivitiesPanel() {
  const { collections, add, update, remove } = useData();
  const [filter, setFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<Activity['type']>('boutique');
  const [manager, setManager] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const totals = useMemo(() => recettesTotalByActivity(collections.activity_recette), [collections.activity_recette]);
  const selected = collections.activity.find((a) => a.id === selectedId) || null;

  if (selected) return <ActivityDetail activity={selected} onBack={() => setSelectedId(null)} />;

  const openCreate = () => { setEditingId(null); setName(''); setType('boutique'); setManager(''); setDescription(''); setError(''); setOpen(true); };
  const openEdit = (a: Activity) => {
    setEditingId(a.id); setName(a.name); setType(a.type); setManager(a.manager || ''); setDescription(a.description || ''); setError(''); setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Le nom de l'activité est obligatoire");
    if (editingId) {
      update('activity', editingId, { name: name.trim(), type, manager: manager.trim() || undefined, description: description.trim() || undefined });
    } else {
      add('activity', { name: name.trim(), type, manager: manager.trim() || undefined, description: description.trim() || undefined });
    }
    setError(''); setOpen(false);
  };

  const visible = collections.activity.filter((a) => filter === 'all' || a.type === filter);

  return (
    <>
      <div className="bz-toolbar">
        <div className="chip-row bz-filter">
          {[{ value: 'all', label: 'Toutes' }, ...ACTIVITY_TYPES].map((f) => (
            <button key={f.value} type="button" className={`chip ${filter === f.value ? 'active' : ''}`} aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
              {f.label}
            </button>
          ))}
        </div>
        <button className="btn btn-sm" data-tour="business_fab" onClick={openCreate}><Plus size={14} /> Nouvelle activité</button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Building2 size={32} />}
          title="Aucune activité commerciale"
          subtitle="Gérez vos ventes, clients, stocks et factures depuis ce module."
          action={<button className="btn btn-sm" onClick={openCreate}><Plus size={14} /> Nouvelle activité</button>}
        />
      ) : (
        <div className="bz-list">
          {visible.map((a) => {
            const Icon = ACTIVITY_ICONS[a.type] || Building2;
            const revenue = totals[a.id] || 0;
            return (
              <div key={a.id} className="list-item bz-row">
                <span className="bz-row-icon is-primary" aria-hidden="true"><Icon size={18} /></span>
                <button type="button" className="bz-row-main bz-name-btn" onClick={() => setSelectedId(a.id)}>
                  <span className="bz-row-title">
                    <strong>{a.name}</strong>
                    <Badge>{ACTIVITY_TYPES.find((t) => t.value === a.type)?.label || a.type}</Badge>
                  </span>
                  <span className="bz-row-sub ellipsis">
                    {a.type === 'maison' ? 'Locataire: ' : 'Responsable: '}{a.manager || 'N/A'}
                  </span>
                </button>
                <span className="bz-amount is-revenue">{formatAmount(revenue)}</span>
                <div className="bz-row-actions">
                  <button className="btn btn-sm btn-outline" onClick={() => openEdit(a)}>Modifier</button>
                  <button
                    className="icon-btn bz-danger"
                    aria-label="Supprimer"
                    title="Supprimer"
                    onClick={() => { if (window.confirm(`Supprimer ${a.name} ?`)) remove('activity', a.id); }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? "Modifier l'activité" : 'Nouvelle activité'}>
        <ErrorBox message={error} />
        <form onSubmit={handleSubmit}>
          <Field label="Nom de l'activité">
            <input className="input" placeholder="Ex. Boutique centrale" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Type">
            <select className="select" data-tour="activity_type_select" value={type} onChange={(e) => setType(e.target.value as Activity['type'])}>
              {ACTIVITY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </Field>
          <Field label={type === 'maison' ? 'Locataire (optionnel)' : 'Responsable (optionnel)'}>
            <input className="input" value={manager} onChange={(e) => setManager(e.target.value)} />
          </Field>
          <Field label="Description (optionnel)">
            <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-block bz-submit">{editingId ? 'Enregistrer' : "Créer l'activité"}</button>
        </form>
      </Modal>
    </>
  );
}

// ─── Classement Business ─────────────────────────────────────────────────────
export function RankingPanel() {
  const { collections } = useData();
  const totals = useMemo(() => recettesTotalByActivity(collections.activity_recette), [collections.activity_recette]);
  const ranking = useMemo(
    () =>
      collections.activity
        .map((activity) => ({ activity, revenue: totals[activity.id] || 0 }))
        .sort((a, b) => b.revenue - a.revenue)
        .map((entry, index) => ({ ...entry, rank: index + 1, perf: getPerformanceInfo(entry.revenue, 0) })),
    [collections.activity, totals],
  );
  const grandTotal = ranking.reduce((s, r) => s + r.revenue, 0);

  if (ranking.length === 0) {
    return (
      <EmptyState
        icon={<Building2 size={32} />}
        title="Classement indisponible"
        subtitle="Créez des activités et enregistrez des recettes pour voir le classement."
      />
    );
  }

  return (
    <div className="bz-panel">
      <div className="bz-stats bz-stats--2">
        <StatCard label="Recettes totales" value={formatAmount(grandTotal, false)} tone="revenue" icon={<TrendingUp size={14} />} />
        <StatCard label="Meilleure activité" value={ranking[0].activity.name} icon={<Building2 size={14} />} />
      </div>
      <div className="bz-list">
        {ranking.map(({ rank, activity, revenue, perf }) => {
          const share = grandTotal > 0 ? (revenue / grandTotal) * 100 : 0;
          return (
            <div key={activity.id} className="list-item bz-row">
              <span className={`bz-rank ${rank === 1 ? 'is-first' : ''}`} aria-hidden="true">#{rank}</span>
              <div className="bz-row-main">
                <div className="bz-row-title">
                  <strong>{activity.name}</strong>
                  <Badge variant={rank === 1 ? 'success' : 'default'}>{perf.label}</Badge>
                </div>
                <div className="bz-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share)} aria-label={`Part de ${activity.name}`}>
                  <div style={{ width: `${Math.max(0, Math.min(100, share))}%` }} />
                </div>
                <div className="bz-row-sub">{Math.round(share)} % des recettes</div>
              </div>
              <span className="bz-amount is-revenue">{formatTransactionAmount(revenue)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Clients ─────────────────────────────────────────────────────────────────
export function CustomersPanel() {
  const { collections, add, update, remove } = useData();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');

  const openCreate = () => { setEditingId(null); setName(''); setPhone(''); setEmail(''); setAddress(''); setError(''); setOpen(true); };
  const openEdit = (c: (typeof collections.customer)[number]) => {
    setEditingId(c.id); setName(c.name); setPhone(c.phone || ''); setEmail(c.email || ''); setAddress(c.address || ''); setError(''); setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Le nom du client est obligatoire');
    const payload = { name: name.trim(), phone: phone.trim() || undefined, email: email.trim() || undefined, address: address.trim() || undefined };
    if (editingId) update('customer', editingId, payload);
    else add('customer', { ...payload, totalDebt: 0 });
    setError(''); setOpen(false);
  };

  return (
    <div className="bz-panel">
      <div className="bz-toolbar">
        <span className="bz-count">{collections.customer.length} client(s)</span>
        <button className="btn btn-sm" onClick={openCreate}><Plus size={14} /> Nouveau client</button>
      </div>
      {collections.customer.length === 0 ? (
        <EmptyState
          icon={<Users size={32} />}
          title="Aucun client enregistré"
          subtitle="Ajoutez vos clients pour émettre des factures et suivre leurs achats."
          action={<button className="btn btn-sm" onClick={openCreate}><Plus size={14} /> Nouveau client</button>}
        />
      ) : (
        <div className="bz-list">
          {collections.customer.map((c) => (
            <div key={c.id} className="list-item bz-row">
              <span className="bz-row-icon is-primary" aria-hidden="true"><Users size={18} /></span>
              <div className="bz-row-main">
                <div className="bz-row-title"><strong>{c.name}</strong></div>
                <div className="bz-row-sub">{[c.phone, c.email, c.address].filter(Boolean).join(' · ') || '—'}</div>
              </div>
              <div className="bz-row-actions">
                <button className="btn btn-sm btn-outline" onClick={() => openEdit(c)}>Modifier</button>
                <button className="icon-btn bz-danger" aria-label="Supprimer" title="Supprimer" onClick={() => { if (window.confirm('Supprimer ce client ?')) remove('customer', c.id); }}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? 'Modifier le client' : 'Nouveau client'}>
        <ErrorBox message={error} />
        <form onSubmit={handleSubmit}>
          <Field label="Nom">
            <input className="input" data-tour="customer_name_input" placeholder="Nom du client" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Téléphone">
            <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="Email">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Adresse">
            <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-block bz-submit">{editingId ? 'Enregistrer' : 'Ajouter le client'}</button>
        </form>
      </Modal>
    </div>
  );
}

// ─── Factures ────────────────────────────────────────────────────────────────
export function InvoicesPanel() {
  const { collections, add, update, remove } = useData();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const invoices = collections.invoice;
  // Le mobile écrit « payé » (masculin) et l'API accepte payée/payé/paid.
  const isPaidStatus = (status?: string) => ['payée', 'payé', 'paid'].includes(String(status || ''));
  const isUnpaidStatus = (status?: string) => !isPaidStatus(status);
  const unpaidCount = invoices.filter((i) => isUnpaidStatus(i.status)).length;

  const openCreate = () => { setEditingId(null); setCustomerId(''); setAmount(''); setDueDate(''); setNotes(''); setError(''); setOpen(true); };
  const openEdit = (inv: (typeof invoices)[number]) => {
    setEditingId(inv.id);
    setCustomerId(inv.customerId);
    setAmount(String(inv.amount));
    setDueDate(inv.dueDate ? new Date(inv.dueDate).toISOString().slice(0, 10) : '');
    setNotes(inv.notes || '');
    setError('');
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount.replace(',', '.'));
    if (!customerId) return setError('Choisissez un client');
    if (!value || value <= 0) return setError('Montant invalide');
    if (editingId) {
      update('invoice', editingId, {
        customerId,
        amount: value,
        dueDate: dueDate ? fromDateInput(dueDate) : undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      add('invoice', {
        invoiceNumber: generateInvoiceNumber(invoices.map((i) => i.invoiceNumber)),
        customerId,
        amount: value,
        status: 'impayée',
        date: Date.now(),
        dueDate: dueDate ? fromDateInput(dueDate) : undefined,
        notes: notes.trim() || undefined,
      });
    }
    setCustomerId(''); setAmount(''); setDueDate(''); setNotes(''); setError(''); setOpen(false);
  };

  /** Encaissement — même règle que markInvoiceAsPaid du mobile (useInvoices.js). */
  const markPaid = (invoiceId: string) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv || isPaidStatus(inv.status)) return;
    update('invoice', inv.id, { status: 'payé' } as Partial<(typeof invoices)[number]>);
    // Idempotence : une facture déjà rattachée à une recette ne compte pas deux fois.
    const dejaRecette = collections.activity_recette.some((r) => String((r as unknown as { invoiceId?: string }).invoiceId) === String(inv.id));
    const customer = collections.customer.find((c) => String(c.id) === String(inv.customerId));
    const activityId = customer?.activityId || '';
    const activity = collections.activity.find((a) => String(a.id) === String(activityId));
    if (activityId && !dejaRecette) {
      const recette = add('activity_recette', {
        activityId,
        customerId: inv.customerId,
        amount: inv.amount,
        date: Date.now(),
        notes: `Paiement Facture ${inv.invoiceNumber}`,
        invoiceId: inv.id,
      });
      add('transaction', {
        type: 'revenu',
        category: 'Business',
        amount: inv.amount,
        date: Date.now(),
        description: `Facture ${inv.invoiceNumber}: ${activity?.name || 'Activité'} - ${customer?.name || ''}`,
        moduleType: 'activity_recette',
        linkedId: recette.id,
        activityId,
        isBusiness: 1,
      });
    } else if (!activityId) {
      add('transaction', {
        type: 'revenu',
        category: 'Business',
        amount: inv.amount,
        date: Date.now(),
        description: `Paiement Facture ${inv.invoiceNumber}`,
        moduleType: 'invoice',
        linkedId: inv.id,
        isBusiness: 1,
      });
    }
  };

  /** Décaissement — même règle que unmarkInvoiceAsPaid du mobile. */
  const unmarkPaid = (invoiceId: string) => {
    const inv = invoices.find((i) => i.id === invoiceId);
    if (!inv || !isPaidStatus(inv.status)) return;
    update('invoice', inv.id, { status: 'impayée' });
    collections.transaction.forEach((t) => {
      if (t.moduleType === 'invoice' && String(t.linkedId) === String(inv.id)) remove('transaction', t.id);
      if (t.moduleType === 'activity_recette' && t.linkedId) {
        const recette = collections.activity_recette.find((r) => String(r.id) === String(t.linkedId));
        if (recette && String((recette as unknown as { invoiceId?: string }).invoiceId) === String(inv.id)) remove('transaction', t.id);
      }
      if (t.type === 'revenu' && t.description === `Paiement Facture ${inv.invoiceNumber}`) remove('transaction', t.id);
    });
    collections.activity_recette.forEach((r) => {
      const linkedInvoice = String((r as unknown as { invoiceId?: string }).invoiceId || '');
      if (linkedInvoice === String(inv.id) || (r.notes || '') === `Paiement Facture ${inv.invoiceNumber}`) remove('activity_recette', r.id);
    });
  };

  const customerName = (id: string) => collections.customer.find((c) => c.id === id)?.name || 'Client inconnu';

  return (
    <>
      <div className="bz-toolbar">
        <span className="bz-toolbar-meta">{invoices.length} facture(s) · {unpaidCount} impayée(s)</span>
        <button className="btn btn-sm" onClick={openCreate}><Plus size={14} /> Nouvelle facture</button>
      </div>
      {invoices.length === 0 ? (
        <EmptyState
          icon={<FileText size={32} />}
          title="Aucune facture"
          subtitle="Créez votre première facture et envoyez-la à vos clients."
          action={<button className="btn btn-sm" onClick={openCreate}><Plus size={14} /> Nouvelle facture</button>}
        />
      ) : (
        <div className="bz-list">
          {invoices.map((inv) => {
            const paid = isPaidStatus(inv.status);
            return (
              <div key={inv.id} className="list-item bz-row">
                <span className={`bz-row-icon ${paid ? 'is-revenue' : 'is-expense'}`} aria-hidden="true"><FileText size={18} /></span>
                <div className="bz-row-main">
                  <div className="bz-row-title">
                    <strong>{inv.invoiceNumber}</strong>
                    <Badge variant={paid ? 'success' : 'danger'}>{paid ? 'Payée' : 'Impayée'}</Badge>
                  </div>
                  <div className="bz-row-sub">
                    {customerName(inv.customerId)} · {formatDate(inv.date)}
                    {inv.dueDate ? ` · Échéance ${formatDate(inv.dueDate)}` : ''}
                  </div>
                </div>
                <span className={`bz-amount ${paid ? 'is-revenue' : ''}`}>{formatAmount(inv.amount, false)}</span>
                <div className="bz-row-actions">
                  {!paid ? (
                    <button className="btn btn-sm btn-outline" onClick={() => markPaid(inv.id)}>Encaisser</button>
                  ) : (
                    <button className="btn btn-sm btn-ghost" onClick={() => unmarkPaid(inv.id)}>Marquer impayée</button>
                  )}
                  <button className="icon-btn" aria-label="Modifier" title="Modifier" onClick={() => openEdit(inv)}>
                    <FileText size={15} />
                  </button>
                  <button className="icon-btn bz-danger" aria-label="Supprimer" title="Supprimer" onClick={() => { if (window.confirm('Supprimer cette facture ?')) remove('invoice', inv.id); }}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? 'Modifier la facture' : 'Nouvelle facture'}>
        <ErrorBox message={error} />
        {collections.customer.length === 0 ? (
          <div className="notice-box">Ajoutez d&apos;abord un client dans l&apos;onglet Clients.</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <Field label="Client">
              <select className="select" data-tour="invoice_customer_picker" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Choisir un client</option>
                {collections.customer.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Montant (XAF)">
              <input className="input bz-amount-input" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label="Échéance (optionnel)">
              <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
            <Field label="Notes (optionnel)">
              <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <button type="submit" className="btn btn-block bz-submit">{editingId ? 'Enregistrer' : 'Créer la facture'}</button>
          </form>
        )}
      </Modal>
    </>
  );
}

// ─── Stocks ──────────────────────────────────────────────────────────────────
export function StocksPanel() {
  const { collections, add, update, remove } = useData();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [minThreshold, setMinThreshold] = useState('5');
  const [activityId, setActivityId] = useState('');
  const [error, setError] = useState('');
  const totalValue = useMemo(
    () => collections.stock.reduce((s, item) => s + item.quantity * item.price, 0),
    [collections.stock],
  );

  const openCreate = () => { setEditingId(null); setName(''); setQuantity(''); setPrice(''); setMinThreshold('5'); setActivityId(''); setError(''); setOpen(true); };
  const openEdit = (item: (typeof collections.stock)[number]) => {
    setEditingId(item.id); setName(item.name); setQuantity(String(item.quantity)); setPrice(String(item.price));
    setMinThreshold(String(item.minThreshold)); setActivityId(item.activityId); setError(''); setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Le nom du produit est obligatoire');
    const activity = activityId || collections.activity[0]?.id;
    if (!activity) return setError("Créez d'abord une activité");
    const payload = {
      name: name.trim(),
      quantity: parseFloat(quantity.replace(',', '.') || '0') || 0,
      price: parseFloat(price.replace(',', '.') || '0') || 0,
      minThreshold: parseFloat(minThreshold.replace(',', '.') || '5') || 5,
      activityId: activity,
    };
    if (editingId) update('stock', editingId, payload);
    else add('stock', payload);
    setError(''); setOpen(false);
  };

  return (
    <>
      <div className="bz-stats bz-stats--2">
        <StatCard label="Produits en stock" value={String(collections.stock.length)} icon={<Package size={14} />} />
        <StatCard label="Valeur du stock" value={formatAmount(totalValue)} icon={<Package size={14} />} tone="revenue" />
      </div>
      <div className="bz-toolbar">
        <span className="bz-toolbar-meta">Seuils d&apos;alerte signalés en orange</span>
        <button className="btn btn-sm" onClick={openCreate}><Plus size={14} /> Nouveau produit</button>
      </div>
      {collections.stock.length === 0 ? (
        <EmptyState
          icon={<Package size={32} />}
          title="Aucun produit en stock"
          subtitle="Suivez les quantités et les seuils d'alerte de votre boutique."
          action={<button className="btn btn-sm" onClick={openCreate}><Plus size={14} /> Nouveau produit</button>}
        />
      ) : (
        <div className="bz-list">
          {collections.stock.map((item) => {
            const low = item.quantity <= item.minThreshold;
            return (
              <div key={item.id} className="list-item bz-row">
                <span className={`bz-row-icon ${low ? 'is-warn' : 'is-neutral'}`} aria-hidden="true"><Package size={18} /></span>
                <div className="bz-row-main">
                  <div className="bz-row-title">
                    <strong>{item.name}</strong>
                    {low && <Badge variant="warning">Stock bas</Badge>}
                  </div>
                  <div className="bz-row-sub">Quantité : {item.quantity} · Seuil : {item.minThreshold} · Prix : {formatAmount(item.price, false)}</div>
                </div>
                <span className="bz-amount">{formatAmount(item.quantity * item.price)}</span>
                <div className="bz-row-actions">
                  <button className="btn btn-sm btn-outline" onClick={() => openEdit(item)}>Modifier</button>
                  <button className="icon-btn bz-danger" aria-label="Supprimer" title="Supprimer" onClick={() => { if (window.confirm('Supprimer ce produit ?')) remove('stock', item.id); }}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={editingId ? 'Modifier le produit' : 'Nouveau produit'}>
        <ErrorBox message={error} />
        <form onSubmit={handleSubmit}>
          <Field label="Nom du produit">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Quantité">
            <input className="input" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </Field>
          <Field label="Seuil d'alerte">
            <input className="input" inputMode="decimal" value={minThreshold} onChange={(e) => setMinThreshold(e.target.value)} />
          </Field>
          <Field label="Prix unitaire (XAF)">
            <input className="input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="Activité">
            <select className="select" value={activityId} onChange={(e) => setActivityId(e.target.value)}>
              {collections.activity.length === 0 && <option value="">Aucune activité</option>}
              {collections.activity.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </Field>
          <button type="submit" className="btn btn-block bz-submit">{editingId ? 'Enregistrer' : 'Ajouter le produit'}</button>
        </form>
      </Modal>
    </>
  );
}
