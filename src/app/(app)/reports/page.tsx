'use client';

import React, { useMemo, useState } from 'react';
import { BarChart3, CalendarRange, PieChart, ReceiptText, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Card, PageHeader } from '@/components/ui';
import { formatAmount, getCategoryColor, getPeriodDateRange } from '@/lib/format';
import { PERIODS, PeriodMode } from '@/lib/constants';

export default function ReportsPage() {
  const { collections } = useData();
  const [period, setPeriod] = useState<PeriodMode>('30days');
  const range = getPeriodDateRange(period, 0);

  const data = useMemo(() => {
    const tx = collections.transaction.filter((t) => t.date >= range.start && t.date <= range.end);
    const income = tx.filter((t) => t.type === 'revenu').reduce((s, t) => s + t.amount, 0);
    const expense = tx.filter((t) => t.type === 'depense' && t.category !== 'Épargne').reduce((s, t) => s + t.amount, 0);
    const saved = tx.filter((t) => t.type === 'depense' && t.category === 'Épargne').reduce((s, t) => s + t.amount, 0);

    const byCategory: Record<string, number> = {};
    tx.filter((t) => t.type === 'depense' && t.category !== 'Épargne').forEach((t) => {
      byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
    });
    const categories = Object.entries(byCategory)
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    // Répartition sur la période sélectionnée (recalculée avec les filtres)
    const months: { label: string; income: number; expense: number }[] = [];
    const rangeDays = Math.max(1, Math.round((range.end - range.start) / 86400000));
    if (rangeDays <= 45) {
      const dayCount = Math.min(rangeDays, 31);
      for (let i = dayCount - 1; i >= 0; i--) {
        const dayStart = new Date(range.end);
        dayStart.setDate(dayStart.getDate() - i);
        dayStart.setHours(0, 0, 0, 0);
        const dayEnd = new Date(dayStart);
        dayEnd.setHours(23, 59, 59, 999);
        const mtx = tx.filter((t) => t.date >= dayStart.getTime() && t.date <= dayEnd.getTime());
        months.push({
          label: dayStart.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
          income: mtx.filter((t) => t.type === 'revenu').reduce((s, t) => s + t.amount, 0),
          expense: mtx.filter((t) => t.type === 'depense' && t.category !== 'Épargne').reduce((s, t) => s + t.amount, 0),
        });
      }
    } else {
      const monthCount = rangeDays <= 120 ? 4 : 6;
      const now = new Date(range.end);
      for (let i = monthCount - 1; i >= 0; i--) {
        const start = new Date(now.getFullYear(), now.getMonth() - i, 1).getTime();
        const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999).getTime();
        const mtx = collections.transaction.filter((t) => t.date >= Math.max(start, range.start) && t.date <= Math.min(end, range.end));
        months.push({
          label: new Date(start).toLocaleDateString('fr-FR', { month: 'short' }),
          income: mtx.filter((t) => t.type === 'revenu').reduce((s, t) => s + t.amount, 0),
          expense: mtx.filter((t) => t.type === 'depense' && t.category !== 'Épargne').reduce((s, t) => s + t.amount, 0),
        });
      }
    }
    const maxMonth = Math.max(1, ...months.flatMap((m) => [m.income, m.expense]));
    return { income, expense, saved, categories, months, maxMonth, count: tx.length };
  }, [collections.transaction, range.start, range.end]);

  return (
    <div className="rp-page">
      <PageHeader title="Rapports" subtitle={range.label} />

      <div className="chip-row rp-periods" role="tablist" aria-label="Période du rapport">
        {PERIODS.map((p) => (
          <button
            key={p.value}
            type="button"
            role="tab"
            aria-selected={period === p.value}
            className={`chip ${period === p.value ? 'active' : ''}`}
            onClick={() => setPeriod(p.value)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="rp-kpis">
        <div className="rp-kpi is-revenue">
          <span className="rp-kpi-icon" aria-hidden="true"><TrendingUp size={18} /></span>
          <div className="rp-kpi-body">
            <span className="rp-kpi-label">Revenus</span>
            <span className="rp-kpi-value">{formatAmount(data.income, false)}</span>
          </div>
        </div>
        <div className="rp-kpi is-expense">
          <span className="rp-kpi-icon" aria-hidden="true"><TrendingDown size={18} /></span>
          <div className="rp-kpi-body">
            <span className="rp-kpi-label">Dépenses</span>
            <span className="rp-kpi-value">{formatAmount(data.expense, false)}</span>
          </div>
        </div>
        <div className="rp-kpi is-saved">
          <span className="rp-kpi-icon" aria-hidden="true"><Wallet size={18} /></span>
          <div className="rp-kpi-body">
            <span className="rp-kpi-label">Épargne</span>
            <span className="rp-kpi-value">{formatAmount(data.saved, false)}</span>
          </div>
        </div>
        <div className="rp-kpi">
          <span className="rp-kpi-icon" aria-hidden="true"><ReceiptText size={18} /></span>
          <div className="rp-kpi-body">
            <span className="rp-kpi-label">Transactions</span>
            <span className="rp-kpi-value">{data.count}</span>
          </div>
        </div>
      </div>

      <Card className="rp-chart-card">
        <div className="rp-card-head">
          <div className="rp-card-title">
            <span className="rp-card-icon" aria-hidden="true"><BarChart3 size={17} /></span>
            <div>
              <strong>Évolution sur 6 mois</strong>
              <span className="rp-card-sub">Comparaison des revenus et des dépenses</span>
            </div>
          </div>
          <span className="rp-legend">
            <span className="rp-legend-item"><i className="is-income" /> Revenus</span>
            <span className="rp-legend-item"><i className="is-expense" /> Dépenses</span>
          </span>
        </div>

        <div className="rp-chart" role="img" aria-label="Graphique des revenus et dépenses sur la période">
          {data.months.map((m, idx) => (
            <div key={idx} className={`rp-chart-col ${data.months.length > 14 ? 'is-dense' : ''}`}>
              <div className="rp-chart-bars">
                <div
                  className="rp-bar is-income"
                  title={`Revenus ${formatAmount(m.income, false)}`}
                  style={{ height: `${(m.income / data.maxMonth) * 100}%`, minHeight: m.income > 0 ? 3 : 0 }}
                />
                <div
                  className="rp-bar is-expense"
                  title={`Dépenses ${formatAmount(m.expense, false)}`}
                  style={{ height: `${(m.expense / data.maxMonth) * 100}%`, minHeight: m.expense > 0 ? 3 : 0 }}
                />
              </div>
              <span className="rp-chart-label">{m.label}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card className="rp-cat-card">
        <div className="rp-card-head">
          <div className="rp-card-title">
            <span className="rp-card-icon" aria-hidden="true"><PieChart size={17} /></span>
            <div>
              <strong>Dépenses par catégorie</strong>
              <span className="rp-card-sub">Part de chaque poste sur la période</span>
            </div>
          </div>
          {data.categories.length > 0 && (
            <span className="rp-count"><CalendarRange size={13} /> {data.categories.length} catégorie{data.categories.length > 1 ? 's' : ''}</span>
          )}
        </div>

        {data.categories.length === 0 ? (
          <div className="rp-empty">Aucune dépense sur cette période.</div>
        ) : (
          <div className="rp-cat-list">
            {data.categories.map(({ category, amount }) => {
              const share = Math.round((amount / (data.expense || 1)) * 100);
              const width = (amount / (data.categories[0]?.amount || 1)) * 100;
              return (
                <div key={category} className="rp-cat-row">
                  <div className="rp-cat-top">
                    <span className="rp-cat-name">
                      <i className="rp-cat-dot" style={{ background: getCategoryColor(category) }} aria-hidden="true" />
                      {category}
                    </span>
                    <span className="rp-cat-amount">
                      <span className="mono-amount">{formatAmount(amount, false)}</span>
                      <span className="rp-cat-share">{share}%</span>
                    </span>
                  </div>
                  <div className="progress rp-cat-track">
                    <div style={{ width: `${Math.max(2, Math.min(100, width))}%`, background: getCategoryColor(category) }} />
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
