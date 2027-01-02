'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BriefcaseBusiness,
  CircleHelp,
  Download,
  Mail,
  Menu,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import s from './landing.module.css';
const links = [
  ['Fonctionnalités', '#fonctionnalites', SlidersHorizontal],
  ['Trivida Intel', '#intel', Sparkles],
  ['Business', '#business', BriefcaseBusiness],
  ['Tarifs', '/pricing', Wallet],
  ['FAQ', '#faq', CircleHelp],
  ['Contact', '/contact', Mail],
] as const;
export function Brand() {
  const away = usePathname() !== '/';
  return (
    <a href={away ? '/' : '#top'} className={s.brand}>
      <img src="/trivida-logo.png" alt="" width="40" height="40" />
      Trivida
    </a>
  );
}
export function useVisibleMotion<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      el.toggleAttribute('data-away', !entry.isIntersecting);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}

export function Footer() {
  const home = usePathname() === '/' ? '' : '/';
  const footer = useVisibleMotion<HTMLElement>();
  return (
    <footer ref={footer} className={s.footer} id="footer">
      <div className={s.current} aria-hidden="true">
        <svg viewBox="0 0 1440 300" preserveAspectRatio="none">
          {[0, 1].map((layer) => (
            <g key={layer}>
              {Array.from({ length: 22 }, (_, i) => (
                <path
                  key={i}
                  d={`M-10 ${70 + i * 7} C320 ${360 - i * 5} 460 ${
                    50 + i * 8
                  } 745 175 S1120 ${260 - i * 10} 1450 ${36 + i * 9}`}
                />
              ))}
            </g>
          ))}
        </svg>
      </div>
      <div className={s.directory}>
        <div className={s.identity}>
          <Brand />
          <p>
            Vos finances personnelles et votre activité professionnelle, réunies
            dans un seul tableau de bord.
          </p>
          <Link href="/installation">
            <Download size={17} /> Installer Trivida
          </Link>
        </div>
        <div>
          <h3>Découvrir</h3>
          <Link href="/guides/budget-mensuel">Budget mensuel en F CFA</Link>
          <Link href="/guides/suivi-factures">Suivi des factures</Link>
          <a href={home + '#apercu'}>Tableau de bord</a>
          <a href={home + '#fonctionnalites'}>Simulations</a>
          <a href={home + '#intel'}>Trivida Intel</a>
          <a href={home + '#business'}>Trivida Business</a>
          <Link href="/pricing">
            Offres et tarifs
          </Link>
        </div>
        <div>
          <h3>Mon compte</h3>
          <Link href="/register">Créer un compte</Link>
          <Link href="/login">Se connecter</Link>
          <Link href="/forgot-password">Mot de passe oublié</Link>
        </div>
        <div>
          <h3>Aide et données</h3>
          <a href={home + '#questions'}>Questions fréquentes</a>
          <a href={home + '#installation'}>Web et mobile</a>
          <a href={home + '#faq'}>Partage avec l’IA</a>
          <Link href="/privacy">Confidentialité</Link>
          <Link href="/contact">Nous contacter</Link>
        </div>
      </div>
      <div className={s.credits}>
        <span>
          © {new Date().getFullYear()} {home ? 'CyberFusion Group' : 'Trivida'}
        </span>
        <a href="#top">
          Retour en haut <ArrowUp size={17} />
        </a>
      </div>
    </footer>
  );
}

function homeTarget(url: string) {
  return url === '/pricing' ? '#tarifs' : url === '/contact' ? '#contact' : url;
}

export function Navigation() {
  const path = usePathname();
  const away = path !== '/';
  const [open, toggle] = useState(false);
  const [active, highlight] = useState('');
  const nav = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (away) return;
    const sections = links.flatMap(([, url]) =>
      homeTarget(url).startsWith('#') ? [document.getElementById(homeTarget(url).slice(1))] : []
    );
    const update = () =>
      highlight(
        '#' +
          (sections.find((el) => {
            const box = el?.getBoundingClientRect();
            return box && box.top <= 130 && box.bottom > 130;
          })?.id ?? '')
      );
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [away]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!nav.current?.contains(e.target as Node)) toggle(false);
    };
    const wide = matchMedia('(min-width: 1141px)');
    const close = () => toggle(false);
    document.addEventListener('pointerdown', outside);
    wide.addEventListener('change', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      wide.removeEventListener('change', close);
    };
  }, [open]);
  return (
    <nav
      ref={nav}
      aria-label="Navigation principale"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          toggle(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          toggle(false);
          trigger.current?.focus();
        }
      }}
      onClick={(e) => {
        if ((e.target as Element).closest('a')) toggle(false);
      }}
    >
      <Brand />
      <button
        ref={trigger}
        aria-label={open ? 'Fermer le menu' : 'Menu'}
        aria-controls="navigation-links"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <div className={s.links} id="navigation-links" data-open={open}>
        {links.map(([label, url, Icon]) => (
          <a
            key={url}
            href={away ? (url.startsWith('#') ? '/' + url : url) : homeTarget(url)}
            aria-current={
              away
                ? url === path
                  ? 'page'
                  : undefined
                : active === homeTarget(url)
                ? 'location'
                : undefined
            }
          >
            <Icon size={17} />
            {label}
            <ArrowRight size={16} />
          </a>
        ))}
        <Link className={s.primary} href="/register">
          Créer un compte <ArrowUpRight size={18} />
        </Link>
      </div>
      <Link className={s.login} href="/login">
        Connexion
      </Link>
      <Link className={s.primary} href="/register">
        Créer un compte <ArrowUpRight size={18} />
      </Link>
    </nav>
  );
}
