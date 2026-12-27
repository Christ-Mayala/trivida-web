'use client';

import React from 'react';
import { Card, PageHeader } from '@/components/ui';
import { InvoicesPanel } from '@/components/business';

export default function InvoicesPage() {
  return (
    <div className="bz-page">
      <PageHeader title="Factures" subtitle="Suivez vos factures émises et encaissées" />
      <Card className="bz-panel-card">
        <InvoicesPanel />
      </Card>
    </div>
  );
}
