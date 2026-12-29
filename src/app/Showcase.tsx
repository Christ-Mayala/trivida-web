import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  BriefcaseBusiness,
  Car,
  ChartPie,
  ChevronRight,
  Layers,
  Send,
  ShoppingCart,
  Target,
  Utensils,
  Wallet,
} from 'lucide-react';
import s from './landing.module.css';
import m from './showcase.module.css';

const money = (n: number) => n.toLocaleString('fr-FR') + ' XAF';
const transactions = [
  [ShoppingCart, 'Supermarché', 'Aujourd’hui, 14:26', -24500],
  [Utensils, 'Restaurant', 'Hier, 20:14', -17000],
  [Car, 'Transport', 'Hier, 08:02', -3500],
  [ArrowLeftRight, 'Virement reçu', 'Lundi, 10:30', 250000],
  [Wallet, 'Loyer', 'Lundi, 08:15', -144000],
  [ShoppingCart, 'Marché', 'Dimanche, 09:45', -12000],
] as const;

function Ring({
  value,
  children,
}: {
  value?: number;
  children: React.ReactNode;
}) {
  return (
    <div
      className={m.ring}
      style={
        value === undefined
          ? undefined
          : { background: 'conic-gradient(#006b4d ' + value + '%,#c1f4df 0)' }
      }
    >
      <div>{children}</div>
    </div>
  );
}

function Curve({ id, path }: { id: string; path: string }) {
  return (
    <svg
      className={m.curve}
      viewBox="0 0 400 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#4adc9a" stopOpacity=".55" />
          <stop offset="1" stopColor="#4adc9a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + ' V100 H0Z'} fill={'url(#' + id + ')'} />
      <path
        d={path}
        fill="none"
        stroke="#008655"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        pathLength="1"
      />
    </svg>
  );
}

export function Personal() {
  const [all, expand] = useState(false);
  const [month, setMonth] = useState(0);
  const spent = [360000, 295000][month];
  return (
    <section className={m.personal} id="personnel">
      <h2>
        Tout votre argent. <em>Au même endroit.</em>
      </h2>
      <p>
        Suivez vos transactions, maîtrisez votre budget et mesurez le chemin
        parcouru vers vos objectifs.
      </p>
      <small>Exemples de données fictives</small>
      <div className={m.cards}>
        <div className={m.card}>
          <header>
            <ArrowLeftRight />
            Transactions
            <button aria-expanded={all} onClick={() => expand(!all)}>
              {all ? 'Réduire' : 'Voir tout'} <ArrowRight size={15} />
            </button>
          </header>
          {transactions
            .slice(0, all ? transactions.length : 4)
            .map(([Icon, name, date, amount]) => (
              <div className={m.entry} key={name}>
                <Icon size={18} />
                <div>
                  {name}
                  <small>{date}</small>
                </div>
                <strong className={amount > 0 ? m.gain : undefined}>
                  {amount > 0 ? '+' : '−'}
                  {money(Math.abs(amount))}
                </strong>
              </div>
            ))}
        </div>
        <div className={m.card}>
          <header>
            <ChartPie />
            Budget
            <select
              aria-label="Mois du budget"
              value={month}
              onChange={(e) => setMonth(+e.target.value)}
            >
              <option value="0">Janv. 2025</option>
              <option value="1">Févr. 2025</option>
            </select>
          </header>
          <div className={m.split} aria-live="polite">
            <Ring value={spent / 5000}>
              <b>{spent / 5000} %</b>du budget
            </Ring>
            <div>
              <div className={m.legend}>
                Dépensé <strong>{money(spent)}</strong>
              </div>
              <div className={m.legend}>
                Reste <strong>{money(500000 - spent)}</strong>
              </div>
              <div className={m.legend}>
                Budget <strong>{money(500000)}</strong>
              </div>
            </div>
          </div>
        </div>
        <div className={m.stack}>
          <a className={m.card} href="#projet">
            <header>
              <Layers />
              Épargne
              <ChevronRight size={18} />
            </header>
            <div className={m.saving}>
              420 000 XAF <small>↗ 12,5 %</small>
              <Curve
                id="saving"
                path="M0 90 Q45 55 90 65 T180 45 T260 34 T340 20 L400 4"
              />
            </div>
          </a>
          <a className={m.card} href="#projet">
            <header>
              <Target />
              Objectifs
              <ChevronRight size={18} />
            </header>
            <div className={m.entry}>
              <Car />
              <div>Achat de voiture</div>
              <strong>75 %</strong>
            </div>
            <div className={m.bar} />
            <small>3 750 000 / 5 000 000 XAF</small>
          </a>
        </div>
      </div>
    </section>
  );
}

const categories = [
  ['Logement', 40],
  ['Alimentation', 22],
  ['Transport', 12],
  ['Loisirs', 8],
  ['Autres', 18],
] as const;
export function Breakdown({ ask }: { ask: (index: number) => void }) {
  const [hint, show] = useState(false);
  return (
    <>
      <div className={m.analysis}>
        <strong>Dépenses par catégorie · Janv. 2025</strong>
        <div className={m.split}>
          <Ring>
            <b>360 000</b>XAF
          </Ring>
          <div>
            {categories.map(([label, percent], i) => (
              <div className={m.legend} key={label}>
                <i
                  style={{
                    background: [
                      '#004b37',
                      '#00875c',
                      '#23bc85',
                      '#57d7a6',
                      '#9beac7',
                    ][i],
                  }}
                />
                {label}
                <span>{percent} %</span>
                <strong>{money(percent * 3600)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
      <form
        className={m.chat}
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.currentTarget.elements.namedItem(
            'question'
          ) as HTMLInputElement;
          const text = input.value
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
          const index = [
            /reduire|economiser|diminuer/,
            /argent|depens|logement|budget/,
            /epargn/,
            /objectif|projet/,
          ].findIndex((pattern) => pattern.test(text));
          show(index < 0);
          if (index >= 0) {
            ask(index);
            input.value = '';
          }
        }}
      >
        <input
          required
          maxLength={160}
          name="question"
          aria-label="Question de démonstration"
          placeholder="Votre question…"
        />
        <button aria-label="Afficher la réponse simulée">
          <Send size={17} />
        </button>
      </form>
      {hint && (
        <div role="status">
          Essayez « Comment réduire mes dépenses ? » ou choisissez une question
          proposée.
        </div>
      )}
      <small>
        Démo locale avec réponses prédéfinies. Ne saisissez aucune donnée
        personnelle.
      </small>
    </>
  );
}

const periods = [
  [
    'Janv. 2025',
    4850000,
    2340000,
    'M0 88 Q30 65 55 75 T110 60 T170 49 T230 42 T295 28 T355 20 T400 6',
    ['Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.', 'Janv.'],
  ],
  [
    'Févr. 2025',
    5130000,
    2770000,
    'M0 75 Q45 45 80 60 T150 48 T220 42 T295 19 T365 18 L400 28',
    ['Sept.', 'Oct.', 'Nov.', 'Déc.', 'Janv.', 'Févr.'],
  ],
] as const;
export function Business() {
  const [metric, focus] = useState(0);
  const [period, set] = useState(0);
  const [, income, expenses, path, months] = periods[period];
  return (
    <div className={m.business} id="business">
      <section className={s.row}>
        <div>
          <strong className={m.badge}>
            <BriefcaseBusiness size={19} />
            Trivida Business
          </strong>
          <h2>
            Une gestion financière <em>pensée pour votre activité.</em>
          </h2>
          <p>
            Séparez vos finances personnelles de celles de votre activité.
            Suivez vos recettes, vos dépenses et votre trésorerie, gérez vos
            stocks et retrouvez les factures de chaque client.
          </p>
          <a className={s.primary} href="#facture">
            Découvrir Trivida Business <ArrowRight size={18} />
          </a>
        </div>
        <div className={m.card}>
          <div className={m.rail}>
            <strong>
              <img width="25" height="25" alt="" src="/trivida-logo.png" />{' '}
              Trivida
            </strong>
            {['Vue d’ensemble', 'Revenus', 'Dépenses', 'Trésorerie'].map(
              (title, i) => (
                <button
                  key={title}
                  aria-pressed={metric === i}
                  onClick={() => focus(i)}
                >
                  {title}
                </button>
              )
            )}
            <a href="#facture">
              Factures <ArrowRight size={14} />
            </a>
          </div>
          <header>
            <BriefcaseBusiness />
            Activité professionnelle
            <select
              aria-label="Mois de l’activité"
              value={period}
              onChange={(e) => set(+e.target.value)}
            >
              {periods.map(([month], i) => (
                <option key={month} value={i}>
                  {month}
                </option>
              ))}
            </select>
          </header>
          <small>Données fictives · XAF</small>
          <div className={m.totals} aria-live="polite">
            {['Revenus', 'Dépenses', 'Trésorerie'].map((title, i) => (
              <div key={title} data-active={metric === i + 1}>
                {title}
                <b>
                  {[income, expenses, income - expenses][i].toLocaleString(
                    'fr-FR'
                  )}
                </b>
              </div>
            ))}
          </div>
          <strong>Évolution de la trésorerie</strong>
          <Curve key={period} id="cash" path={path} />
          <div className={m.months}>
            {months.map((month) => (
              <span key={month}>{month}</span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
