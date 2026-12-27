'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowRight, X } from 'lucide-react';
import {
  GUIDE_SECTIONS,
  GUIDE_STEPS,
  SCREEN_TOURS,
  TOTAL_TOUR_STEPS,
  type GuideStep,
  type ScreenTourStep,
} from '@/onboarding/guideRegistry';
import { getIcon } from '@/onboarding/icons';
import { storage } from '@/lib/storage';

const TOUR_DONE_KEY = 'guide_tour_done';

interface OnboardingContextValue {
  tourActive: boolean;
  currentStepId: number;
  currentStep: GuideStep | null;
  startTourAt: (index?: number) => void;
  replayTour: () => void;
  nextStep: () => void;
  previousStep: () => void;
  skipTour: () => void;
  screenTourActive: boolean;
  startScreenTour: (path?: string) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

const pathOf = (route: string | null) => (route ? route.split('?')[0] : null);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [tourActive, setTourActive] = useState(false);
  const [currentStepId, setCurrentStepId] = useState(0);
  const [screenTourPath, setScreenTourPath] = useState<string | null>(null);
  const [screenStepIndex, setScreenStepIndex] = useState(0);
  const [rect, setRect] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const measureTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentStep = tourActive ? GUIDE_STEPS[currentStepId] || null : null;
  const screenTour = screenTourPath ? SCREEN_TOURS[screenTourPath] : null;
  const screenStep: ScreenTourStep | null = screenTour ? screenTour.steps[screenStepIndex] || null : null;
  const active = tourActive || Boolean(screenTour && screenStep);
  const step = tourActive ? currentStep : null;
  const targetKey = tourActive ? currentStep?.targetKey : screenStep?.targetKey;
  const noTarget = tourActive ? Boolean(currentStep?.noTarget) : false;

  // ── Mini-tutoriel à la première visite d'un écran ─────────────────────────
  useEffect(() => {
    if (tourActive || screenTourPath) return;
    const tour = pathname ? SCREEN_TOURS[pathname] : null;
    if (!tour) return;
    const seen = storage.get(`guide_screentour_${tour.name}`);
    if (seen === 'true') return;
    const timer = setTimeout(() => {
      // Re-vérifie au moment d'ouvrir : un test ou un autre écran a pu marquer le tutoriel comme vu.
      if (storage.get(`guide_screentour_${tour.name}`) === 'true') return;
      setScreenStepIndex(0);
      setScreenTourPath(pathname);
    }, 500);
    return () => clearTimeout(timer);
  }, [pathname, tourActive, screenTourPath]);

  // ── Navigation quand l'étape globale change d'écran ──────────────────────
  useEffect(() => {
    if (!tourActive || !currentStep?.route) return;
    const targetPath = pathOf(currentStep.route);
    if (targetPath && targetPath !== pathname) {
      router.push(currentStep.route);
    }
  }, [tourActive, currentStep, pathname, router]);

  // ── Mesure de la cible (spotlight) ────────────────────────────────────────
  const measure = useCallback(() => {
    if (!active || !targetKey || noTarget) {
      setRect(null);
      return;
    }
    const el = document.querySelector(`[data-tour="${targetKey}"]`) as HTMLElement | null;
    if (!el) {
      setRect(null);
      return;
    }
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
      else setRect(null);
    };
    update();
    if (measureTimer.current) clearTimeout(measureTimer.current);
    measureTimer.current = setTimeout(update, 450);
  }, [active, targetKey, noTarget]);

  useEffect(() => {
    const timer = setTimeout(measure, 420);
    return () => clearTimeout(timer);
  }, [measure, pathname, currentStepId, screenStepIndex]);

  useEffect(() => {
    if (!active) return;
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [active, measure]);

  const closeAll = useCallback(() => {
    setTourActive(false);
    setScreenTourPath(null);
    setScreenStepIndex(0);
    setRect(null);
  }, []);

  const markTourDone = useCallback(() => storage.set(TOUR_DONE_KEY, 'true'), []);

  const startTourAt = useCallback((index = 0) => {
    const safe = Math.max(0, Math.min(TOTAL_TOUR_STEPS - 1, index));
    setScreenTourPath(null);
    setScreenStepIndex(0);
    setCurrentStepId(safe);
    setTourActive(true);
    const target = GUIDE_STEPS[safe];
    if (target?.route) {
      const targetPath = pathOf(target.route);
      if (targetPath && targetPath !== pathname) router.push(target.route);
    }
  }, [pathname, router]);

  const nextStep = useCallback(() => {
    if (currentStepId + 1 >= TOTAL_TOUR_STEPS) {
      closeAll();
      markTourDone();
      return;
    }
    setCurrentStepId(currentStepId + 1);
  }, [currentStepId, closeAll, markTourDone]);

  const previousStep = useCallback(() => {
    if (currentStepId <= 0) return;
    setCurrentStepId(currentStepId - 1);
  }, [currentStepId]);

  const skipTour = useCallback(() => {
    closeAll();
    markTourDone();
  }, [closeAll, markTourDone]);

  const replayTour = useCallback(() => {
    Object.values(SCREEN_TOURS).forEach((tour) => storage.remove(`guide_screentour_${tour.name}`));
    startTourAt(0);
  }, [startTourAt]);

  const startScreenTour = useCallback((path?: string) => {
    const p = path || pathname;
    if (!p || !SCREEN_TOURS[p]) return;
    setScreenStepIndex(0);
    setScreenTourPath(p);
  }, [pathname]);

  // ── Mini-tour : avance / saut ─────────────────────────────────────────────
  const closeScreenTour = useCallback(() => {
    if (screenTour) storage.set(`guide_screentour_${screenTour.name}`, 'true');
    setScreenTourPath(null);
    setScreenStepIndex(0);
    setRect(null);
  }, [screenTour]);

  const nextScreenStep = useCallback(() => {
    if (!screenTour) return;
    if (screenStepIndex + 1 >= screenTour.steps.length) {
      closeScreenTour();
      return;
    }
    setScreenStepIndex(screenStepIndex + 1);
  }, [screenTour, screenStepIndex, closeScreenTour]);

  // ── Données d'affichage de la bulle ───────────────────────────────────────
  const display = tourActive && step
    ? {
        icon: step.icon,
        title: step.title,
        text: step.text,
        actionLabel: step.actionLabel,
        sectionTitle: GUIDE_SECTIONS.find((s) => s.id === step.section)?.title || 'Parcours',
        globalIndex: currentStepId,
        total: TOTAL_TOUR_STEPS,
        isLast: currentStepId === TOTAL_TOUR_STEPS - 1,
      }
    : screenTour && screenStep
      ? {
          icon: screenStep.icon,
          title: screenStep.title,
          text: screenStep.text,
          actionLabel: screenStep.actionLabel,
          sectionTitle: 'Aide de l’écran',
          globalIndex: screenStepIndex,
          total: screenTour.steps.length,
          isLast: screenStepIndex === screenTour.steps.length - 1,
        }
      : null;

  const value = useMemo<OnboardingContextValue>(() => ({
    tourActive,
    currentStepId,
    currentStep,
    startTourAt,
    replayTour,
    nextStep,
    previousStep,
    skipTour,
    screenTourActive: Boolean(screenTour && screenStep),
    startScreenTour,
  }), [tourActive, currentStepId, currentStep, startTourAt, replayTour, nextStep, previousStep, skipTour, screenTour, screenStep, startScreenTour]);

  const Icon = display ? getIcon(display.icon) : null;

  return (
    <OnboardingContext.Provider value={value}>
      {children}
      {active && display && (
        <div className="tour-root" role="dialog" aria-modal="true" aria-label={display.title}>
          <div className="tour-blocker" onClick={tourActive ? nextStep : nextScreenStep} />
          {rect ? (
            <>
              <div className="tour-shade" style={{ top: 0, left: 0, right: 0, height: Math.max(0, rect.top - 8) }} />
              <div className="tour-shade" style={{ top: Math.max(0, rect.top - 8), left: 0, width: Math.max(0, rect.left - 8), height: rect.height + 16 }} />
              <div className="tour-shade" style={{ top: Math.max(0, rect.top - 8), left: rect.left + rect.width + 8, right: 0, height: rect.height + 16 }} />
              <div className="tour-shade" style={{ top: rect.top + rect.height + 8, left: 0, right: 0, bottom: 0 }} />
              <div
                className="tour-ring"
                style={{ top: rect.top - 10, left: rect.left - 10, width: rect.width + 20, height: rect.height + 20 }}
              />
            </>
          ) : (
            <div className="tour-shade" style={{ inset: 0 }} />
          )}

          <div className="tour-bubble">
            <div className="tour-progress">
              {Array.from({ length: Math.min(display.total, 60) }).map((_, i) => (
                <span key={i} className={i <= display.globalIndex ? 'dot on' : 'dot'} />
              ))}
            </div>
            <div className="tour-head">
              <div className="tour-icon">{Icon && <Icon size={20} />}</div>
              <div className="flex-1">
                <div className="tour-title">{display.title}</div>
                <div className="tour-counter">{display.sectionTitle} · Étape {display.globalIndex + 1} / {display.total}</div>
              </div>
              <button className="icon-btn" aria-label="Fermer le tutoriel" onClick={tourActive ? skipTour : closeScreenTour}>
                <X size={18} />
              </button>
            </div>
            <p className="tour-text">{display.text}</p>
            <div className="tour-actions">
              {tourActive && currentStepId > 0 ? (
                <button className="link small" onClick={previousStep}>Précédent</button>
              ) : (
                <button className="link small" onClick={tourActive ? skipTour : closeScreenTour}>Passer</button>
              )}
              <button className="btn btn-sm tour-next" onClick={tourActive ? nextStep : nextScreenStep}>
                {display.actionLabel}
                {!display.isLast && <ArrowRight size={13} />}
              </button>
            </div>
          </div>
        </div>
      )}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding doit être utilisé dans OnboardingProvider');
  return ctx;
}
