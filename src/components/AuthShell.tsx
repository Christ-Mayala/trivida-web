import React from 'react';
import Link from 'next/link';
import { ArrowLeft, type LucideIcon } from 'lucide-react';

export interface AuthFeature {
  icon: LucideIcon;
  label: string;
}

interface AuthShellProps {
  tagline: string;
  features: AuthFeature[];
  title: string;
  subtitle: React.ReactNode;
  wide?: boolean;
  children: React.ReactNode;
}

/**
 * Coque commune aux écrans d'authentification (connexion, inscription,
 * mot de passe oublié) : panneau de marque à gauche, formulaire à droite.
 */
export function AuthShell({ tagline, features, title, subtitle, wide = false, children }: AuthShellProps) {
  return (
    <div className="auth-page auth-page-modern">
      <div className="auth-split">
        <aside className="auth-brand-panel">
          <div className="auth-brand-content">
            <div className="auth-brand-head">
              <span className="auth-brand-logo-wrap">
                <img src="/trivida-logo.png" alt="" className="auth-brand-logo" />
              </span>
              <span className="auth-brand-name">Trivida</span>
            </div>
            <span className="auth-brand-eyebrow">Votre espace financier</span>
            <p className="auth-brand-tagline">{tagline}</p>
            <ul className="auth-brand-features">
              {features.map(({ icon: Icon, label }) => (
                <li key={label} className="auth-brand-feature">
                  <span className="auth-brand-feature-icon" aria-hidden="true">
                    <Icon size={16} />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <main className="auth-form-panel">
          <Link href="/" className="auth-back-link">
            <ArrowLeft size={15} /> Retour à l&apos;accueil
          </Link>
          <div className={`auth-form-container ${wide ? 'auth-form-container-wide' : ''}`}>
            <header className="auth-form-header">
              <h1 className="auth-form-title">{title}</h1>
              <p className="auth-form-subtitle">{subtitle}</p>
            </header>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
