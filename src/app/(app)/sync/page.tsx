'use client';

import React, { useEffect, useState } from 'react';
import { CloudOff, Database, ListChecks, RefreshCw, ShieldAlert, TriangleAlert, WifiOff } from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { PageHeader, ErrorBox, NoticeBox, EmptyState } from '@/components/ui';
import { syncService, SyncState } from '@/lib/sync';
import { formatDateTime } from '@/lib/format';

const ENTITY_LABELS: Record<string, string> = {
  transaction: 'Transactions',
  customer: 'Clients',
  activity: 'Activités',
  debt: 'Dettes/Prêts',
  savings_goal: 'Objectifs épargne',
  intel_note: 'Notes/Rappels',
  invoice: 'Factures',
  activity_recette: 'Recettes activité',
  stock: 'Stock',
  product_catalog: 'Catalogue produits',
  business_profile: 'Profil business',
  recurring_flow: 'Flux récurrents',
};
const entityLabel = (entity: string) => ENTITY_LABELS[entity] || entity;

export default function SyncPage() {
  const { isGuest } = useAuth();
  const [state, setState] = useState<SyncState>({
    syncing: false,
    lastSyncAt: null,
    pending: 0,
    rejected: 0,
    rejectedReasons: [],
    error: null,
    lastPullCounts: {},
  });

  useEffect(() => syncService.subscribe(setState), []);

  const handleSync = async () => {
    await syncService.forceSync();
  };

  const pulledEntries = Object.entries(state.lastPullCounts || {});

  return (
    <div className="sy-page">
      <PageHeader
        title="Synchronisation"
        subtitle="Sauvegarde de vos données sur votre compte Trivida"
        action={
          <button className="btn btn-sm" onClick={handleSync} disabled={state.syncing || isGuest}>
            <RefreshCw size={15} className={state.syncing ? 'sy-spin' : ''} /> {state.syncing ? 'Synchronisation…' : 'Synchroniser'}
          </button>
        }
      />

      {isGuest && (
        <NoticeBox>
          <span className="sy-notice-row">
            <CloudOff size={16} /> Mode invité : la synchronisation est disponible uniquement avec un compte.
          </span>
        </NoticeBox>
      )}

      <ErrorBox message={state.error} />

      <section className={`sy-hero ${state.rejected > 0 ? 'is-warning' : state.pending > 0 ? 'is-pending' : ''}`}>
        <div className="sy-hero-glow" aria-hidden="true" />
        <div className="sy-hero-top">
          <span className="sy-hero-icon" aria-hidden="true">
            {state.syncing ? <RefreshCw size={18} className="sy-spin" /> : state.pending > 0 ? <ListChecks size={18} /> : <ShieldAlert size={18} />}
          </span>
          <span className="sy-hero-label">État de la synchronisation</span>
        </div>
        <strong className="sy-hero-value">
          {state.syncing
            ? 'Synchronisation en cours…'
            : state.rejected > 0
              ? `${state.rejected} opération${state.rejected > 1 ? 's' : ''} refusée${state.rejected > 1 ? 's' : ''}`
              : state.pending > 0
                ? `${state.pending} opération${state.pending > 1 ? 's' : ''} en attente`
                : state.lastSyncAt
                  ? 'Tout est synchronisé'
                  : 'Prêt pour la synchronisation'}
        </strong>
        <div className="sy-hero-sub">
          {state.lastSyncAt
            ? `Dernière synchro le ${formatDateTime(state.lastSyncAt)}`
            : 'Aucune synchronisation effectuée pour le moment.'}
        </div>
      </section>

      <div className="sy-kpis">
        <div className="sy-kpi is-sync">
          <span className="sy-kpi-icon" aria-hidden="true"><RefreshCw size={18} /></span>
          <div className="sy-kpi-body">
            <span className="sy-kpi-label">Dernière synchro</span>
            <span className="sy-kpi-value">{state.lastSyncAt ? formatDateTime(state.lastSyncAt) : 'Jamais'}</span>
          </div>
        </div>
        <div className="sy-kpi is-pending">
          <span className="sy-kpi-icon" aria-hidden="true"><ListChecks size={18} /></span>
          <div className="sy-kpi-body">
            <span className="sy-kpi-label">Opérations en attente</span>
            <span className="sy-kpi-value">{state.pending}</span>
          </div>
        </div>
        <div className={`sy-kpi is-rejected ${state.rejected > 0 ? 'has-error' : ''}`}>
          <span className="sy-kpi-icon" aria-hidden="true"><TriangleAlert size={18} /></span>
          <div className="sy-kpi-body">
            <span className="sy-kpi-label">Refusées par le serveur</span>
            <span className="sy-kpi-value">{state.rejected}</span>
          </div>
        </div>
      </div>

      {pulledEntries.length > 0 && (
        <div className="card sy-card">
          <div className="sy-card-head">
            <span className="sy-card-icon" aria-hidden="true"><Database size={18} /></span>
            <div>
              <strong>Éléments récupérés</strong>
              <span>Dernière récupération depuis tes autres appareils</span>
            </div>
            <span className="sy-count">{pulledEntries.length}</span>
          </div>
          <div className="sy-pull-list">
            {pulledEntries.map(([entity, count]) => (
              <div key={entity} className="sy-pull-row">
                <span>{entityLabel(entity)}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {state.rejected > 0 && (
        <div className="card sy-card sy-rejected-card">
          <div className="sy-card-head">
            <span className="sy-card-icon is-warning" aria-hidden="true"><TriangleAlert size={18} /></span>
            <div>
              <strong>Opérations non synchronisées</strong>
              <span>Elles restent enregistrées sur cet appareil.</span>
            </div>
            <span className="sy-count is-warning">{state.rejected}</span>
          </div>
          <p className="sy-card-text">
            Le serveur les a refusées pour la raison suivante :
          </p>
          <div className="sy-reasons">
            {state.rejectedReasons.map((reason) => (
              <div key={reason} className="sy-reason">{reason}</div>
            ))}
          </div>
          <p className="sy-card-text sy-card-text-muted">
            Les clients, activités, factures, recettes et stocks exigent un abonnement Premium ou Business sur le serveur.
            Les transactions, objectifs d&apos;épargne, dettes, flux récurrents et notes se synchronisent sur tous les comptes.
          </p>
        </div>
      )}

      {!state.lastSyncAt && state.pending === 0 && state.rejected === 0 && !state.syncing && (
        <div className="card sy-card">
          <EmptyState
            icon={<WifiOff size={30} />}
            title="Rien à synchroniser pour l’instant"
            subtitle="Tes prochaines opérations seront envoyées automatiquement dès que la connexion sera disponible."
          />
        </div>
      )}

      <div className="card sy-card sy-offline-card">
        <div className="sy-card-head">
          <span className="sy-card-icon is-offline" aria-hidden="true"><CloudOff size={18} /></span>
          <div>
            <strong>Fonctionnement hors ligne</strong>
            <span>Tu peux continuer à utiliser Trivida même sans internet.</span>
          </div>
        </div>
        <p className="sy-card-text">
          Trivida fonctionne même sans internet. Vos opérations sont enregistrées sur cet appareil, puis envoyées à
          votre compte dès que la connexion revient. Vos données des autres appareils sont récupérées automatiquement.
        </p>
      </div>
    </div>
  );
}
