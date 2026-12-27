'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Building2, FileText, Package, TrendingUp, Trophy, Users, Wallet } from 'lucide-react';
import { useData } from '@/context/DataProvider';
import { Card, PageHeader } from '@/components/ui';
import { ActivitiesPanel, CustomersPanel, InvoicesPanel, RankingPanel, StocksPanel } from '@/components/business';
import { formatAmount } from '@/lib/format';
import { recettesTotalByActivity } from '@/lib/business';

const TABS = [
  { value: 'activities', label: 'Activités', icon: Building2 },
  { value: 'ranking', label: 'Classement', icon: Trophy },
  { value: 'customers', label: 'Clients', icon: Users },
  { value: 'invoices', label: 'Factures', icon: FileText },
  { value: 'stocks', label: 'Stocks', icon: Package },
] as const;

type TabValue = (typeof TABS)[number]['value'];

export default function BusinessPage() {
  const { collections } = useData();
  const [tab, setTab] = useState<TabValue>('activities');
  const unpaidAll = collections.invoice.filter((i) => !['payée', 'payé', 'paid'].includes(String(i.status || '')));
  const unpaidAmount = unpaidAll.reduce((s, i) => s + i.amount, 0);
  const totalRecettes = useMemo(() => {
    const totals = recettesTotalByActivity(collections.activity_recette);
    return Object.values(totals).reduce((a, b) => a + b, 0);
  }, [collections.activity_recette]);

  return (
    <div className="bz-page">
      <PageHeader
        title="Business"
        subtitle="Activités, recettes, clients, factures et stock"
        action={<Link href="/business/team" className="btn btn-outline btn-sm"><Users size={14} /> Équipe Business</Link>}
      />

      <Card hero className="bz-hero">
        <div className="bz-hero-glow" aria-hidden="true" />
        <div className="bz-hero-main">
          <div className="bz-hero-label">
            <TrendingUp size={15} /> Recettes cumulées
          </div>
          <div className="bz-hero-amount">{formatAmount(totalRecettes)}</div>
          <div className="bz-hero-meta">
            <span className="bz-hero-chip">
              <Building2 size={13} /> {collections.activity.length} activité{collections.activity.length > 1 ? 's' : ''}
            </span>
            <span className="bz-hero-chip">
              <Wallet size={13} /> {collections.activity_recette.length} entrée{collections.activity_recette.length > 1 ? 's' : ''}
            </span>
          </div>
        </div>
        <div className="bz-hero-stats">
          <div className="bz-hero-stat">
            <span className="bz-hero-stat-icon is-due" aria-hidden="true"><FileText size={16} /></span>
            <div className="bz-hero-stat-body">
              <span className="bz-hero-stat-label">À encaisser</span>
              <span className="bz-hero-stat-value">{formatAmount(unpaidAmount)}</span>
            </div>
          </div>
          <div className="bz-hero-stat">
            <span className="bz-hero-stat-icon is-clients" aria-hidden="true"><Users size={16} /></span>
            <div className="bz-hero-stat-body">
              <span className="bz-hero-stat-label">Clients</span>
              <span className="bz-hero-stat-value">{collections.customer.length}</span>
            </div>
          </div>
        </div>
      </Card>

      <div className="bz-tabs" role="tablist" aria-label="Sections Business">
        {TABS.map((t) => {
          const Icon = t.icon;
          const count = t.value === 'invoices' && unpaidAll.length > 0 ? unpaidAll.length : null;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              className={`chip bz-tab ${tab === t.value ? 'active' : ''}`}
              onClick={() => setTab(t.value)}
            >
              <Icon size={14} />
              {t.label}
              {count !== null && <span className="bz-tab-count">{count}</span>}
            </button>
          );
        })}
      </div>

      <Card className="bz-panel-card">
        {tab === 'activities' && <ActivitiesPanel />}
        {tab === 'ranking' && <RankingPanel />}
        {tab === 'customers' && <CustomersPanel />}
        {tab === 'invoices' && <InvoicesPanel />}
        {tab === 'stocks' && <StocksPanel />}
      </Card>
    </div>
  );
}
