import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Politique de confidentialité — Trivida',
  description:
    'Comment Trivida collecte, utilise, stocke et protège vos données personnelles et financières.',
};

const TOC = [
  { id: 'donnees', label: 'Données collectées' },
  { id: 'utilisation', label: 'Utilisation' },
  { id: 'consentement', label: 'Consentement et base légale' },
  { id: 'stockage', label: 'Stockage et synchronisation' },
  { id: 'partage', label: 'Partage et prestataires' },
  { id: 'assistant', label: 'Assistant IA' },
  { id: 'securite', label: 'Sécurité' },
  { id: 'conservation', label: 'Conservation et suppression' },
  { id: 'droits', label: 'Vos droits' },
  { id: 'mineurs', label: 'Mineurs' },
  { id: 'cookies', label: 'Cookies et stockage local' },
  { id: 'modifications', label: 'Modifications et contact' },
];

export default function PrivacyPage() {
  return (
    <div className="lp pv-page">
      <nav className="lp-nav pv-nav" aria-label="Navigation principale">
        <div className="lp-container pv-nav-inner">
          <Link href="/" className="lp-brand" aria-label="Trivida, retour à l’accueil">
            <img src="/trivida-logo.png" alt="" width={38} height={38} className="lp-logo" />
            <span>Trivida</span>
          </Link>
          <div className="pv-nav-actions">
            <Link href="/login" className="lp-btn lp-btn-ghost">Connexion</Link>
            <Link href="/register" className="lp-btn lp-btn-primary">Créer un compte</Link>
          </div>
        </div>
      </nav>

      <main className="pv-main">
        <div className="lp-container">
          <Link href="/" className="pv-back">
            <ArrowLeft size={15} aria-hidden="true" /> Retour à l’accueil
          </Link>

          <header className="pv-hero">
            <span className="pv-kicker">
              <ShieldCheck size={15} aria-hidden="true" /> Légal
            </span>
            <h1>Politique de confidentialité</h1>
            <p className="pv-lead">
              Comment Trivida collecte, utilise et protège vos données personnelles et financières,
              et comment vous gardez le contrôle sur celles-ci.
            </p>
            <div className="pv-meta">
              <span>Dernière mise à jour : 27 décembre 2026</span>
              <span>Version 1.0</span>
              <span>Éditeur : CyberFusion Group</span>
            </div>
          </header>

          <div className="pv-layout">
            <aside className="pv-toc" aria-label="Sommaire de la politique de confidentialité">
              <strong>Sommaire</strong>
              <nav className="pv-toc-links">
                {TOC.map((item, index) => (
                  <a key={item.id} href={`#${item.id}`}>
                    {String(index + 1).padStart(2, '0')}. {item.label}
                  </a>
                ))}
              </nav>
            </aside>

            <div className="pv-content">
              <div className="pv-highlight">
                <span className="pv-highlight-icon" aria-hidden="true">
                  <ShieldCheck size={20} />
                </span>
                <div>
                  <strong>Vos données vous appartiennent.</strong>
                  <p>
                    Trivida n’utilise vos données financières ni pour de la publicité, ni pour les revendre.
                    Le service fonctionne hors ligne et l’assistant IA ne consulte le résumé de vos finances
                    que si vous l’autorisez.
                  </p>
                </div>
              </div>

              <section id="donnees" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">01</span>
                  <h2>Données que nous collectons</h2>
                </div>
                <p>Selon l’usage que vous faites de Trivida, nous traitons les catégories suivantes :</p>
                <ul className="pv-list">
                  <li>
                    <strong>Données de compte</strong> : nom, adresse e-mail et mot de passe (géré de façon
                    sécurisée par le service d’authentification). En mode invité, aucune donnée de compte
                    n’est créée.
                  </li>
                  <li>
                    <strong>Données financières saisies</strong> : transactions (revenus et dépenses),
                    catégories, budgets, objectifs d’épargne, dettes, factures, clients, stocks, notes et
                    rappels.
                  </li>
                  <li>
                    <strong>Préférences</strong> : pays, devise, budget mensuel, thème, options
                    d’affichage et autorisations Intel.
                  </li>
                  <li>
                    <strong>Échanges avec l’assistant IA</strong> : messages envoyés et, uniquement si vous
                    l’autorisez, résumé de vos finances transmis par tranches. Si vous renseignez une clé
                    API FreeLLM personnelle, elle est conservée chiffrée côté serveur.
                  </li>
                  <li>
                    <strong>Données techniques</strong> : jeton d’authentification, identifiant d’appareil
                    pour la synchronisation, état de la file d’attente hors ligne et statistiques générales
                    d’utilisation si vous les avez activées.
                  </li>
                </ul>
              </section>

              <section id="utilisation" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">02</span>
                  <h2>Comment nous utilisons vos données</h2>
                </div>
                <ul className="pv-list">
                  <li>Fournir le service : enregistrement et synchronisation de vos opérations, calculs de
                    solde, de budget, de rapports et de prévisions.</li>
                  <li>Faire fonctionner votre compte sur plusieurs appareils et restaurer vos données après
                    connexion.</li>
                  <li>Répondre à vos demandes à l’assistant IA lorsque vous l’utilisez.</li>
                  <li>Gérer votre abonnement et les paiements associés via notre prestataire de paiement.</li>
                  <li>Assurer la sécurité, prévenir les abus et améliorer la fiabilité de l’application à
                    partir de statistiques générales, si vous les avez activées.</li>
                </ul>
                <p>
                  Trivida n’utilise pas vos données financières à des fins publicitaires et ne les revend
                  pas.
                </p>
              </section>

              <section id="consentement" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">03</span>
                  <h2>Consentement et base légale</h2>
                </div>
                <p>
                  Le traitement repose sur l’exécution du service que vous demandez (compte, synchronisation,
                  calculs), sur votre consentement pour les usages optionnels, et sur notre intérêt légitime
                  à sécuriser le service.
                </p>
                <p>
                  Les usages optionnels se règlent à tout moment dans <strong>Profil &amp; réglages</strong> :
                  partage du contexte financier avec l’assistant, actions simples ou sensibles d’Intel,
                  statistiques d’utilisation et notifications. Vous pouvez retirer votre consentement à
                  tout moment, sans que cela affecte les traitements déjà réalisés.
                </p>
              </section>

              <section id="stockage" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">04</span>
                  <h2>Stockage local et synchronisation</h2>
                </div>
                <p>
                  Trivida enregistre vos données dans le stockage local de votre navigateur ou de votre
                  appareil afin de fonctionner même sans connexion internet. Le service worker met en cache
                  l’interface pour permettre l’ouverture hors ligne.
                </p>
                <ul className="pv-list">
                  <li>En <strong>mode invité</strong>, les données restent sur cet appareil et ne sont pas
                    envoyées vers un compte Trivida.</li>
                  <li>Avec un <strong>compte connecté</strong>, vos données sont synchronisées avec nos
                    serveurs via une connexion chiffrée (HTTPS) pour être retrouvées sur vos autres
                    appareils.</li>
                  <li>Vous pouvez vous déconnecter, réinitialiser les données de l’appareil ou supprimer
                    votre compte depuis les réglages.</li>
                </ul>
              </section>

              <section id="partage" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">05</span>
                  <h2>Partage et prestataires</h2>
                </div>
                <p>
                  Vos données ne sont communiquées qu’aux prestataires nécessaires au fonctionnement du
                  service, chacun pour sa mission :
                </p>
                <ul className="pv-list">
                  <li><strong>Hébergement et base de données</strong> : stockage sécurisé de votre compte et
                    de vos données synchronisées.</li>
                  <li><strong>SenePay</strong> : traitement des paiements d’abonnement. Trivida ne conserve
                    pas vos coordonnées bancaires complètes.</li>
                  <li><strong>Fournisseur de l’assistant IA</strong> : traitement de vos messages et, si
                    vous l’autorisez, du résumé financier transmis, afin de générer les réponses.</li>
                </ul>
                <p>
                  Nous pouvons également communiquer des informations lorsqu’une obligation légale
                  l’impose ou pour protéger nos droits. Aucune donnée n’est vendue à des tiers.
                </p>
              </section>

              <section id="assistant" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">06</span>
                  <h2>Assistant IA</h2>
                </div>
                <p>
                  Le texte de votre question est envoyé au service d’assistant IA pour qu’il puisse
                  répondre. Par défaut, l’assistant ne consulte pas vos chiffres.
                </p>
                <ul className="pv-list">
                  <li>Si vous activez « Consulter et analyser mes finances », un résumé de vos finances,
                    avec des montants par tranches, est transmis avec votre question.</li>
                  <li>Les actions simples et les actions financières sensibles suivent leurs propres
                    autorisations ; les actions sensibles demandent toujours une confirmation explicite.</li>
                  <li>Évitez de saisir dans le chat des informations inutiles ou sensibles (par exemple
                    des mots de passe ou des numéros de carte).</li>
                </ul>
                <p className="pv-note">
                  Vous pouvez désactiver ces autorisations ou effacer la conversation à tout moment depuis
                  l’assistant et les réglages.
                </p>
              </section>

              <section id="securite" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">07</span>
                  <h2>Sécurité</h2>
                </div>
                <p>
                  Nous mettons en œuvre des mesures techniques adaptées pour protéger vos informations :
                  échanges chiffrés en transit (HTTPS), gestion sécurisée de l’authentification, clé API
                  personnelle chiffrée côté serveur et code PIN local pour verrouiller l’accès à
                  l’application sur votre appareil.
                </p>
                <p>
                  Le code PIN est une protection locale d’accès à l’application : il ne remplace pas le mot
                  de passe de votre compte. Aucun système n’étant infaillible, nous vous recommandons de
                  choisir un mot de passe unique et de ne pas partager votre appareil déverrouillé.
                </p>
              </section>

              <section id="conservation" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">08</span>
                  <h2>Conservation et suppression</h2>
                </div>
                <p>
                  Vos données sont conservées pendant la durée d’utilisation de votre compte. Depuis{' '}
                  <strong>Profil &amp; réglages → Supprimer mon compte</strong>, vous pouvez demander la
                  suppression définitive de votre compte et des données associées.
                </p>
                <p>
                  Les données locales restent sur votre appareil jusqu’à leur réinitialisation ou la
                  déconnexion. Certaines informations peuvent être conservées plus longtemps si la loi
                  l’exige, notamment pour la comptabilité des paiements.
                </p>
              </section>

              <section id="droits" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">09</span>
                  <h2>Vos droits</h2>
                </div>
                <p>
                  Vous disposez de droits sur vos données personnelles, dans les conditions prévues par la
                  réglementation applicable :
                </p>
                <ul className="pv-list">
                  <li><strong>Accès et information</strong> : savoir quelles données sont traitées et
                    pourquoi.</li>
                  <li><strong>Rectification</strong> : corriger vos informations de profil et vos données
                    financières dans l’application.</li>
                  <li><strong>Effacement</strong> : supprimer votre compte et ses données, ou réinitialiser
                    les données locales.</li>
                  <li><strong>Retrait du consentement</strong> : désactiver les options optionnelles
                    (assistant, statistiques, notifications).</li>
                  <li><strong>Portabilité et opposition</strong> : demander une copie de vos données ou
                    vous opposer à un traitement lorsque la loi le permet.</li>
                </ul>
                <p>
                  Pour exercer ces droits, utilisez les réglages de votre compte ou contactez l’équipe
                  Trivida via les canaux de support indiqués dans l’application.
                </p>
              </section>

              <section id="mineurs" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">10</span>
                  <h2>Mineurs</h2>
                </div>
                <p>
                  Trivida est un outil de gestion financière destiné aux personnes majeures ou capables,
                  ou aux mineurs disposant de l’autorisation de leur représentant légal. Si vous pensez
                  qu’un compte a été créé par un mineur sans autorisation, contactez-nous afin que nous
                  puissions le supprimer.
                </p>
              </section>

              <section id="cookies" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">11</span>
                  <h2>Cookies et stockage local</h2>
                </div>
                <p>
                  Trivida n’utilise pas de cookies publicitaires ni de traceurs de réseaux sociaux. Le
                  stockage local de votre navigateur est utilisé pour le fonctionnement de l’application :
                </p>
                <ul className="pv-list">
                  <li>conserver votre session et vos jetons d’authentification ;</li>
                  <li>mémoriser vos préférences (thème, pays, devise, options) ;</li>
                  <li>garder vos données hors ligne et le cache de l’interface ;</li>
                  <li>conserver une clé API personnelle si vous en avez enregistré une.</li>
                </ul>
                <p>
                  Vous pouvez vider ce stockage à tout moment depuis les réglages de votre navigateur, ce
                  qui effacera aussi les données locales de Trivida.
                </p>
              </section>

              <section id="modifications" className="pv-section">
                <div className="pv-section-head">
                  <span className="pv-num">12</span>
                  <h2>Modifications et contact</h2>
                </div>
                <p>
                  Cette politique peut être mise à jour pour refléter des évolutions du service ou de la
                  réglementation. En cas de changement important, une information vous sera présentée
                  dans l’application et la date de mise à jour ci-dessus sera modifiée.
                </p>
                <p>
                  Trivida est édité par <strong>CyberFusion Group</strong>. Pour toute question relative
                  à cette politique ou à vos données, contactez l’équipe Trivida depuis l’application ou
                  les canaux de support associés.
                </p>
              </section>

              <section className="pv-contact">
                <div>
                  <h2>Une question sur vos données ?</h2>
                  <p>
                    Retrouvez vos options de confidentialité dans Profil &amp; réglages, ou revenez à
                    l’application pour gérer vos informations.
                  </p>
                </div>
                <div className="pv-contact-actions">
                  <Link href="/dashboard" className="lp-btn lp-btn-primary">
                    Ouvrir l’application <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <Link href="/" className="lp-btn lp-btn-ghost-light">
                    Retour à l’accueil
                  </Link>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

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
              <Link href="/#fonctionnalites">Fonctionnalités</Link>
              <Link href="/#intel">Trivida Intel</Link>
              <Link href="/#tarifs">Tarifs</Link>
              <Link href="/#faq">FAQ</Link>
            </div>
            <div>
              <strong>Compte</strong>
              <Link href="/login">Connexion</Link>
              <Link href="/register">Inscription</Link>
            </div>
            <div>
              <strong>Légal</strong>
              <Link href="/privacy" aria-current="page">Confidentialité</Link>
              <span>Conditions d’utilisation</span>
              <span>Contact</span>
            </div>
          </div>
          <div className="lp-footer-bottom">
            <span>© 2026 CyberFusion Group. Tous droits réservés.</span>
            <span>Gestion financière en XAF · Mobile &amp; Desktop</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
