'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthProvider';
import {
  canInstallApp,
  isAppleMobile,
  promptAppInstall,
  subscribeInstallState,
} from '@/components/InstallPrompt';
import {
  MessageCircle, Phone, Mail,
  ArrowRight,
  ArrowDown,
  ArrowDownLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  ChartPie,
  Plus,
  RotateCcw,
  WifiOff,
  RefreshCw,
  ZoomIn,
  Monitor,
  Smartphone,
  CircleHelp,
  SlidersHorizontal,
  Download,
  House,
  LockKeyhole,
  MonitorSmartphone,
  PiggyBank,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import s from './landing.module.css';
import Portraits from './Portraits';
import OfferCards from './pricing/OfferCards';
import {Brand,Footer,Navigation,useVisibleMotion} from './PublicLayout';
import { Personal, Business, Breakdown } from './Showcase';

const views = [
  {
    icon: House,
    name: 'Vue d’ensemble',
    title: 'Fortune totale',
    value: '1 250 000',
    a: 'Disponible',
    x: '950 000',
    b: 'Épargne',
    y: '300 000',
    path: 'M0 133 Q30 133 52 111 T110 105 T174 85 T244 78 T310 59 T375 44 T450 21',
  },
  {
    icon: Wallet,
    name: 'Transactions',
    title: 'Revenus du mois',
    value: '520 000',
    a: 'Salaire',
    x: '420 000',
    b: 'Activité',
    y: '100 000',
    path: 'M0 138 H70 Q90 138 100 80 T130 34 H310 Q330 34 340 21 H450',
  },
  {
    icon: ChartPie,
    name: 'Budget',
    title: 'Budget restant',
    value: '120 000',
    a: 'Prévu',
    x: '400 000',
    b: 'Dépensé',
    y: '280 000',
    path: 'M0 12 Q60 15 110 51 T220 70 T330 110 T450 135',
  },
  {
    icon: PiggyBank,
    name: 'Épargne',
    title: 'Épargne cumulée',
    value: '300 000',
    a: 'Objectif',
    x: '500 000',
    b: 'À constituer',
    y: '200 000',
    path: 'M0 145 H65 V125 H135 V96 H210 V74 H300 V48 H375 V18 H450',
  },
  {
    icon: BriefcaseBusiness,
    name: 'Business',
    title: 'Recettes du mois',
    value: '100 000',
    a: 'Ventes',
    x: '75 000',
    b: 'Services',
    y: '25 000',
    path: 'M0 141 Q100 140 130 90 T220 74 T350 48 T450 12',
  },
];
function Signup() {
  return (
    <Link className={s.primary} href="/register">
      Commencer gratuitement <ArrowRight size={19} />
    </Link>
  );
}
function Preview() {
  const [index, set] = useState(0);
  const v = views[index];
  return (
    <div
      id="apercu"
      className={s.frame}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const el = e.currentTarget,
          box = el.getBoundingClientRect();
        el.style.setProperty(
          '--turn',
          ((e.clientX - box.left) / box.width - 0.5) * 4 + 'deg'
        );
      }}
      onPointerLeave={(e) => e.currentTarget.style.removeProperty('--turn')}
    >
      <div className={s.screen}>
        <div className={s.side}>
          <Brand />
          {views.map(({ icon: Icon, name }, i) => (
            <button
              key={name}
              aria-pressed={i === index}
              onClick={() => set(i)}
            >
              <Icon size={18} />
              {name}
            </button>
          ))}
        </div>
        <div className={s.panel}>
          <header>
            <strong>{v.name}</strong>
            <small>Données fictives</small>
          </header>
          <div className={s.balance} aria-live="polite">
            <div>
              <span>
                <Wallet size={18} />
                {v.title}
              </span>
              <b key={index}>
                {v.value} <small>XAF</small>
              </b>
            </div>
            <svg key={index} viewBox="0 0 450 165" aria-hidden="true">
              <defs>
                <linearGradient id="fill" x2="0" y2="1">
                  <stop stopColor="#9affcc" stopOpacity=".45" />
                  <stop offset="1" stopColor="#9affcc" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[25, 65, 105, 145].map((y) => (
                <path
                  key={y}
                  d={'M0 ' + y + 'h450'}
                  stroke="#ffffff33"
                  strokeDasharray="4 6"
                />
              ))}
              <path d={v.path + ' V165 H0Z'} fill="url(#fill)" />
              <path
                d={v.path}
                stroke="#abffd4"
                strokeWidth="4"
                strokeLinejoin="round"
                fill="none"
                pathLength="1"
                className={s.line}
              />
              <g
                className={s.marker}
                style={{ offsetPath: `path("${v.path}")` }}
              >
                <circle r="15" fill="#bcffde" opacity=".32" />
                <circle r="6" fill="white" />
              </g>
            </svg>
          </div>
          <div className={s.stats}>
            {[
              [v.a, v.x],
              [v.b, v.y],
            ].map(([label, value], i) => (
              <div key={label}>
                {i ? <ArrowUpRight /> : <ArrowDownLeft />}
                <div>
                  {label}
                  <strong>{value} XAF</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
const scenarios = [
  [
    'Budget mensuel',
    'Comparez vos dépenses au plafond prévu et repérez les écarts par catégorie.',
    'Dépenses',
    'Budget restant',
    400000,
    280000,
  ],
  [
    'Projet d’épargne',
    'Testez le prix d’un achat et voyez combien il vous reste à mettre de côté.',
    'Prix du projet',
    'Reste à épargner',
    500000,
    300000,
  ],
  [
    'Trivida Business',
    'Suivez clients, factures et stocks. Faites varier le règlement reçu pour voir le solde de la facture.',
    'Montant reçu',
    'Reste à encaisser',
    200000,
    75000,
  ],
] as const;
const money = (n: number) => n.toLocaleString('fr-FR') + ' XAF';
const playStore = 'https://play.google.com/store/apps/details?id=com.christ_mayala.trivida';

function Demo() {
  const [i, set] = useState(0);
  const [amount, change] = useState<number>(280000);
  useEffect(() => {
    const select = () => {
      const index = ['#budget', '#projet', '#facture'].indexOf(location.hash);
      if (index < 0) return;
      set(index);
      change(index === 1 ? 500000 : scenarios[index][5]);
    };
    select();
    window.addEventListener('hashchange', select);
    return () => window.removeEventListener('hashchange', select);
  }, []);
  const [name, desc, label, result, total, start] = scenarios[i];
  const project = i === 1;
  const limit = project ? start : total;
  const Icon = [ChartPie, PiggyBank, BriefcaseBusiness][i];
  const progress = Math.round(
    100 * (project ? limit / amount : amount / limit)
  );
  const diff = project ? amount - limit : limit - amount;
  return (
    <section id="fonctionnalites" className={[s.row, s.simulator].join(' ')}>
      <div>
        <span className={s.kicker}>
          <SlidersHorizontal size={17} /> Simulateur interactif
        </span>
        <h2>
          Que reste-t-il <em>à la fin du mois ?</em>
        </h2>
        <p>
          Suivez vos revenus, vos dépenses et vos remboursements. Les prévisions
          tiennent compte des flux à venir.
        </p>
        {scenarios.map(([title, , , , , initial], j) => (
          <button
            key={title}
            id={['budget', 'projet', 'facture'][j]}
            className={s.choice}
            aria-pressed={i === j}
            onClick={() => {
              set(j);
              change(j === 1 ? 500000 : initial);
            }}
          >
            <span>
              {
                [
                  <ChartPie key="budget" />,
                  <PiggyBank key="saving" />,
                  <BriefcaseBusiness key="business" />,
                ][j]
              }
              {title}
            </span>
            <ArrowRight />
          </button>
        ))}
      </div>
      <div className={s.demo}>
        <div className={s.readout}>
          <div className={s.lineup}>
            <small>
              <Icon size={19} /> {name}
            </small>
            <button
              aria-label="Réinitialiser la simulation"
              title="Réinitialiser"
              onClick={() => change(project ? total : start)}
            >
              <RotateCcw size={18} />
            </button>
          </div>
          <div className={s.lineup}>
            <div>
              {result}
              <b aria-live="polite">{money(diff)}</b>
            </div>
            <div className={s.dial}>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="44" />
                <circle
                  cx="50"
                  cy="50"
                  r="44"
                  pathLength="100"
                  strokeDasharray={progress + ' 100'}
                />
              </svg>
              {progress} %
            </div>
          </div>
          <div className={s.lineup}>
            <small>
              {project
                ? 'Projet financé'
                : i === 2
                ? 'Facture réglée'
                : 'Budget utilisé'}
            </small>
            <small>
              {project ? 'Épargne' : 'Total'} · {money(limit)}
            </small>
          </div>
        </div>
        <div className={s.controls}>
          <label>
            {label} <strong>{money(amount)}</strong>
            <input
              type="range"
              min={project ? limit : 0}
              max={project ? 800000 : total}
              step="5000"
              value={amount}
              aria-valuetext={money(amount)}
              onChange={(e) => change(+e.target.value)}
            />
          </label>
          <div className={s.lineup}>
            <small>{money(project ? limit : 0)}</small>
            <small>{money(project ? 800000 : total)}</small>
          </div>
          {i === 2 && (
            <div className={s.expenses}>
              <button disabled={!diff} onClick={() => change(limit)}>
                {diff ? 'Encaisser le solde de ' + money(diff) : 'Facture intégralement réglée'}
              </button>
            </div>
          )}
          {i === 0 && (
            <div className={s.expenses}>
              <strong>Ajoutez une dépense fictive</strong>
              <div>
                {[['Transport', 5000], ['Courses', 15000], ['Loyer', 80000]].map(([item, cost]) => (
                  <button key={item} disabled={Number(cost) > diff} onClick={() => change(amount + Number(cost))}>
                    <Plus size={14} /> {item} · {money(Number(cost))}
                  </button>
                ))}
              </div>
              <p role="status">
                <Sparkles size={16} /> <b>Exemple de conseil Intel</b>
                <span>{diff === 0 ? 'Votre budget est épuisé. Réinitialisez la simulation pour essayer une autre répartition.'
                  : diff < 20000 ? 'Il reste ' + money(diff) + '. Gardez cette somme pour les dépenses indispensables.'
                  : 'En réservant 20 % du solde pour les imprévus, vous pouvez encore dépenser ' + money(diff * 0.8) + '.'}</span>
              </p>
            </div>
          )}
          <p key={desc}>{desc}</p>
          <small>Simulation · Données fictives</small>
        </div>
      </div>
    </section>
  );
}
const questions = [
  [
    'Comment réduire mes dépenses ce mois-ci ?',
    'Les loisirs représentent 28 800 XAF. En réduisant ce poste d’un quart, vous pourriez libérer 7 200 XAF ce mois-ci.',
  ],
  [
    'Où passe mon argent ?',
    'Sur 360 000 XAF dépensés, le logement représente 144 000 XAF, soit 40 %. Comparez les autres catégories avant de choisir où réduire vos dépenses.',
  ],
  [
    'Puis-je épargner davantage ?',
    'Il reste 140 000 XAF sur votre budget. Si vos charges à venir atteignent 90 000 XAF, il vous restera 50 000 XAF à répartir entre épargne et imprévus.',
  ],
  [
    'Quand atteindrai-je mon objectif ?',
    'Avec 300 000 XAF déjà épargnés sur 500 000 XAF, il manque 200 000 XAF. À raison de 25 000 XAF par mois, comptez huit mois sans retrait.',
  ],
];
function Intel() {
  const [q, set] = useState(0);
  return (
    <div className={s.dark} id="intel">
      <svg
        className={s.rays}
        viewBox="0 0 1440 500"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {Array.from({ length: 20 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${356 + i * 5} C250 ${545 - i * 6} 340 ${
              546 - i * 3
            } 650 360 S1100 ${445 + i * 3} 1440 ${65 + i * 5}`}
          />
        ))}
      </svg>
      <section className={s.row}>
        <div>
          <strong className={s.intelTag}>
            <Sparkles size={19} /> Trivida Intel
          </strong>
          <h2>
            Une intelligence <em>à votre service.</em>
          </h2>
          <p>
            Interrogez l’assistant sur vos habitudes ou vos projets. Sur le web,
            il vous aide à comparer vos options et vous laisse effectuer les
            opérations.
          </p>
          <a className={s.discover} href="#conversation">
            Découvrir Trivida Intel <ArrowRight size={16} />
          </a>
          {questions.map(([title], i) => (
            <button
              className={s.choice}
              key={title}
              aria-pressed={q === i}
              onClick={() => set(i)}
            >
              {title}
              <ArrowRight />
            </button>
          ))}
        </div>
        <div className={s.answer} id="conversation">
          <strong className={s.bubble}>{questions[q][0]}</strong>
          <small>Réponse simulée · Données fictives</small>
          <p aria-live="polite" key={q}>
            {questions[q][1]}
          </p>
          <Breakdown ask={set} />
          <small>Vérifiez les hypothèses avant de décider.</small>
        </div>
      </section>
    </div>
  );
}
function Devices() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mobile, choose] = useState(false);
  function enlarge(phone: boolean) {
    choose(phone);
    dialog.current?.showModal();
  }
  const [ready, set] = useState(false);
  const [apple, setApple] = useState(false);
  useEffect(() => {
    setApple(isAppleMobile());
    const sync = () => set(canInstallApp());
    sync();
    return subscribeInstallState(sync);
  }, []);
  return (
    <section id="installation" className={[s.row, s.devices].join(' ')}>
      <div className={s.stage}>
        <figure>
          <img
            loading="lazy"
            width="1440"
            height="820"
            src="/preview-desktop.webp"
            alt="Tableau de bord Trivida sur ordinateur"
          />
          <img
            loading="lazy"
            width="390"
            height="844"
            src="/preview-mobile.webp"
            alt="Tableau de bord web sur téléphone"
          />
        </figure>
        <div className={s.zoom}>
          <button onClick={() => enlarge(false)}>
            <Monitor size={17} />
            Ordinateur
            <ZoomIn size={15} />
          </button>
          <button onClick={() => enlarge(true)}>
            <Smartphone size={17} />
            Mobile
            <ZoomIn size={15} />
          </button>
        </div>
        <small>Captures de test · Données fictives</small>
      </div>
      <dialog
        ref={dialog}
        className={s.viewer}
        aria-label="Aperçu du tableau de bord"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className={s.lineup}>
          Aperçu {mobile ? 'mobile' : 'ordinateur'} · Données fictives
          <button aria-label="Fermer" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <img
          src={mobile ? '/preview-mobile.webp' : '/preview-desktop.webp'}
          loading="lazy"
          alt="Tableau de bord Trivida agrandi"
        />
      </dialog>
      <div>
        <span className={s.kicker}>
          <MonitorSmartphone size={18} /> Web et mobile
        </span>
        <h2>
          Du bureau <em>au mobile.</em>
        </h2>
        <p>
          Retrouvez Trivida dans votre navigateur ou installez l’application sur
          votre écran d’accueil.
        </p>
        <ul className={s.benefits}>
          <li>
            <WifiOff />
            <div>
              <strong>Même sans réseau</strong>Après le premier chargement,
              continuez à saisir vos opérations hors connexion.
            </div>
          </li>
          <li>
            <RefreshCw />
            <div>
              <strong>Un compte sur vos appareils</strong>Au retour du réseau,
              synchronisez vos opérations avec votre compte.
            </div>
          </li>
        </ul>
        {apple ? (
          <Link className={s.primary} href="/installation">
            <Smartphone size={20} /> Installer sur iPhone ou iPad
          </Link>
        ) : (
          <div className={s.download}>
            <a href={playStore} target="_blank" rel="noopener noreferrer">
              <Smartphone size={21} /> Installer sur Android <ArrowUpRight size={17} />
            </a>
            <a href={playStore} target="_blank" rel="noopener noreferrer">100+ téléchargements sur Google Play</a>
          </div>
        )}
        {ready ? (
          <button className={s.primary} onClick={async () => {
            if (await promptAppInstall() === 'unavailable') window.location.assign('/installation');
          }}>
            <Download /> Installer Trivida
          </button>
        ) : !apple && (
          <details>
            <summary>
              <Download size={18} />
              Comment installer Trivida ?<Plus size={18} />
            </summary>
            <p>
              Dans le menu du navigateur, choisissez « Installer l’application »
              si disponible. Sur iPhone, ouvrez Safari, puis Partager et « Sur
              l’écran d’accueil ».
            </p>
          </details>
        )}
      </div>
    </section>
  );
}
export default function Landing() {
  const { loading, isAuthenticated, user, isGuest } = useAuth();
  const router = useRouter();
  const hero = useVisibleMotion<HTMLDivElement>();
  const contact = useVisibleMotion<HTMLElement>();
  const closing = useVisibleMotion<HTMLDivElement>();

  const redirect = isAuthenticated || !!user || isGuest;
  useEffect(() => {
    if (!loading && redirect) router.replace('/dashboard');
  }, [loading, redirect, router]);
  if (redirect) return null;
  return (
    <div className={s.site} id="top">
      <Navigation />
      <main>
        <div className={s.hero} ref={hero}>
          <svg
            className={s.waves}
            viewBox="0 0 1440 600"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {[0, 1, 2].map((layer) => (
              <g key={layer}>
                {Array.from({ length: 12 }, (_, n) => {
                  const i = layer + n * 3;
                  return (
                    <path
                      key={i}
                      d={`M-10 ${100 + i * 8} C270 ${430 - i * 9} 355 ${
                        110 + i * 10
                      } 710 350 S1190 ${20 + i * 14} 1450 ${65 + i * 8}`}
                    />
                  );
                })}
              </g>
            ))}
          </svg>
          <h1>
            Vos finances,
            <br />
            <em>en toute clarté.</em>
          </h1>
          <p>
            Gérez votre budget en francs CFA (XAF), votre épargne et votre activité professionnelle
            au même endroit, sur web et mobile.
          </p>
          <div className={s.actions}>
            <Signup />
            <a href="#fonctionnalites">
              <ArrowDown size={18} /> Explorer la démo
            </a>
          </div>
          <Preview />
        </div>
        <Personal />
        <Demo />
        <Intel />
        <Business />
        <section className={s.story} aria-labelledby="story-heading">
          <div className={s.portrait}>
            <img src="/boutique-trivida.webp" loading="lazy" width="1536" height="1024"
              alt="Une commerçante consulte son téléphone dans sa boutique de textiles." />
            <span>Exemple fictif · Brazzaville</span>
          </div>
          <div>
            <span className={s.kicker}><BriefcaseBusiness size={18} /> Trivida au quotidien</span>
            <h2 id="story-heading">Une commande, <em>deux paiements.</em></h2>
            <p>Une cliente verse 75 000 XAF pour une commande de tissus de 200 000 XAF. À la fermeture de la boutique, combien reste-t-il à encaisser ?</p>
            <div className={s.receipt}>
              <span>Acompte reçu <b>75 000 XAF</b></span>
              <div aria-hidden="true" />
              <span>À encaisser <b>125 000 XAF</b></span>
            </div>
            <a className={s.primary} href="#facture" onClick={() => document.getElementById('facture')?.click()}>Simuler le second paiement <ArrowRight size={18} /></a>
          </div>
        </section>
        <Devices />
        <Portraits />
        <section className={[s.row, s.offersPreview].join(' ')} id="tarifs" aria-labelledby="offers-title">
          <span className={s.kicker}><Wallet size={18} /> Tarifs</span>
          <h2 id="offers-title">Une formule <em>à votre rythme.</em></h2>
          <OfferCards preview />
          <Link className={s.primary} href="/pricing">Comparer les offres <ArrowRight size={19} /></Link>
        </section>
        <section className={s.faq} id="faq">
          <span className={s.kicker}>
            <CircleHelp size={18} /> Centre d’aide
          </span>
          <h2 id="questions">
            Questions <em>fréquentes.</em>
          </h2>
          <div className={s.faqGrid}>
            <div className={s.privacy}>
              <LockKeyhole size={30} />
              <h3>
                Vos données, <em>vos choix.</em>
              </h3>
              <p>
                Protégez l’accès à Trivida avec un code PIN. Par défaut,
                l’assistant ne reçoit aucun résumé financier. Si vous activez le
                partage, les montants sont présentés par tranches. Vous
                choisissez les chiffres exacts que vous écrivez dans le chat.
              </p>
              <p>CyberFusion Group édite Trivida et assure l’assistance. Une question sur vos données ? <Link href="/contact">Écrivez à notre équipe <ArrowUpRight size={16} /></Link></p>
              <Link href="/privacy">
                Politique de confidentialité <ArrowUpRight size={18} />
              </Link>
            </div>
            <div>
              {[
                [
                  'Puis-je essayer sans compte ?',
                  'Choisissez le mode invité à la connexion. Les données restent sur cet appareil. L’assistant nécessite un compte.',
                ],
                [
                  'Comment suivre un prêt ?',
                  'Dans Dettes et prêts, indiquez qui doit de l’argent à qui, puis enregistrez les remboursements au fil du temps.',
                ],
                [
                  'Comment anticiper un achat ?',
                  'Le simulateur d’achat vous permet de comparer le prix de votre projet à vos moyens avant de vous engager.',
                ],
                [
                  'Puis-je utiliser Trivida sans Internet ?',
                  'Après une première ouverture en ligne, vous pouvez enregistrer vos opérations hors connexion. Reconnectez-vous pour les synchroniser avec votre compte.',
                ],
                [
                  'Que reçoit Trivida Intel quand je pose une question ?',
                  'L’assistant reçoit votre message. Vous pouvez autoriser le partage d’un résumé financier dans les paramètres. Les montants de ce résumé sont regroupés par tranches.',
                ],
                [
                  'Quel abonnement choisir ?',
                  'Consultez les offres pour vérifier les fonctionnalités incluses, notamment les outils Business.',
                ],
              ].map(([q, a], i) => (
                <details key={q} name="trivida-faq">
                  <summary>
                    {q}
                    <Plus size={20} />
                  </summary>
                  <p>
                    {a}{' '}
                    {i === 5 && (
                      <Link href="/pricing">
                        Voir les tarifs
                      </Link>
                    )}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section ref={contact} className={s.supportPreview} id="contact" aria-labelledby="contact-title">
          <svg className={s.signal} viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true">
            {[0, 1].map(layer => (
              <g key={layer} transform={layer ? 'translate(1440 400) rotate(180)' : undefined}>
                <g className={s.current}>
                  {Array.from({length: 25}, (_, i) => (
                    <path key={i} d={`M-160 ${115+i*10} C210 ${550-i*7} 510 ${220+i*11} 820 ${365+i*3} S1300 ${530-i*13} 1610 ${145+i*12}`} />
                  ))}
                  <path className={s.pulse} pathLength="1" d="M-160 235 C210 466 510 352 820 401 S1300 374 1610 289" />
                </g>
              </g>
            ))}
          </svg>
          <div className={s.row}>
            <div>
              <span className={s.kicker}><MessageCircle size={18} /> Contact</span>
              <h2 id="contact-title">Une question <em>pour l’équipe ?</em></h2>
              <p>Besoin d’aide avec votre compte ou votre abonnement ?</p>
            </div>
            <div>
              <div className={s.channels}>
                <span><MessageCircle size={18} /> WhatsApp</span>
                <span><Phone size={18} /> Téléphone</span>
                <span><Mail size={18} /> E-mail</span>
              </div>
              <Link className={s.primary} href="/contact">Nous contacter <ArrowRight size={19} /></Link>
            </div>
          </div>
        </section>
        <div className={s.end} id="commencer" ref={closing}>
          <svg className={s.ribbons} viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true">
            {[false, true].map((right) => (
              <g key={String(right)} transform={right ? 'translate(1440 0) scale(-1 1)' : undefined}>
                <g className={s.ribbon}>
                  {Array.from({ length: 32 }, (_, i) => (
                    <path key={i} d={`M-120 ${48+i*9} C120 ${-30+i*14} 205 ${420-i*9} 410 ${340+i*3} S640 270 780 400`} />
                  ))}
                  <path className={s.glint} pathLength="1" d="M-120 192 C120 194 205 276 410 388 S640 270 780 400" />
                </g>
              </g>
            ))}
          </svg>
          <h2>
            Votre premier budget
            <br />
            <em>commence ici.</em>
          </h2>
          <Signup />
        </div>
      </main>
      <Footer />
    </div>
  );
}
