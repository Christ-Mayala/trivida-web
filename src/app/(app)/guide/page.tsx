'use client';

import React, { useMemo } from 'react';
import { ArrowRight, BookOpen, Compass, ListChecks, PlayCircle, RotateCcw } from 'lucide-react';
import { useOnboarding } from '@/context/OnboardingProvider';
import { GUIDE_SECTIONS, GUIDE_STEPS, TOTAL_TOUR_STEPS } from '@/onboarding/guideRegistry';
import { getIcon } from '@/onboarding/icons';
import { PageHeader } from '@/components/ui';

export default function GuidePage() {
  const { startTourAt, replayTour, currentStepId, tourActive } = useOnboarding();

  const sections = useMemo(
    () =>
      GUIDE_SECTIONS.map((section) => ({
        ...section,
        steps: GUIDE_STEPS.filter((step) => step.section === section.id),
      })).filter((section) => section.steps.length > 0),
    [],
  );

  return (
    <div className="gd-page">
      <PageHeader
        title="Guide complet"
        subtitle={`${TOTAL_TOUR_STEPS} étapes pour prendre en main Trivida`}
        action={
          <button className="btn btn-sm" onClick={() => startTourAt(0)}>
            <PlayCircle size={15} /> Commencer le parcours
          </button>
        }
      />

      <section className="gd-hero">
        <div className="gd-hero-glow" aria-hidden="true" />
        <div className="gd-hero-kicker"><Compass size={14} /> PARCOURS INTERACTIF</div>
        <h2 className="gd-hero-title">Découvrir l’application pas à pas</h2>
        <p className="gd-hero-text">
          Chaque étape ouvre l’écran concerné, met en évidence l’élément utile et explique à quoi il sert. Tu peux passer ou revenir en arrière à tout moment. Aucune étape ne modifie tes données.
        </p>
        <div className="gd-hero-actions">
          <button className="btn btn-sm gd-hero-primary" onClick={() => startTourAt(0)}>
            <PlayCircle size={15} /> {tourActive ? `Reprendre (étape ${currentStepId + 1})` : 'Lancer le tutoriel'}
          </button>
          <button className="btn btn-sm gd-hero-ghost" onClick={replayTour}>
            <RotateCcw size={15} /> Rejouer depuis le début
          </button>
        </div>
        <div className="gd-hero-stats">
          <span><BookOpen size={14} /> {sections.length} parties</span>
          <span><ListChecks size={14} /> {GUIDE_STEPS.length} étapes guidées</span>
        </div>
      </section>

      <div className="gd-grid">
        {sections.map((section) => {
          const Icon = getIcon(section.icon);
          const firstIndex = GUIDE_STEPS.findIndex((step) => step.section === section.id);
          return (
            <section key={section.id} className="card gd-section guide-section">
              <div className="gd-section-head">
                <span className="gd-section-icon" aria-hidden="true"><Icon size={18} /></span>
                <div className="gd-section-title">
                  <strong>{section.title}</strong>
                  <span>{section.description}</span>
                </div>
                <span className="gd-section-count">{section.steps.length} étape{section.steps.length > 1 ? 's' : ''}</span>
              </div>
              <div className="gd-steps">
                {section.steps.map((step) => (
                  <button key={step.id} className="guide-step-link gd-step-link" onClick={() => startTourAt(step.id)}>
                    <span className="guide-step-num gd-step-num">{step.id + 1}</span>
                    <span className="gd-step-title">{step.title}</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                ))}
              </div>
              <button className="btn btn-sm btn-outline gd-section-cta" onClick={() => startTourAt(firstIndex >= 0 ? firstIndex : 0)}>
                <PlayCircle size={14} /> Lancer cette partie
              </button>
            </section>
          );
        })}
      </div>

      <div className="card gd-foot-card">
        <span className="gd-foot-icon" aria-hidden="true"><BookOpen size={18} /></span>
        <div>
          <strong>Tutoriels par écran</strong>
          <p>
            À la première visite d’un écran (Accueil, Transactions, Business, Épargne, Dettes, Profil, À propos), un mini-tutoriel explique ses boutons principaux. Pour le revoir, ouvre l’écran concerné puis relance-le depuis Profil &gt; Rejouer le tutoriel, ou depuis « Passer » / la fermeture de la bulle.
          </p>
        </div>
      </div>
    </div>
  );
}
