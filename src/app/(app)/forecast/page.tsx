'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDownLeft, ArrowUpRight, CalendarClock, Check, Lightbulb, Pencil, Plus, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Card, EmptyState, ErrorBox, Field, Modal, PageHeader } from '@/components/ui';
import { PlainLanguageGuide } from '@/components/guide';
import { forecastCash } from '@/lib/engines';
import {
  FREQUENCY_LABELS,
  FLOW_CATEGORY_FALLBACK,
  advanceDate,
  endOfToday,
  flowIsDue,
  getOpeningBalance,
  isIncomeType,
  normalizeFrequency,
  suggestFlows,
  type FlowSuggestion,
} from '@/lib/recurring';
import { RECURRING_FREQUENCIES, REVENUE_CATEGORIES, EXPENSE_CATEGORIES } from '@/lib/constants';
import { formatAmount, formatDate } from '@/lib/format';
import type { RecurringFlow } from '@/lib/types';

const HORIZONS = [7, 30, 90] as const;

const reasonLabel = (reason: string) =>
  ({
    missing_opening_balance: 'On ne connaît pas encore ton argent du jour.',
    no_recurring_flow: 'Tu n’as pas encore dit quelles dépenses reviennent chaque mois.',
  }[reason] || 'Impossible de calculer pour le moment.');

const todayIso = () => new Date().toISOString().slice(0, 10);

const startOfDay = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isFinite(d.getTime()) ? d.getTime() : Date.now();
};

export default function ForecastPage() {
  const { collections, add, update, remove } = useData();
  const [horizonDays, setHorizonDays] = useState<number>(30);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [type, setType] = useState<'revenu' | 'depense'>('depense');
  const [amount, setAmount] = useState('');
  const [frequency, setFrequency] = useState<string>('monthly');
  const [category, setCategory] = useState('');
  const [nextDate, setNextDate] = useState(todayIso());
  const [formError, setFormError] = useState('');
  const [confirmFlow, setConfirmFlow] = useState<RecurringFlow | null>(null);
  const [deleteFlow, setDeleteFlow] = useState<RecurringFlow | null>(null);
  const [materializingId, setMaterializingId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const materializingRef = useRef(false);

  const transactions = collections.transaction;
  const flows = collections.recurring_flow;

  const activeFlows = useMemo(
    () => flows.filter((flow) => flow.isActive !== 0 && (flow.isActive as unknown) !== false),
    [flows],
  );

  const forecast: any = useMemo(
    () =>
      forecastCash({
        openingBalance: getOpeningBalance(transactions),
        recurringFlows: activeFlows,
        horizonDays,
      }),
    [transactions, activeFlows, horizonDays],
  );

  const suggestions = useMemo<FlowSuggestion[]>(
    () => suggestFlows(transactions.filter((t) => !t.isBusiness)),
    [transactions],
  );

  const todayEnd = useMemo(() => endOfToday(), []);
  const sortedFlows = useMemo(() => [...flows].sort((a, b) => a.nextDate - b.nextDate), [flows]);
  const dueFlows = sortedFlows.filter((flow) => flowIsDue(flow, todayEnd));
  const upcomingFlows = sortedFlows.filter((flow) => !flowIsDue(flow, todayEnd));

  const chart = useMemo(() => {
    const points: { date: string; balance: number }[] = forecast?.points || [];
    if (points.length < 2) return null;
    const balances = points.map((p) => p.balance);
    const min = Math.min(...balances, 0);
    const max = Math.max(...balances, 0);
    const posSpan = max || 1;
    const negSpan = Math.abs(min) || 1;
    const step = Math.max(1, Math.ceil(points.length / 40));
    const columns = points
      .filter((_, index) => index % step === 0 || index === points.length - 1)
      .map((point) => ({
        date: point.date,
        balance: point.balance,
        negative: point.balance < 0,
        heightPercent: Math.max(0.5, (Math.abs(point.balance) / (point.balance < 0 ? negSpan : posSpan)) * 100),
      }));
    return { columns, min, max, hasNegatives: min < 0, split: max > 0 && min < 0 };
  }, [forecast]);

  const openCreate = (preset?: Partial<FlowSuggestion> & { flow?: RecurringFlow }) => {
    setFormError('');
    setEditingId(preset?.flow?.id || null);
    if (preset?.flow) {
      setLabel(preset.flow.label);
      setType(isIncomeType(preset.flow.type) ? 'revenu' : 'depense');
      setAmount(String(preset.flow.amount));
      setFrequency(normalizeFrequency(preset.flow.frequency));
      setCategory(preset.flow.category || '');
      setNextDate(new Date(preset.flow.nextDate).toISOString().slice(0, 10));
    } else if (preset) {
      setLabel(preset.category || '');
      setType(preset.type === 'revenu' ? 'revenu' : 'depense');
      setAmount(String(preset.amount || ''));
      setFrequency(normalizeFrequency(preset.frequency));
      setCategory(preset.category || '');
      const next = preset.nextDate && preset.nextDate > Date.now() ? new Date(preset.nextDate) : new Date();
      setNextDate(next.toISOString().slice(0, 10));
      setEditingId(null);
    } else {
      setLabel('');
      setType('depense');
      setAmount('');
      setFrequency('monthly');
      setCategory('');
      setNextDate(todayIso());
      setEditingId(null);
    }
    setFormOpen(true);
  };

  const categoriesForType = type === 'revenu' ? REVENUE_CATEGORIES : EXPENSE_CATEGORIES.filter((c) => c !== 'Épargne');

  const saveFlow = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(amount.replace(',', '.'));
    if (!label.trim()) return setFormError('Donne un nom à ce flux (ex. Loyer).');
    if (!value || value <= 0) return setFormError('Indique un montant supérieur à zéro.');
    const payload = {
      label: label.trim(),
      type,
      amount: value,
      frequency: normalizeFrequency(frequency),
      category: category || FLOW_CATEGORY_FALLBACK(type === 'revenu'),
      nextDate: startOfDay(nextDate || todayIso()),
      isActive: 1,
    };
    if (editingId) update('recurring_flow', editingId, payload);
    else add('recurring_flow', payload);
    setFormOpen(false);
    setEditingId(null);
    setNotice(editingId ? 'Flux mis à jour.' : 'Flux ajouté. Il compte maintenant dans la prévision.');
  };

  const materialize = (flow: RecurringFlow) => {
    if (materializingRef.current) return;
    materializingRef.current = true;
    setMaterializingId(flow.id);
    try {
      if (!flowIsDue(flow, todayEnd)) return;
      const income = isIncomeType(flow.type);
      add('transaction', {
        type: income ? 'revenu' : 'depense',
        category: flow.category || FLOW_CATEGORY_FALLBACK(income),
        amount: Math.abs(flow.amount),
        date: flow.nextDate <= Date.now() ? Date.now() : flow.nextDate,
        description: flow.label,
        moduleType: 'recurring',
        linkedId: flow.id,
      });
      update('recurring_flow', flow.id, { nextDate: advanceDate(flow.nextDate, flow.frequency) });
      setNotice(`« ${flow.label} » ajouté à ton historique.`);
    } finally {
      materializingRef.current = false;
      setMaterializingId(null);
    }
  };

  const forecastReason = forecast && !forecast.available ? forecast.reason : null;
  const projected = forecast?.available ? forecast.projectedEndingBalance : 0;

  return (
    <div className="fc-page">
      <PageHeader
        title="Combien il te restera"
        subtitle="Prévision de trésorerie"
        action={
          <button className="btn btn-sm" onClick={() => openCreate()}><Plus size={15} /> Ajouter</button>
        }
      />

      <PlainLanguageGuide
        title="Prévoir l’argent de ta caisse"
        example="Ajoute ton loyer, ta facture d’électricité et les revenus qui reviennent."
        icon={<CalendarClock size={18} />}
      >
        Trivida estime ce qu’il te restera en tenant compte de ton solde et des entrées ou dépenses régulières que tu ajoutes. C’est une estimation, pas une garantie.
      </PlainLanguageGuide>

      <div className="fc-toolbar">
        <div className="chip-row fc-horizons" role="group" aria-label="Horizon de prévision">
          {HORIZONS.map((h) => (
            <button
              key={h}
              type="button"
              className={`chip ${horizonDays === h ? 'active' : ''}`}
              aria-pressed={horizonDays === h}
              onClick={() => setHorizonDays(h)}
            >
              {h} jours
            </button>
          ))}
        </div>
        <span className="fc-toolbar-pill"><RefreshCw size={13} /> {activeFlows.length} flux actif{activeFlows.length > 1 ? 's' : ''}</span>
      </div>

      {notice && (
        <div className="notice-box row-between fc-notice" role="status">
          <span>{notice}</span>
          <button className="icon-btn" aria-label="Fermer le message" onClick={() => setNotice('')}><X size={14} /></button>
        </div>
      )}

      {forecast && !forecast.available && (
        <Card className="fc-missing-card">
          <div className="fc-card-head">
            <span className="fc-card-icon is-warning" aria-hidden="true"><Lightbulb size={18} /></span>
            <div>
              <strong>Il manque des informations</strong>
              <div className="fc-card-sub">{reasonLabel(forecastReason || '')}</div>
            </div>
          </div>
          {(forecast.assumptions || []).map((assumption: string) => (
            <div key={assumption} className="assumption">• {assumption}</div>
          ))}
          <button className="btn btn-sm fc-missing-btn" onClick={() => openCreate()}>
            <Plus size={14} /> Ajouter un flux qui revient
          </button>
        </Card>
      )}

      {forecast && forecast.available && (
        <section className={`fc-hero ${projected < 0 ? 'is-negative' : ''}`}>
          <div className="fc-hero-glow" aria-hidden="true" />
          <div className="fc-hero-top">
            <span className="fc-hero-icon" aria-hidden="true"><CalendarClock size={18} /></span>
            <span className="fc-hero-kicker">DANS {forecast.horizonDays} JOURS, IL TE RESTERA</span>
          </div>
          <div className="fc-hero-value">{formatAmount(projected)}</div>
          <div className="fc-hero-meta">
            <span className={`fc-hero-trend is-${forecast.trend}`}>
              {forecast.trend === 'up' ? <ArrowUpRight size={14} /> : forecast.trend === 'down' ? <ArrowDownLeft size={14} /> : <RefreshCw size={13} />}
              {forecast.trend === 'up' ? 'Ça monte' : forecast.trend === 'down' ? 'Ça baisse' : 'Ça bouge pas'}
            </span>
            <span>Tu as {formatAmount(forecast.openingBalance)} aujourd’hui</span>
          </div>
          <p className="fc-hero-note">
            {forecast.cashRunwayDays === null
              ? 'On ne peut pas encore dire combien de jours tu tiendrais. Ajoute au moins une dépense qui revient chaque mois.'
              : `Tu tiendrais ${forecast.cashRunwayDays} jours${forecast.cashRunwayExceedsHorizon ? ' ou plus' : ''} si demain tu n’avais plus aucun revenu.`}
          </p>
          {forecast.tension && (
            <div className="fc-hero-warning">
              <span aria-hidden="true">!</span>
              <span>
                Attention : à partir du {formatDate(new Date(forecast.tension.startDate).getTime())}, tu serais à {formatAmount(0)} pendant {forecast.tension.days} jour{forecast.tension.days > 1 ? 's' : ''}.
              </span>
            </div>
          )}
        </section>
      )}

      {chart && (
        <Card className="fc-chart-card">
          <div className="fc-card-head">
            <span className="fc-card-icon" aria-hidden="true"><Sparkles size={18} /></span>
            <div>
              <strong>Évolution de ta trésorerie</strong>
              <div className="fc-card-sub">Sur les {horizonDays} prochains jours</div>
            </div>
          </div>
          <div className="fc-chart">
            <div className={`forecast-chart ${chart.split ? 'split' : ''}`}>
              {(!chart.split || chart.max > 0) && (
                <div className="forecast-half positive">
                  {chart.columns.filter((c) => !c.negative).map((column) => (
                    <div key={column.date} className="forecast-col">
                      <div className="forecast-bar pos" style={{ height: `${column.heightPercent}%` }} />
                    </div>
                  ))}
                </div>
              )}
              {chart.split && <div className="forecast-zero" />}
              {(!chart.split || chart.min < 0) && (
                <div className="forecast-half negative">
                  {chart.columns.filter((c) => c.negative).map((column) => (
                    <div key={column.date} className="forecast-col">
                      <div className="forecast-bar neg" style={{ height: `${column.heightPercent}%` }} />
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="fc-chart-scale">
              <span>{formatAmount(chart.max)}</span>
              {chart.hasNegatives && <span className="fc-chart-zero-label">zéro</span>}
              <span>{formatAmount(chart.min)}</span>
            </div>
          </div>
        </Card>
      )}

      <Card className="fc-list-card">
        <div className="fc-card-head fc-list-head">
          <span className="fc-card-icon" aria-hidden="true"><RefreshCw size={18} /></span>
          <div>
            <strong>Tes dépenses et revenus qui reviennent</strong>
            <div className="fc-card-sub">Un flux ne s’ajoute à ton historique que lorsque son échéance est arrivée et que tu confirmes.</div>
          </div>
          <span className="fc-count">{flows.length} flux</span>
        </div>

        {flows.length === 0 ? (
          <EmptyState
            icon={<RefreshCw size={30} />}
            title="Aucun flux pour l’instant"
            subtitle="Ajoute ce qui revient chaque mois : ton loyer, ton forfait… ou un revenu comme ton salaire."
            action={<button className="btn btn-sm" onClick={() => openCreate()}><Plus size={14} /> Ajouter un flux</button>}
          />
        ) : (
          <>
            {dueFlows.length > 0 && (
              <>
                <div className="fc-section-label">
                  <span>À ajouter maintenant</span>
                  <span className="fc-count is-due">{dueFlows.length} échéance{dueFlows.length > 1 ? 's' : ''}</span>
                </div>
                <div className="fc-list">
                  {dueFlows.map((flow) => (
                    <FlowRow
                      key={flow.id}
                      flow={flow}
                      due
                      busy={materializingId === flow.id}
                      onMaterialize={() => setConfirmFlow(flow)}
                      onEdit={() => openCreate({ flow })}
                      onDelete={() => setDeleteFlow(flow)}
                    />
                  ))}
                </div>
                <div className="fc-list-hint">La coche met l’opération dans ton historique.</div>
              </>
            )}

            {upcomingFlows.length > 0 && (
              <>
                <div className="fc-section-label fc-section-later">
                  <span>Plus tard</span>
                  <span className="fc-count">{upcomingFlows.length}</span>
                </div>
                <div className="fc-list-hint">Tu pourras les ajouter quand la date sera là.</div>
                <div className="fc-list">
                  {upcomingFlows.map((flow) => (
                    <FlowRow
                      key={flow.id}
                      flow={flow}
                      due={false}
                      busy={false}
                      onMaterialize={() => setConfirmFlow(flow)}
                      onEdit={() => openCreate({ flow })}
                      onDelete={() => setDeleteFlow(flow)}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </Card>

      {suggestions.length > 0 && (
        <Card className="fc-suggest-card">
          <div className="fc-card-head">
            <span className="fc-card-icon is-accent" aria-hidden="true"><Sparkles size={18} /></span>
            <div>
              <strong>On a trouvé ça dans tes dépenses</strong>
              <div className="fc-card-sub">Ces montants reviennent souvent. Ajoute-les pour mieux voir la fin du mois.</div>
            </div>
            <span className="fc-count">{suggestions.length}</span>
          </div>
          <div className="fc-suggest-list">
            {suggestions.slice(0, 6).map((suggestion) => (
              <div key={`${suggestion.type}-${suggestion.category}-${suggestion.amount}`} className="fc-suggest-row">
                <span className={`fc-suggest-icon ${suggestion.type === 'revenu' ? 'is-revenue' : 'is-expense'}`} aria-hidden="true">
                  {suggestion.type === 'revenu' ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}
                </span>
                <div className="fc-suggest-main">
                  <strong>{suggestion.category}</strong>
                  <div className="fc-suggest-sub">
                    {formatAmount(suggestion.amount)} · {suggestion.occurrences} fois · {FREQUENCY_LABELS[suggestion.frequency] || 'chaque mois'}
                  </div>
                </div>
                <button className="btn btn-sm btn-outline" onClick={() => openCreate(suggestion)}>Ajouter</button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="fc-shortcuts">
        <div className="fc-shortcuts-note">Voir la liste simple des flux, ou analyser tes écarts de budget.</div>
        <div className="fc-shortcuts-links">
          <Link href="/budget" className="btn btn-sm btn-outline">Écarts de budget</Link>
          <Link href="/recurring" className="btn btn-sm btn-outline">Liste des flux</Link>
        </div>
      </div>

      <Modal
        open={formOpen}
        onClose={() => { setFormOpen(false); setEditingId(null); }}
        title={editingId ? 'Modifier le flux' : 'Nouveau flux récurrent'}
      >
        <ErrorBox message={formError} />
        <form onSubmit={saveFlow}>
          <Field label="C’est quoi ? (ex : Loyer)">
            <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Loyer" />
          </Field>
          <Field label="Type">
            <div className="segment">
              <button type="button" className={`segment-btn ${type === 'depense' ? 'active' : ''}`} onClick={() => { setType('depense'); setCategory(''); }}>Dépense</button>
              <button type="button" className={`segment-btn ${type === 'revenu' ? 'active' : ''}`} onClick={() => { setType('revenu'); setCategory(''); }}>Revenu</button>
            </div>
          </Field>
          <Field label="Combien ? (XAF)">
            <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Ça revient quand ?">
            <div className="chip-row">
              {RECURRING_FREQUENCIES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`chip ${frequency === option.value ? 'active' : ''}`}
                  onClick={() => setFrequency(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Catégorie">
            <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">{FLOW_CATEGORY_FALLBACK(type === 'revenu')}</option>
              {categoriesForType.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Prochaine date (par défaut aujourd’hui)">
            <input className="input" type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-block">{editingId ? 'Enregistrer les modifications' : 'Ajouter ce flux'}</button>
        </form>
      </Modal>

      <Modal open={Boolean(confirmFlow)} onClose={() => setConfirmFlow(null)} title="Ajouter à ton historique ?">
        {confirmFlow && (
          <>
            <div className="small">
              « {confirmFlow.label} » : {isIncomeType(confirmFlow.type) ? '+' : '−'}{formatAmount(Math.abs(confirmFlow.amount))}
            </div>
            <div className="small muted" style={{ marginTop: 8 }}>
              {isIncomeType(confirmFlow.type) ? 'Ce revenu' : 'Cette dépense'} sera ajouté à ton historique et comptera dans tes chiffres du mois. Tu pourras le modifier ou le supprimer ensuite.
            </div>
            <div className="row" style={{ gap: 8, marginTop: 14, justifyContent: 'flex-end' }}>
              <button className="btn btn-outline btn-sm" onClick={() => setConfirmFlow(null)}>Annuler</button>
              <button className="btn btn-sm" onClick={() => { materialize(confirmFlow); setConfirmFlow(null); }}>Ajouter</button>
            </div>
          </>
        )}
      </Modal>

      <Modal open={Boolean(deleteFlow)} onClose={() => setDeleteFlow(null)} title="Enlever de la liste ?">
        {deleteFlow && (
          <>
            <div className="small">
              « {deleteFlow.label} » ne sera plus compté dans les mois à venir. Les dépenses déjà ajoutées dans ton historique restent là.
            </div>
            <div className="row" style={{ gap: 8, marginTop: 14, justifyContent: 'flex-end' }}>
              <button className="btn btn-outline btn-sm" onClick={() => setDeleteFlow(null)}>Annuler</button>
              <button className="btn btn-danger btn-sm" onClick={() => { remove('recurring_flow', deleteFlow.id); setDeleteFlow(null); setNotice(`« ${deleteFlow.label} » retiré de la prévision.`); }}>Supprimer</button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

function FlowRow({
  flow,
  due,
  busy,
  onMaterialize,
  onEdit,
  onDelete,
}: {
  flow: RecurringFlow;
  due: boolean;
  busy: boolean;
  onMaterialize: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const income = isIncomeType(flow.type);
  const canMaterialize = due && !busy;
  return (
    <div className={`fc-row ${income ? 'is-revenue' : 'is-expense'} ${due ? 'is-due' : 'is-upcoming'}`}>
      <span className={`fc-row-icon ${income ? 'is-revenue' : 'is-expense'}`} aria-hidden="true">
        {income ? <ArrowUpRight size={17} /> : <ArrowDownLeft size={17} />}
      </span>
      <div className="fc-row-main">
        <div className="fc-row-title">
          <strong>{flow.label}</strong>
          <span className={`fc-row-type ${income ? 'is-revenue' : 'is-expense'}`}>{income ? 'Revenu' : 'Dépense'}</span>
          {flow.isActive === 0 && <span className="fc-row-type is-muted">Inactif</span>}
        </div>
        <div className="fc-row-sub">
          {flow.category ? `${flow.category} · ` : ''}{FREQUENCY_LABELS[normalizeFrequency(flow.frequency)] || 'chaque mois'} · prochaine fois le {new Date(flow.nextDate).toLocaleDateString('fr-FR')}
        </div>
        {!due && <div className="fc-row-later">Pas encore la date</div>}
        {flow.isActive === 0 && <div className="fc-row-later">Inactif : ignoré dans la prévision</div>}
      </div>
      <div className={`mono-amount fc-row-amount ${income ? 'is-revenue' : 'is-expense'}`}>
        {income ? '+' : '−'}{formatAmount(Math.abs(flow.amount))}
      </div>
      <div className="fc-row-actions">
        <button
          className={`icon-btn fc-icon-btn fc-check-btn ${canMaterialize ? 'is-ready' : ''}`}
          aria-label={`Ajouter ${flow.label} à ton historique`}
          title="Ajouter à l’historique"
          disabled={!canMaterialize}
          onClick={onMaterialize}
        >
          <Check size={17} />
        </button>
        <button className="icon-btn fc-icon-btn" aria-label={`Modifier ${flow.label}`} title="Modifier" onClick={onEdit}>
          <Pencil size={16} />
        </button>
        <button className="icon-btn fc-icon-btn fc-danger" aria-label={`Supprimer ${flow.label}`} title="Supprimer" onClick={onDelete}>
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}
