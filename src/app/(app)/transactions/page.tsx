'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowUpRight,
  FileDown,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { useTheme } from '@/context/ThemeProvider';
import { useData } from '@/context/DataProvider';
import { PageHeader, Card, EmptyState } from '@/components/ui';
import { exportTransactionsToCSV, exportTransactionsToExcel, exportTransactionsToPDF } from '@/lib/export';
import { periodBalance, formatAmount, formatDate, getCategoryColor, getPeriodDateRange } from '@/lib/format';
import { PERIODS, PeriodMode, TRANSACTION_TYPE_LABELS } from '@/lib/constants';
import type { Transaction } from '@/lib/types';

const TYPE_FILTERS = [
  { value: 'all', label: 'Tout' },
  { value: 'revenu', label: 'Revenus' },
  { value: 'depense', label: 'Dépenses' },
  { value: 'pret', label: 'Prêts' },
];

const isIncome = (t: Transaction) =>
  t.type === 'revenu' || t.type === 'loan_in' || t.type === 'loan_repayment_received';

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count > 1 ? many : one}`;

export default function TransactionsPage() {
  const { collections, remove } = useData();
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [period, setPeriod] = useState<PeriodMode>('30days');

  const range = getPeriodDateRange(period, 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return collections.transaction
      .filter((t) => t.date >= range.start && t.date <= range.end)
      .filter((t) => {
        if (typeFilter === 'all') return true;
        if (typeFilter === 'pret') return t.type.startsWith('loan_');
        return t.type === typeFilter;
      })
      .filter((t) => !q || t.category.toLowerCase().includes(q) || (t.description || '').toLowerCase().includes(q))
      .sort((a, b) => b.date - a.date);
  }, [collections.transaction, range.start, range.end, typeFilter, search]);

  const income = filtered.filter(isIncome).reduce((s, t) => s + t.amount, 0);
  const expense = filtered.filter((t) => t.type === 'depense' && t.category !== 'Épargne').reduce((s, t) => s + t.amount, 0);
  const balance = periodBalance(filtered);
  const incomeCount = filtered.filter(isIncome).length;
  const expenseCount = filtered.filter((t) => t.type === 'depense' && t.category !== 'Épargne').length;

  const userName = user?.name || 'Utilisateur';
  const exportCsv = () => exportTransactionsToCSV(filtered, range.label);
  const exportPdf = () => exportTransactionsToPDF(filtered, range.label, userName);
  const exportExcel = () => exportTransactionsToExcel(filtered, range.label);

  return (
    <div className="tx-page">
      <PageHeader
        title="Transactions"
        subtitle={range.label}
        action={
          <div className="tx-actions">
            <button className="btn btn-outline btn-sm tx-export-btn" onClick={exportPdf} disabled={filtered.length === 0} title="Exporter PDF">
              <FileDown size={14} /> PDF
            </button>
            <button className="btn btn-outline btn-sm tx-export-btn" onClick={exportExcel} disabled={filtered.length === 0} title="Exporter Excel">
              <FileSpreadsheet size={14} /> Excel
            </button>
            <button className="btn btn-outline btn-sm tx-export-btn" onClick={exportCsv} disabled={filtered.length === 0} title="Exporter CSV">
              <FileText size={14} /> CSV
            </button>
            <Link href="/transactions/new" className="btn tx-add-btn">
              <Plus size={16} /> Ajouter
            </Link>
          </div>
        }
      />

      <div className="tx-kpis">
        <Card className="tx-kpi tx-kpi--income">
          <span className="tx-kpi-icon">
            <ArrowUpRight size={18} />
          </span>
          <div className="tx-kpi-body">
            <span className="tx-kpi-label">Revenus</span>
            <strong className="tx-kpi-value">{formatAmount(income)}</strong>
            <span className="tx-kpi-hint">{plural(incomeCount, 'entrée', 'entrées')} sur la période</span>
          </div>
        </Card>
        <Card className="tx-kpi tx-kpi--expense">
          <span className="tx-kpi-icon">
            <ArrowDownRight size={18} />
          </span>
          <div className="tx-kpi-body">
            <span className="tx-kpi-label">Dépenses</span>
            <strong className="tx-kpi-value">{formatAmount(expense)}</strong>
            <span className="tx-kpi-hint">{plural(expenseCount, 'sortie', 'sorties')} sur la période</span>
          </div>
        </Card>
        <Card className="tx-kpi tx-kpi--balance">
          <span className="tx-kpi-icon">
            <Wallet size={18} />
          </span>
          <div className="tx-kpi-body">
            <span className="tx-kpi-label">Solde de la période</span>
            <strong className={`tx-kpi-value ${balance < 0 ? 'is-negative' : ''}`}>{formatAmount(balance)}</strong>
            <span className="tx-kpi-hint">{plural(filtered.length, 'transaction')} affichée{filtered.length > 1 ? 's' : ''}</span>
          </div>
        </Card>
      </div>

      <Card className="tx-toolbar">
        <div className="tx-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            data-tour="tx_search_input"
            aria-label="Rechercher une transaction"
            placeholder="Rechercher une catégorie ou une description…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="tx-search-clear" aria-label="Effacer la recherche" onClick={() => setSearch('')}>
              <X size={14} />
            </button>
          )}
        </div>

        <div className="tx-filter-row">
          <span className="tx-filter-label">Type</span>
          <div className="chip-row" data-tour="tx_filter_chips">
            {TYPE_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className={`chip tx-type-chip ${typeFilter === f.value ? 'active' : ''}`}
                aria-pressed={typeFilter === f.value}
                onClick={() => setTypeFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="tx-filter-row">
          <span className="tx-filter-label">Période</span>
          <div className="chip-row tx-periods">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                type="button"
                className={`chip ${period === p.value ? 'active' : ''}`}
                aria-pressed={period === p.value}
                onClick={() => setPeriod(p.value)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card className="tx-list-card">
        <div className="tx-list-head">
          <div className="tx-list-title">
            <span className="tx-list-icon">
              <ReceiptText size={17} />
            </span>
            <div>
              <strong>Historique</strong>
              <span className="tx-list-sub">{range.label}</span>
            </div>
          </div>
          <span className="tx-count">{plural(filtered.length, 'opération')}</span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Wallet size={32} />}
            title="Aucune transaction ici"
            subtitle="Rien à afficher pour cette période. Changez de période ou ajoutez une transaction."
            action={<Link href="/transactions/new" className="btn btn-sm"><Plus size={14} /> Ajouter une transaction</Link>}
          />
        ) : (
          <div className="tx-list">
            {filtered.map((t, index) => {
              const meta = TRANSACTION_TYPE_LABELS[t.type] || TRANSACTION_TYPE_LABELS.depense;
              const positive = isIncome(t) || t.type === 'retrait_epargne';
              const color = getCategoryColor(t.category, isDark);
              const tone = positive ? 'is-income' : t.type === 'depense' ? 'is-expense' : 'is-neutral';
              return (
                <div key={t.id} className="list-item tx-row" data-tour={index === 0 ? 'tx_first_item' : undefined}>
                  <span
                    className="tx-row-icon"
                    style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}
                    aria-hidden="true"
                  >
                    {positive ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />}
                  </span>

                  <div className="tx-row-main">
                    <div className="tx-row-title">
                      <span className="tx-row-cat">{t.category}</span>
                      <span className={`badge tx-row-badge ${tone}`}>{meta.label}</span>
                    </div>
                    <div className="tx-row-meta">
                      <span className="tx-row-desc ellipsis">{t.description || '—'}</span>
                      <span className="tx-row-sep" aria-hidden="true">·</span>
                      <span className="tx-row-date">{formatDate(t.date)}</span>
                    </div>
                  </div>

                  <span className={`mono-amount tx-row-amount ${positive ? 'is-income' : 'is-expense'}`}>
                    {positive ? '+' : '−'}{formatAmount(t.amount, false)}
                  </span>

                  <div className="tx-row-actions">
                    <Link href={`/transactions/new?edit=${t.id}`} className="icon-btn tx-action" aria-label="Modifier" title="Modifier">
                      <Pencil size={15} />
                    </Link>
                    <button
                      type="button"
                      className="icon-btn tx-action tx-action-danger"
                      aria-label="Supprimer"
                      title="Supprimer"
                      onClick={() => {
                        if (window.confirm('Voulez-vous supprimer cette transaction ?')) remove('transaction', t.id);
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
