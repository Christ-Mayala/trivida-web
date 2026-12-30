import React from 'react';
import Link from 'next/link';
import { ArrowLeft, type LucideIcon } from 'lucide-react';

function animatePress(event: React.PointerEvent<HTMLElement>) {
  if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
  const control = event.target.closest<HTMLElement>('button:enabled, a[href], label:has(input[type="checkbox"])');
  if (!control || !control.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const large = control.classList.contains('btn');
  control.animate([
    { scale: '1', filter: 'brightness(1)' },
    { scale: large ? '0.965' : '0.92', filter: 'brightness(0.9)', offset: 0.3 },
    { scale: '1.008', filter: 'brightness(1.04)', offset: 0.75 },
    { scale: '1', filter: 'brightness(1)' },
  ], { duration: 310, easing: 'ease-out' });
}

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
            <svg className="auth-curve" viewBox="0 0 400 96" aria-hidden="true">
              <defs>
                <linearGradient id="auth-fill" x2="0" y2="1">
                  <stop stopColor="#62fac8" stopOpacity=".45" />
                  <stop offset="1" stopColor="#62fac8" stopOpacity="0" />
                </linearGradient>
                <path id="auth-trend" d="M0 80 C50 80 48 39 98 58 S167 24 210 38 S267 68 304 33 S353 34 386 12" />
              </defs>
              <path d="M0 15H400M0 44H400M0 73H400" stroke="#ffffff33" strokeDasharray="3 6" />
              <path d="M0 80 C50 80 48 39 98 58 S167 24 210 38 S267 68 304 33 S353 34 386 12V96H0Z" fill="url(#auth-fill)" />
              <use href="#auth-trend" stroke="#8bffdb" strokeWidth="3" fill="none" />
              <circle cx="386" cy="12" r="11" fill="#86ffda44" />
              <circle cx="386" cy="12" r="5" fill="#dffff4" />
            </svg>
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

        <main className="auth-form-panel" onPointerDown={animatePress}>
          <Link href="/" className="auth-compact-brand"><img src="/trivida-logo.png" alt="" width="32" height="32" />Trivida</Link>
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
