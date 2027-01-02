'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, Check, CloudDownload, Download, Info, Lock, Share, ShieldCheck, Smartphone, WifiOff,
} from 'lucide-react';
import { Modal, PageHeader } from '@/components/ui';
import {
  isAppleMobile, canInstallApp, isAppInstalled, promptAppInstall, subscribeInstallState,
} from '@/components/InstallPrompt';

export default function AboutPage() {
  const [installReady, setInstallReady] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      setInstallReady(canInstallApp());
      setInstalled(isAppInstalled());
    };
    sync();
    return subscribeInstallState(sync);
  }, []);

  const handleInstall = async () => {
    if (installed) return;
    if (isAppleMobile()) {
      window.location.assign('/installation');
      return;
    }
    const outcome = await promptAppInstall();
    if (outcome === 'unavailable') setHelpOpen(true);
  };

  return (
    <div className="ab-page about-page">
      <PageHeader title="À propos" subtitle="Trivida — gestion financière en XAF" />

      <section className="ab-hero about-hero" data-tour="about_content">
        <div className="ab-hero-glow" aria-hidden="true" />
        <div className="ab-hero-logo">
          <img src="/trivida-logo.png" alt="Logo Trivida" className="about-logo" />
        </div>
        <div className="ab-hero-text">
          <strong className="ab-hero-name">Trivida</strong>
          <div className="ab-hero-slogan about-slogan">Tes finances et ton commerce, plus faciles à suivre.</div>
          <div className="ab-hero-version">Version web 1.0.0</div>
        </div>
      </section>

      <div className="ab-grid about-grid">
        <section className="card ab-card">
          <div className="ab-card-head">
            <span className="ab-card-icon" aria-hidden="true"><Info size={18} /></span>
            <strong>L’application</strong>
          </div>
          <p className="ab-card-text">
            Trivida vous aide à suivre vos dépenses et revenus en XAF, définir des objectifs d&apos;épargne,
            gérer vos dettes, factures, stocks et consulter des rapports clairs.
          </p>
          <p className="ab-card-note">
            L&apos;application fonctionne hors ligne : vos données sont enregistrées sur cet appareil.
            Avec un compte, elles sont aussi sauvegardées pour être retrouvées sur vos autres appareils.
          </p>
        </section>
        <section className="card ab-card">
          <div className="ab-card-head">
            <span className="ab-card-icon is-privacy" aria-hidden="true"><ShieldCheck size={18} /></span>
            <strong>Confidentialité</strong>
          </div>
          <p className="ab-card-note">
            Les informations de votre compte sont utilisées uniquement pour l&apos;authentification et la
            synchronisation de vos données financières. Vous pouvez vous déconnecter à tout moment.
          </p>
          <p className="ab-card-note">
            L&apos;assistant ne reçoit le résumé de vos finances que si vous l&apos;autorisez dans{' '}
            <Link href="/settings" className="link">Profil &amp; réglages</Link>. Les montants sont alors envoyés par tranches.
          </p>
          <Link href="/privacy" className="ab-privacy-link">
            Lire la politique de confidentialité <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </section>
      </div>

      <section className="card ab-card ab-mobile-card" aria-labelledby="about-install-title">
        <div className="ab-mobile-grid">
          <div className="ab-mobile-copy">
            <div className="ab-card-head">
              <span className="ab-card-icon is-install" aria-hidden="true"><Smartphone size={18} /></span>
              <strong id="about-install-title">Installer l’application mobile</strong>
            </div>
            <p className="ab-card-text">
              Emportez Trivida partout : ajoutez-la à l’écran d’accueil de votre téléphone pour l’ouvrir en
              plein écran, retrouver vos données hors ligne et accéder à votre solde en un geste.
            </p>
            <div className="ab-mobile-cta">
              <button
                type="button"
                className="btn ab-install-btn"
                onClick={handleInstall}
                disabled={installed}
              >
                {installed ? <Check size={17} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
                {installed ? 'Application installée' : 'Installer l’application mobile'}
              </button>
              <span className="ab-mobile-hint">
                {installed
                  ? 'Trivida est déjà ouverte comme une application.'
                  : installReady
                    ? 'Installation directe depuis votre navigateur.'
                    : 'Gratuit · Sans boutique d’applications'}
              </span>
            </div>
            <div className="ab-install-tags">
              <span><CloudDownload size={14} aria-hidden="true" /> Écran d’accueil</span>
              <span><WifiOff size={14} aria-hidden="true" /> Hors ligne</span>
              <span><Lock size={14} aria-hidden="true" /> Données protégées</span>
            </div>
          </div>
          <div className="ab-mobile-steps">
            <div className="ab-mobile-step">
              <span className="ab-platform"><Smartphone size={14} aria-hidden="true" /> Android</span>
              <p>
                Ouvrez Trivida dans Chrome, touchez le menu (trois points) puis{' '}
                <strong>Installer l’application</strong> ou <strong>Ajouter à l’écran d’accueil</strong>.
              </p>
            </div>
            <div className="ab-mobile-step">
              <span className="ab-platform"><Share size={14} aria-hidden="true" /> iPhone / iPad</span>
              <p>
                Ouvrez Trivida dans Safari, touchez <strong>Partager</strong> puis{' '}
                <strong>Sur l’écran d’accueil</strong> et <strong>Ajouter</strong>.
              </p>
            </div>
          </div>
        </div>
      </section>

      <Modal open={helpOpen} onClose={() => setHelpOpen(false)} title="Installer Trivida sur mobile">
        <div className="ab-install-help">
          <p>
            Si votre navigateur ne propose pas l’installation automatique, ajoutez Trivida à votre écran
            d’accueil en quelques étapes.
          </p>
          <div className="ab-help-platform">
            <strong><Smartphone size={15} aria-hidden="true" /> Android — Chrome</strong>
            <ol>
              <li>Ouvrez Trivida dans Chrome.</li>
              <li>Touchez le menu (trois points) puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</li>
              <li>Confirmez : l’icône Trivida apparaît sur votre écran d’accueil.</li>
            </ol>
          </div>
          <div className="ab-help-platform">
            <strong><Share size={15} aria-hidden="true" /> iPhone — Safari</strong>
            <ol>
              <li>Ouvrez Trivida dans Safari.</li>
              <li>Touchez le bouton Partager (carré avec une flèche).</li>
              <li>Choisissez « Sur l’écran d’accueil » puis « Ajouter ».</li>
            </ol>
          </div>
          <p className="ab-help-note">
            Sur ordinateur : menu du navigateur (Chrome ou Edge) puis « Installer Trivida ».
          </p>
          <button type="button" className="btn btn-block" onClick={() => setHelpOpen(false)}>
            J’ai compris
          </button>
        </div>
      </Modal>
    </div>
  );
}
