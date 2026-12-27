'use client';

import React from 'react';
import { Card, PageHeader } from '@/components/ui';
import { CustomersPanel } from '@/components/business';

export default function CustomersPage() {
  return (
    <div className="bz-page">
      <PageHeader title="Clients" subtitle="Votre répertoire clients" />
      <Card className="bz-panel-card">
        <CustomersPanel />
      </Card>
    </div>
  );
}
