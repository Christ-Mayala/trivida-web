'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthProvider';
import { storage } from '@/lib/storage';
import {
  ArrowRight, BarChart3, Brain, Briefcase, CalendarClock, Check, Cloud,
  FileText, HandCoins, Menu, PieChart, Repeat, Scale, Shield, Smartphone,
  Sparkles, Target, TrendingUp, WifiOff, Wallet, X,
} from 'lucide-react';

const PROBLEMS = [
  { icon: BarChart3, title: 'Suivre ses dépenses', desc: 'Difficulté à suivre les dépenses du quotidien et à garder une vue claire de ses finances.' },
  { icon: PieChart, title: 'Visibilité financière', desc: 'Absence de visibilité sur ses revenus, ses dépenses et son épargne.' },
  { icon: Target, title: 'Objectifs d’épargne', desc: 'Objectifs difficiles à atteindre sans repères ni accompagnement.' },
  { icon: HandCoins, title: 'Dettes entre proches', desc: 'Prêts et remboursements entre proches difficiles à suivre sereinement.' },
  { icon: Briefcase, title: 'Activités commerciales', desc: 'Petites activités mal organisées, sans suivi financier fiable.' },
  { icon: TrendingUp, title: 'Décisions financières', desc: 'Décider sans données claires, au risque d’avancer à l’aveugle.' },
];

const SOLUTION_ITEMS = [
  'Suivi de vos revenus et dépenses',
  'Tableau de bord financier en temps réel',
  'Budgets et objectifs d’épargne',
  'Dettes et prêts entre proches',
  'Activités commerciales, factures et clients',
  'Synchronisation cloud et mode hors ligne',
  'Assistant financier IA intégré',
  'Trivida Intel — intelligence financière avancée',
];

const FEATURE_GROUPS = [
  {
    icon: Wallet,
    title: 'Piloter au quotidien',
    lead: 'Vos flux du quotidien, lisibles en un coup d’œil.',
    items: [
      { icon: Wallet, title: 'Revenus & dépenses', desc: 'Enregistrez et suivez toutes vos transactions en XAF.' },
      { icon: BarChart3, title: 'Dashboard financier', desc: 'Vue d’ensemble de vos finances en temps réel.' },
      { icon: Scale, title: 'Budgets', desc: 'Définissez et suivez vos budgets mensuels.' },
      { icon: Repeat, title: 'Flux récurrents', desc: 'Suivez vos revenus et dépenses récurrents.' },
    ],
  },
  {
    icon: Target,
    title: 'Construire ses projets',
    lead: 'Transformez vos intentions en étapes concrètes.',
    items: [
      { icon: Target, title: 'Objectifs d’épargne', desc: 'Planifiez et atteignez vos objectifs financiers.' },
      { icon: HandCoins, title: 'Dettes & prêts', desc: 'Suivez les dettes et prêts entre proches.' },
      { icon: Cloud, title: 'Synchronisation cloud', desc: 'Retrouvez vos données sur tous vos appareils.' },
      { icon: WifiOff, title: 'Hors ligne', desc: 'Fonctionne même sans connexion internet.' },
    ],
  },
  {
    icon: Briefcase,
    title: 'Entreprendre & décider',
    lead: 'Des outils Business et une intelligence qui vous accompagne.',
    items: [
      { icon: Briefcase, title: 'Activités commerciales', desc: 'Gérez vos petites activités et leurs revenus.' },
      { icon: FileText, title: 'Factures & clients', desc: 'Créez des factures et gérez vos clients.' },
      { icon: Sparkles, title: 'Assistant IA', desc: 'Posez vos questions financières à l’assistant.' },
      { icon: Brain, title: 'Trivida Intel', desc: 'Intelligence financière avancée et personnalisée.' },
    ],
  },
];

const BRAINS = [
  { icon: BarChart3, title: 'Money Brain', desc: 'Comprendre ses finances et ses habitudes de dépenses.' },
  { icon: CalendarClock, title: 'Life Brain', desc: 'Organiser sa journée et ses objectifs personnels.' },
  { icon: Scale, title: 'Decision Brain', desc: 'Simuler ses décisions financières avant de les prendre.' },
  { icon: TrendingUp, title: 'Growth Brain', desc: 'Suivre sa progression et sa croissance financière.' },
  { icon: Brain, title: 'Companion Brain', desc: 'Bénéficier d’une mémoire intelligente et personnalisée.' },
];

const STEPS = [
  { title: 'Créez votre compte', desc: 'Inscrivez-vous gratuitement en quelques secondes.' },
  { title: 'Organisez vos finances', desc: 'Enregistrez vos revenus, dépenses et objectifs.' },
  { title: 'Comprenez vos habitudes', desc: 'Analysez vos dépenses et identifiez vos tendances.' },
  { title: 'Définissez vos objectifs', desc: 'Planifiez votre épargne et vos projets futurs.' },
  { title: 'Décidez avec Trivida', desc: 'Appuyez-vous sur l’intelligence Trivida pour arbitrer.' },
  { title: 'Construisez votre avenir', desc: 'Atteignez vos objectifs financiers pas à pas.' },
];

const FAQS = [
  { q: 'Qu’est-ce que Trivida ?', a: 'Trivida est un compagnon financier intelligent qui vous aide à mieux gérer votre argent, comprendre vos habitudes et construire votre avenir.' },
  { q: 'Trivida est-il gratuit ?', a: 'Oui, le plan Free est gratuit et vous permet de gérer vos transactions, budgets et objectifs d’épargne.' },
  { q: 'Mes données sont-elles sécurisées ?', a: 'Vos données sont protégées et synchronisées de manière sécurisée sur votre compte Trivida.' },
  { q: 'Trivida fonctionne-t-il sans Internet ?', a: 'Oui, Trivida fonctionne hors ligne. Vos données sont synchronisées dès que la connexion revient.' },
  { q: 'Puis-je gérer mon activité commerciale ?', a: 'Oui, avec le plan Business, vous pouvez gérer vos factures, clients, stock et équipe.' },
  { q: 'Qu’est-ce que Trivida Intel ?', a: 'Trivida Intel est l’intelligence financière avancée de Trivida, composée de cinq cerveaux spécialisés.' },
  { q: 'Comment passer à Premium ?', a: 'Créez un compte, puis accédez à la page Abonnement pour choisir votre plan.' },
];

export default function Home() {
  const router = useRouter();
  const { loading, isAuthenticated, user } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (isAuthenticated || user) router.replace('/dashboard');
  }, [loading, isAuthenticated, user, router]);

  if (loading) return null;
  if (isAuthenticated || user) return null;
  if (storage.get('guest_mode') === 'true') {
    router.replace('/dashboard');
    return null;
  }
  return <LandingPage />;
}

function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="landing lp">
      <nav className="lp-nav" aria-label="Navigation principale">
        <div className="lp-container lp-nav-inner">
          <Link href="/" className="lp-brand" aria-label="Trivida, retour à l’accueil">
            <img src="/trivida-logo.png" alt="" width={38} height={38} className="lp-logo" />
            <span>Trivida</span>
          </Link>
          <div className="lp-nav-links">
            <a href="#fonctionnalites">Fonctionnalités</a>
            <a href="#intel">Trivida Intel</a>
            <a href="#tarifs">Tarifs</a>
            <a href="#faq">FAQ</a>
          </div>
          <div className="lp-nav-actions">
            <Link href="/login" className="lp-btn lp-btn-ghost">Connexion</Link>
            <Link href="/register" className="lp-btn lp-btn-primary">Commencer gratuitement</Link>
          </div>
          <button
            type="button"
            className="lp-burger"
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={menuOpen}
            aria-controls="lp-mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
          </button>
        </div>
        <div id="lp-mobile-menu" className={`lp-mobile ${menuOpen ? 'is-open' : ''}`}>
          <a href="#fonctionnalites" onClick={closeMenu}>Fonctionnalités</a>
          <a href="#intel" onClick={closeMenu}>Trivida Intel</a>
          <a href="#tarifs" onClick={closeMenu}>Tarifs</a>
          <a href="#faq" onClick={closeMenu}>FAQ</a>
          <Link href="/login" onClick={closeMenu}>Connexion</Link>
          <Link href="/register" className="lp-btn lp-btn-primary" onClick={closeMenu}>
            Créer mon compte <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <header className="lp-hero">
        <div className="lp-hero-glow" aria-hidden="true" />
        <div className="lp-container lp-hero-grid">
          <div className="lp-hero-copy">
            <span className="lp-eyebrow">
              <Sparkles size={14} aria-hidden="true" /> Le compagnon financier intelligent
            </span>
            <h1>
              Vos finances méritent une <span className="lp-hl">vision plus claire.</span>
            </h1>
            <p className="lp-hero-text">
              Revenus, dépenses, épargne et activité professionnelle : rassemblez l’essentiel au même
              endroit et avancez avec des décisions mieux éclairées. Trivida vous accompagne au quotidien.
            </p>
            <div className="lp-hero-ctas">
              <Link href="/register" className="lp-btn lp-btn-accent lp-btn-lg">
                Commencer gratuitement <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <a href="#fonctionnalites" className="lp-btn lp-btn-ghost-light lp-btn-lg">
                Explorer les fonctionnalités
              </a>
            </div>
            <ul className="lp-hero-trust">
              <li><Shield size={15} aria-hidden="true" /> Données sécurisées</li>
              <li><WifiOff size={15} aria-hidden="true" /> Fonctionne hors ligne</li>
              <li><Smartphone size={15} aria-hidden="true" /> Mobile &amp; Desktop</li>
            </ul>
          </div>

          <div className="lp-hero-stage" role="img" aria-label="Aperçu de l’interface Trivida : vue d’ensemble des finances">
            <div className="lp-preview-window">
              <div className="lp-preview-topbar">
                <div className="lp-preview-brand">
                  <img src="/trivida-icon.png" alt="" width={26} height={26} />
                  <span>Trivida</span>
                </div>
                <span className="lp-preview-status"><i aria-hidden="true" /> Espace personnel</span>
                <span className="lp-preview-avatar">TV</span>
              </div>
              <div className="lp-preview-body">
                <div className="lp-preview-heading">
                  <div>
                    <span className="lp-preview-eyebrow">VOTRE ESPACE</span>
                    <h3>Vue d’ensemble</h3>
                    <p>Gardez le cap sur vos finances.</p>
                  </div>
                  <span className="lp-preview-period">Ce mois</span>
                </div>
                <div className="lp-preview-metrics">
                  <div className="lp-preview-metric lp-preview-metric-main">
                    <span>Solde disponible</span>
                    <strong>•••••• <small>XAF</small></strong>
                    <span className="lp-preview-private"><i aria-hidden="true" /> Données privées</span>
                  </div>
                  <div className="lp-preview-metric">
                    <span>Revenus</span>
                    <strong className="lp-preview-positive">Suivis</strong>
                    <span className="lp-preview-caption">Vos entrées d’argent</span>
                  </div>
                  <div className="lp-preview-metric">
                    <span>Dépenses</span>
                    <strong>Suivies</strong>
                    <span className="lp-preview-caption">Vos sorties d’argent</span>
                  </div>
                </div>
                <div className="lp-preview-lower">
                  <div className="lp-preview-chart">
                    <div className="lp-preview-chart-head">
                      <div><strong>Activité financière</strong><span>Visualisez vos mouvements</span></div>
                      <span className="lp-preview-chart-tag">Aperçu</span>
                    </div>
                    <div className="lp-preview-bars" aria-hidden="true">
                      <i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i />
                    </div>
                    <div className="lp-preview-chart-axis"><span>Début</span><span>Évolution</span><span>Fin</span></div>
                  </div>
                  <div className="lp-preview-intel">
                    <span className="lp-preview-intel-icon"><Sparkles size={17} aria-hidden="true" /></span>
                    <strong>Trivida Intel</strong>
                    <p>Un regard plus intelligent sur vos choix.</p>
                    <span className="lp-preview-intel-link">Découvrir l’intelligence</span>
                  </div>
                </div>
              </div>
              <div className="lp-preview-foot"><i aria-hidden="true" /> Interface de démonstration · Montants masqués</div>
            </div>
            <div className="lp-float lp-float-a">
              <span className="lp-float-icon" aria-hidden="true"><Check size={15} /></span>
              <span><strong>Tout au même endroit</strong><small>Finances &amp; projets</small></span>
            </div>
            <div className="lp-float lp-float-b">
              <span className="lp-float-spark" aria-hidden="true"><Sparkles size={14} /></span>
              <span><strong>Trivida Intel</strong><small>Une aide à la décision</small></span>
            </div>
            <div className="lp-float lp-float-c">
              <span className="lp-float-shield" aria-hidden="true"><Shield size={14} /></span>
              <span><strong>Hors ligne prêt</strong><small>Synchronisé au retour</small></span>
            </div>
          </div>
        </div>
      </header>

      <section className="lp-band" aria-label="Domaines couverts">
        <div className="lp-container">
          <div className="lp-band-inner">
            <div className="lp-band-item">
              <span className="lp-band-icon" aria-hidden="true"><Wallet size={19} /></span>
              <span><strong>Quotidien</strong><small>Revenus &amp; dépenses</small></span>
            </div>
            <div className="lp-band-item">
              <span className="lp-band-icon" aria-hidden="true"><Target size={19} /></span>
              <span><strong>Projets</strong><small>Budgets &amp; objectifs</small></span>
            </div>
            <div className="lp-band-item">
              <span className="lp-band-icon" aria-hidden="true"><HandCoins size={19} /></span>
              <span><strong>Relations</strong><small>Dettes &amp; prêts</small></span>
            </div>
            <div className="lp-band-item">
              <span className="lp-band-icon" aria-hidden="true"><Briefcase size={19} /></span>
              <span><strong>Business</strong><small>Factures, clients, stock</small></span>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-section lp-problem">
        <div className="lp-container">
          <div className="lp-head">
            <span className="lp-kicker">Le constat</span>
            <h2>Gérer son argent au quotidien n’a rien d’évident.</h2>
            <p className="lp-head-text">
              Entre les dépenses qui filent, les objectifs qui glissent et les décisions à prendre,
              il manque souvent une vue d’ensemble fiable.
            </p>
          </div>
          <div className="lp-grid-3">
            {PROBLEMS.map((p, i) => (
              <article key={p.title} className="lp-problem-card">
                <span className="lp-problem-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <div className="lp-icon-box" aria-hidden="true"><p.icon size={22} /></div>
                <h3>{p.title}</h3>
                <p>{p.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-section lp-solution">
        <div className="lp-container lp-solution-layout">
          <div className="lp-solution-copy">
            <span className="lp-kicker">La réponse</span>
            <h2>Une seule plateforme pour tout votre argent.</h2>
            <p>
              Trivida réunit vos finances du quotidien, vos projets et votre activité professionnelle
              dans un espace clair, pensé pour vous aider à décider sereinement.
            </p>
            <Link href="/register" className="lp-btn lp-btn-primary">
              Créer mon espace gratuit <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="lp-solution-card">
            <div className="lp-solution-card-head">
              <span className="lp-solution-card-icon" aria-hidden="true"><Check size={19} /></span>
              <div>
                <strong>Tout est déjà là</strong>
                <span>Huit briques essentielles, une seule application.</span>
              </div>
            </div>
            <ul className="lp-solution-list">
              {SOLUTION_ITEMS.map((item) => (
                <li key={item}>
                  <Check size={16} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="fonctionnalites" className="lp-section lp-features">
        <div className="lp-container">
          <div className="lp-head lp-head-center">
            <span className="lp-kicker">Fonctionnalités</span>
            <h2>Pensé pour votre argent, au quotidien.</h2>
            <p className="lp-head-text">
              Trois piliers pour piloter, construire et entreprendre — sans jongler entre dix outils.
            </p>
          </div>
          <div className="lp-pillars">
            {FEATURE_GROUPS.map((group, gi) => (
              <article key={group.title} className={`lp-pillar ${gi === 1 ? 'lp-pillar-featured' : ''}`}>
                <div className="lp-pillar-head">
                  <div className="lp-icon-box" aria-hidden="true"><group.icon size={22} /></div>
                  <div>
                    <span className="lp-pillar-index">0{gi + 1}</span>
                    <h3>{group.title}</h3>
                  </div>
                </div>
                <p className="lp-pillar-lead">{group.lead}</p>
                <ul className="lp-pillar-list">
                  {group.items.map((item) => (
                    <li key={item.title}>
                      <span className="lp-pillar-item-icon" aria-hidden="true"><item.icon size={17} /></span>
                      <div>
                        <strong>{item.title}</strong>
                        <span>{item.desc}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="intel" className="lp-section lp-intel">
        <div className="lp-container">
          <div className="lp-head lp-head-center lp-head-dark">
            <span className="lp-kicker lp-kicker-light">Trivida Intel</span>
            <h2>Cinq cerveaux, un seul objectif : éclairer vos choix.</h2>
            <p className="lp-head-text">
              L’intelligence financière avancée de Trivida analyse votre situation et vous accompagne
              dans vos décisions, avec une mémoire pensée pour vous.
            </p>
          </div>
          <div className="lp-brains">
            {BRAINS.map((b, i) => (
              <article key={b.title} className="lp-brain">
                <span className="lp-brain-num" aria-hidden="true">0{i + 1}</span>
                <div className="lp-brain-icon" aria-hidden="true"><b.icon size={22} /></div>
                <h3>{b.title}</h3>
                <p>{b.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="lp-section lp-how">
        <div className="lp-container">
          <div className="lp-head lp-head-center">
            <span className="lp-kicker">Comment ça marche</span>
            <h2>De la première transaction au cap atteint.</h2>
          </div>
          <ol className="lp-steps">
            {STEPS.map((step, i) => (
              <li key={step.title} className="lp-step">
                <span className="lp-step-num" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="tarifs" className="lp-section lp-pricing">
        <div className="lp-container">
          <div className="lp-head lp-head-center">
            <span className="lp-kicker">Tarifs</span>
            <h2>Un plan pour chaque étape.</h2>
            <p className="lp-head-text">
              Commencez gratuitement. Passez à un plan supérieur quand vos besoins grandissent.
            </p>
          </div>
          <div className="lp-plans">
            <article className="lp-plan">
              <h3>Free</h3>
              <div className="lp-plan-price">Gratuit</div>
              <p className="lp-plan-desc">Pour commencer à gérer ses finances.</p>
              <ul className="lp-plan-features">
                <li><Check size={16} aria-hidden="true" /> Transactions illimitées</li>
                <li><Check size={16} aria-hidden="true" /> Dashboard financier</li>
                <li><Check size={16} aria-hidden="true" /> Objectifs d’épargne</li>
                <li><Check size={16} aria-hidden="true" /> Dettes &amp; prêts</li>
                <li><Check size={16} aria-hidden="true" /> Fonctionnement hors ligne</li>
              </ul>
              <Link href="/register" className="lp-btn lp-btn-outline">Commencer gratuitement</Link>
            </article>

            <article className="lp-plan lp-plan-featured">
              <span className="lp-plan-badge">Populaire</span>
              <h3>Premium</h3>
              <div className="lp-plan-price">2 000 <span>XAF/mois</span></div>
              <p className="lp-plan-desc">Pour aller plus loin avec l’intelligence.</p>
              <ul className="lp-plan-features">
                <li><Check size={16} aria-hidden="true" /> Tout du plan Free</li>
                <li><Check size={16} aria-hidden="true" /> Trivida Intel complet</li>
                <li><Check size={16} aria-hidden="true" /> Assistant IA avancé</li>
                <li><Check size={16} aria-hidden="true" /> Rapports détaillés</li>
                <li><Check size={16} aria-hidden="true" /> Synchronisation cloud</li>
              </ul>
              <Link href="/register" className="lp-btn lp-btn-accent">
                Choisir Premium <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>

            <article className="lp-plan">
              <h3>Business</h3>
              <div className="lp-plan-price">8 000 <span>XAF/mois</span></div>
              <p className="lp-plan-desc">Pour les entrepreneurs et petites activités.</p>
              <ul className="lp-plan-features">
                <li><Check size={16} aria-hidden="true" /> Tout du plan Premium</li>
                <li><Check size={16} aria-hidden="true" /> Factures &amp; clients</li>
                <li><Check size={16} aria-hidden="true" /> Suivi de votre activité</li>
                <li><Check size={16} aria-hidden="true" /> Équipe &amp; collaboration</li>
                <li><Check size={16} aria-hidden="true" /> Rapports business</li>
              </ul>
              <Link href="/register" className="lp-btn lp-btn-outline">Choisir Business</Link>
            </article>
          </div>
        </div>
      </section>

      <section id="faq" className="lp-section lp-faq">
        <div className="lp-container lp-faq-layout">
          <div className="lp-faq-copy">
            <span className="lp-kicker">FAQ</span>
            <h2>Vous avez des questions ?</h2>
            <p>
              Les réponses aux questions les plus courantes sur Trivida, vos données et la
              synchronisation sur vos appareils.
            </p>
          </div>
          <div className="lp-faq-list">
            {FAQS.map((f) => (
              <details key={f.q} className="lp-faq-item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-cta">
        <div className="lp-container">
          <div className="lp-cta-panel">
            <span className="lp-kicker lp-kicker-light">Prêt à commencer ?</span>
            <h2>Faites le premier pas vers une meilleure maîtrise de votre argent.</h2>
            <p>
              Créez votre espace gratuit et retrouvez vos finances, vos projets et vos décisions
              au même endroit.
            </p>
            <Link href="/register" className="lp-btn lp-btn-accent lp-btn-lg">
              Commencer gratuitement <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-grid">
            <div className="lp-footer-brand">
              <Link href="/" className="lp-brand lp-brand-light" aria-label="Trivida, retour à l’accueil">
                <img src="/trivida-logo.png" alt="" width={38} height={38} className="lp-logo" />
                <span>Trivida</span>
              </Link>
              <p>Le compagnon intelligent pour gérer votre argent et construire votre avenir.</p>
            </div>
            <div>
              <strong>Produit</strong>
              <a href="#fonctionnalites">Fonctionnalités</a>
              <a href="#intel">Trivida Intel</a>
              <a href="#tarifs">Tarifs</a>
              <a href="#faq">FAQ</a>
            </div>
            <div>
              <strong>Compte</strong>
              <Link href="/login">Connexion</Link>
              <Link href="/register">Inscription</Link>
            </div>
            <div>
              <strong>Légal</strong>
              <Link href="/privacy">Confidentialité</Link>
              <span>Conditions d’utilisation</span>
              <span>Contact</span>
            </div>
          </div>
          <div className="lp-footer-bottom">
            <span>© {new Date().getFullYear()} CyberFusion Group. Tous droits réservés.</span>
            <span>Gestion financière en XAF · Mobile &amp; Desktop</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
