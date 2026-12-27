'use client';

import React from 'react';
import { Card, PageHeader } from '@/components/ui';

export default function AppLoading() {
  return (
    <div className="stack" aria-busy="true" aria-live="polite">
      <PageHeader title="Chargement…" subtitle="Préparation de l’écran" />
      <Card>
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ height: 18, width: '42%', borderRadius: 999, background: 'var(--surface-variant)' }} />
          <div style={{ height: 14, width: '78%', borderRadius: 999, background: 'var(--surface-variant)' }} />
          <div style={{ height: 14, width: '64%', borderRadius: 999, background: 'var(--surface-variant)' }} />
        </div>
      </Card>
      <div className="grid grid-2">
        <Card>
          <div style={{ height: 96, borderRadius: 12, background: 'var(--surface-variant)' }} />
        </Card>
        <Card>
          <div style={{ height: 96, borderRadius: 12, background: 'var(--surface-variant)' }} />
        </Card>
      </div>
      <Card>
        <div style={{ display: 'grid', gap: 10 }}>
          {[0, 1, 2].map((item) => (
            <div key={item} style={{ height: 42, borderRadius: 12, background: 'var(--surface-variant)' }} />
          ))}
        </div>
      </Card>
    </div>
  );
}