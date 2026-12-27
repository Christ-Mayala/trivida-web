'use client';

import React from 'react';
import { Info, Lightbulb } from 'lucide-react';
import { useData } from '@/context/DataProvider';

interface PlainLanguageGuideProps {
  title: string;
  example?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

/** Encadré d'explication en langage simple (repris du composant mobile PlainLanguageGuide). */
export function PlainLanguageGuide({ title, example, icon, children }: PlainLanguageGuideProps) {
  return (
    <div className="plain-guide">
      <div className="plain-guide-head">
        <div className="cat-icon" style={{ background: 'var(--primary-container)', color: 'var(--primary)' }}>
          {icon || <Lightbulb size={18} />}
        </div>
        <strong>{title}</strong>
      </div>
      <div className="plain-guide-text">{children}</div>
      {example && (
        <div className="plain-guide-example">
          <span className="small muted">Exemple</span>
          <div>{example}</div>
        </div>
      )}
    </div>
  );
}

/** Signale que les analyses reposent sur peu de données (repris de DataQualityNotice). */
export function DataQualityNotice() {
  const { collections } = useData();
  const personalTx = collections.transaction.filter((t) => !t.isBusiness);
  if (personalTx.length >= 5) return null;
  return (
    <div className="data-quality">
      <Info size={15} />
      <span>
        Il y a encore peu d’opérations enregistrées : les analyses sont limitées. Ajoutez vos dépenses et revenus au fil des jours pour des résultats plus fiables.
      </span>
    </div>
  );
}
