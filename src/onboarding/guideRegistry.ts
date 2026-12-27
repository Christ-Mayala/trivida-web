/**
 * Registre central des tutoriels web, repris de trivida-v2/src/onboarding/guideRegistry.js.
 * Chaque écran mobile est relié à sa route web quand elle existe ; sinon `route: null`
 * (la bulle explique l'étape sans changer de page). Aucune étape ne mentionne d'assistant IA.
 */

export interface GuideSection {
  id: string;
  title: string;
  icon: string;
  description: string;
}

export interface GuideStep {
  id: number;
  section: string;
  screen: string;
  route: string | null;
  targetKey?: string;
  noTarget?: boolean;
  icon: string;
  title: string;
  text: string;
  actionLabel: string;
}

const SCREEN_ROUTES: Record<string, string | null> = {
  'tab:Dashboard': '/dashboard',
  AddTransaction: '/transactions/new',
  'tab:Transactions': '/transactions',
  ReceiptPreview: null,
  'tab:Business': '/business',
  AddCustomer: '/business',
  CreateInvoice: '/business',
  AddActivityEntry: '/business',
  AddActivity: '/business',
  BusinessIntelligence: '/business',
  'tab:Savings': '/savings',
  AddSavingsGoal: '/savings',
  GoalSimulator: '/simulators?tab=objectif',
  PurchaseSimulator: '/simulators?tab=achat',
  SavingsSimulator: '/simulators?tab=epargne',
  InvestmentSimulator: '/simulators?tab=investissement',
  DebtManagement: '/debts',
  AddDebt: '/debts',
  DebtSimulator: '/simulators?tab=dette',
  CashForecast: '/forecast',
  BudgetVariance: '/budget',
  LifeOS: null,
  'tab:Settings': '/settings',
  OnboardingIntel: null,
  RecurringFlowForm: '/forecast',
  SyncStatus: '/sync',
  EditProfile: '/settings',
  PinSetup: '/settings/pin',
  ChangePassword: '/settings',
  Badges: null,
  Referral: null,
  About: '/about',
};

export const GUIDE_SECTIONS: GuideSection[] = [
  { id: 'demarrage', title: 'Prise en main', icon: 'rocket-launch-outline', description: 'Comprendre l’accueil et enregistrer sa première opération.' },
  { id: 'comptes', title: 'Comptes & transactions', icon: 'swap-horizontal', description: 'Revenus, dépenses, prêts : où et comment les saisir.' },
  { id: 'business', title: 'Business', icon: 'briefcase-outline', description: 'Clients, factures, stocks et recettes d’activité.' },
  { id: 'projets', title: 'Épargne & projets', icon: 'piggy-bank-outline', description: 'Objectifs, contributions et simulateurs.' },
  { id: 'dettes', title: 'Dettes', icon: 'account-cash-outline', description: 'Ce que vous devez et ce qu’on vous doit.' },
  { id: 'analyse', title: 'Analyse & outils', icon: 'chart-line', description: 'Prévisions, écarts de budget et outils d’analyse.' },
  { id: 'profil', title: 'Profil & réglages', icon: 'account-cog-outline', description: 'Sécurité, confidentialité, synchronisation et compte.' },
  { id: 'fin', title: 'Récapitulatif', icon: 'check-decagram-outline', description: 'Ce que vous savez faire après ce parcours.' },
];

interface RawStep {
  section: string;
  screen: string;
  targetKey?: string;
  noTarget?: boolean;
  icon: string;
  title: string;
  text: string;
  actionLabel?: string;
}

const RAW_STEPS: RawStep[] = [
  // ── Prise en main ────────────────────────────────────────────────────────
  {
    section: 'demarrage', screen: 'tab:Dashboard', targetKey: 'add_btn',
    icon: 'plus-circle-outline', title: 'Votre première transaction',
    text: 'Ce bouton vert « + » sert à enregistrer un revenu, une dépense ou un prêt. C’est le point de départ : chaque montant saisi met à jour votre solde automatiquement.',
  },
  {
    section: 'demarrage', screen: 'tab:Dashboard', targetKey: 'finance_card',
    icon: 'wallet', title: 'Votre fortune totale',
    text: 'Cette carte résume ce que vous possédez réellement : solde disponible, épargne mise de côté et total. Elle se met à jour à chaque opération.',
  },
  {
    section: 'demarrage', screen: 'tab:Dashboard', noTarget: true,
    icon: 'view-dashboard-outline', title: 'Lire l’accueil',
    text: 'Sous la carte, la « Vue Executive » signale ce qui demande votre attention : factures en attente, crédits en cours. Plus bas, le mois en cours compare revenus et dépenses, puis montre la répartition de vos dépenses.',
  },
  {
    section: 'demarrage', screen: 'tab:Dashboard', noTarget: true,
    icon: 'tab', title: 'Les cinq onglets',
    text: 'Accueil = votre situation du jour. Stats = historique et analyses. Business = activité professionnelle. Épargne = objectifs et projets. Profil = compte, sécurité et réglages. Vous pouvez revenir ici à tout moment.',
  },

  // ── Comptes & transactions ──────────────────────────────────────────────
  {
    section: 'comptes', screen: 'AddTransaction', targetKey: 'type_toggle',
    icon: 'swap-horizontal', title: 'Choisir le type',
    text: '« Recette » = argent qui entre. « Dépense » = argent qui sort. « Prêt » = argent prêté ou emprunté, à suivre séparément de votre budget.',
  },
  {
    section: 'comptes', screen: 'AddTransaction', targetKey: 'amount_input',
    icon: 'cash-plus', title: 'Saisir le montant',
    text: 'Écrivez un libellé clair (« Courses », « Salaire ») puis le montant. Le bouton « + » ajoute une deuxième ligne si vous voulez tout enregistrer en une seule fois.',
  },
  {
    section: 'comptes', screen: 'AddTransaction', targetKey: 'submit_btn',
    icon: 'check-circle-outline', title: 'Valider',
    text: 'Choisissez une catégorie puis validez. La transaction apparaît immédiatement dans Stats et modifie votre solde. Rien n’est définitif : vous pourrez la modifier plus tard.',
    actionLabel: 'Voir l’historique',
  },
  {
    section: 'comptes', screen: 'tab:Transactions', targetKey: 'tx_search_input',
    icon: 'magnify', title: 'Retrouver une opération',
    text: 'Tapez un mot du libellé ou une catégorie pour filtrer la liste. La recherche ne modifie aucune donnée.',
  },
  {
    section: 'comptes', screen: 'tab:Transactions', targetKey: 'tx_filter_chips',
    icon: 'filter-variant', title: 'Filtrer par type',
    text: 'Affichez uniquement les revenus, les dépenses ou les prêts. Utile pour vérifier une période ou préparer un budget.',
  },
  {
    section: 'comptes', screen: 'tab:Transactions', targetKey: 'tx_first_item',
    icon: 'gesture-tap', title: 'Détail et correction',
    text: 'Appuyez sur une opération pour voir son détail, la corriger ou la supprimer. Une suppression retire aussi son effet sur le solde.',
  },
  {
    section: 'comptes', screen: 'ReceiptPreview', noTarget: true,
    icon: 'receipt-text-outline', title: 'Scanner un reçu',
    text: 'L’appareil photo lit le reçu et préremplit le montant et la catégorie. Vérifiez toujours avant de valider : la reconnaissance peut se tromper.',
  },
  {
    section: 'comptes', screen: 'tab:Transactions', noTarget: true,
    icon: 'chart-donut', title: 'Comprendre les statistiques',
    text: 'Les graphiques résument vos flux par catégorie et par période. Ils utilisent vos vraies transactions, jamais des chiffres d’exemple.',
  },

  // ── Business ────────────────────────────────────────────────────────────
  {
    section: 'business', screen: 'tab:Business', targetKey: 'business_fab',
    icon: 'briefcase-plus', title: 'Démarrer une activité',
    text: 'Ce « + » crée une activité (boutique, taxi, atelier…), un client, une facture ou une recette. Le module Business sert uniquement à votre activité professionnelle : il ne mélange pas vos finances personnelles.',
  },
  {
    section: 'business', screen: 'tab:Business', noTarget: true,
    icon: 'account-group-outline', title: 'Clients et factures',
    text: 'Un client garde le contact et l’historique. Une facture enregistre une prestation, son montant et son statut (payée ou en attente). Une facture impayée apparaît dans la Vue Executive de l’accueil.',
  },
  {
    section: 'business', screen: 'tab:Business', noTarget: true,
    icon: 'package-variant-closed', title: 'Stocks',
    text: 'Les stocks suivent vos produits : quantité disponible et valeur. Une vente peut diminuer le stock, pour éviter de vendre ce que vous n’avez plus.',
  },
  {
    section: 'business', screen: 'AddCustomer', targetKey: 'customer_name_input',
    icon: 'account-plus-outline', title: 'Ajouter un client',
    text: 'Indiquez le nom, puis un téléphone si vous en avez un. Ce client sera proposé dans les factures et les recettes.',
  },
  {
    section: 'business', screen: 'CreateInvoice', targetKey: 'invoice_customer_picker',
    icon: 'account-search-outline', title: 'Créer une facture',
    text: 'Choisissez le client, le montant de la prestation et une description. Un numéro de facture est généré automatiquement.',
  },
  {
    section: 'business', screen: 'AddActivityEntry', targetKey: 'entry_amount_input',
    icon: 'cash-plus', title: 'Enregistrer une recette',
    text: 'Saisissez le montant encaissé. Il s’ajoute aux revenus de l’activité et peut être relié à un client.',
  },
  {
    section: 'business', screen: 'AddActivity', targetKey: 'activity_type_select',
    icon: 'shape-outline', title: 'Créer une activité',
    text: 'Une activité représente votre activité professionnelle : boutique, taxi, atelier. Choisissez un type puis un nom pour la retrouver dans Business.',
  },
  {
    section: 'business', screen: 'BusinessIntelligence', noTarget: true,
    icon: 'chart-box-outline', title: 'Analyse business',
    text: 'Cet écran compare vos recettes, vos dépenses d’activité et vos marges. Il vous aide à voir quelles activités ou quels clients rapportent vraiment.',
  },

  // ── Épargne & projets ───────────────────────────────────────────────────
  {
    section: 'projets', screen: 'tab:Savings', targetKey: 'savings_fab',
    icon: 'piggy-bank', title: 'Créer un objectif',
    text: 'Un objectif d’épargne, c’est une somme que vous voulez atteindre : voyage, mariage, achat. Ce « + » ouvre la création. Chaque contribution augmente la progression.',
  },
  {
    section: 'projets', screen: 'AddSavingsGoal', targetKey: 'goal_name_input',
    icon: 'target', title: 'Nommer l’objectif',
    text: 'Donnez un nom motivant et un montant cible. Une échéance est optionnelle mais aide à suivre le rythme nécessaire.',
  },
  {
    section: 'projets', screen: 'tab:Savings', noTarget: true,
    icon: 'chart-timeline-variant', title: 'Suivre la progression',
    text: 'Chaque objectif affiche le montant déjà épargné, le reste à atteindre et le pourcentage. Vous pouvez modifier, approvisionner ou supprimer un objectif à tout moment.',
  },
  {
    section: 'projets', screen: 'GoalSimulator', noTarget: true,
    icon: 'calculator-variant-outline', title: 'Simuler avant d’agir',
    text: 'Les simulateurs (objectif, achat, épargne, investissement, dette) calculent une projection à partir de vos chiffres. Aucune simulation ne modifie vos données : elle aide seulement à décider.',
  },
  {
    section: 'projets', screen: 'PurchaseSimulator', noTarget: true,
    icon: 'cart-outline', title: 'Simulateur d’achat',
    text: 'Indiquez le prix et votre capacité d’épargne : l’écran estime la date à laquelle l’achat devient possible. Rien n’est enregistré.',
  },
  {
    section: 'projets', screen: 'SavingsSimulator', noTarget: true,
    icon: 'piggy-bank-outline', title: 'Simulateur d’épargne',
    text: 'Comparez un versement régulier et sa durée pour voir le montant atteint. Utile pour fixer un objectif réaliste.',
  },
  {
    section: 'projets', screen: 'InvestmentSimulator', noTarget: true,
    icon: 'chart-areaspline', title: 'Simulateur d’investissement',
    text: 'Projette une somme placée sur plusieurs années. Les résultats sont des estimations, pas des promesses de rendement.',
  },

  // ── Dettes ──────────────────────────────────────────────────────────────
  {
    section: 'dettes', screen: 'DebtManagement', targetKey: 'debt_add_btn',
    icon: 'account-cash-outline', title: 'Enregistrer une dette',
    text: 'Ajoutez une dette dès qu’elle existe. Deux sens possibles : « Je dois » (vous avez emprunté) ou « On me doit » (vous avez prêté).',
  },
  {
    section: 'dettes', screen: 'DebtManagement', targetKey: 'debt_filter_tabs',
    icon: 'filter-variant', title: 'Séparer les deux sens',
    text: 'Basculez entre « Je dois » et « On me doit ». Cette séparation évite de confondre une charge avec une créance.',
  },
  {
    section: 'dettes', screen: 'AddDebt', targetKey: 'debt_contact_input',
    icon: 'account-outline', title: 'Qui est concerné ?',
    text: 'Indiquez la personne ou l’entreprise, le montant et éventuellement une échéance. Un remboursement partiel met à jour le solde restant.',
  },
  {
    section: 'dettes', screen: 'DebtSimulator', noTarget: true,
    icon: 'calculator-variant-outline', title: 'Simuler un remboursement',
    text: 'Testez une durée et un montant mensuel pour voir si le remboursement est réaliste. La simulation ne crée aucune dette.',
  },
  {
    section: 'dettes', screen: 'DebtManagement', noTarget: true,
    icon: 'gesture-tap', title: 'Suivre les remboursements',
    text: 'Ouvrez une dette pour enregistrer un remboursement ou la solder. Le solde restant et l’historique sont conservés jusqu’à suppression.',
  },

  // ── Analyse & outils ────────────────────────────────────────────────────
  {
    section: 'analyse', screen: 'CashForecast', noTarget: true,
    icon: 'chart-timeline-variant-shimmer', title: 'Prévision de trésorerie',
    text: 'Cette projection estime votre solde futur à partir de vos revenus, dépenses et opérations récurrentes. C’est une estimation, pas une garantie.',
  },
  {
    section: 'analyse', screen: 'BudgetVariance', noTarget: true,
    icon: 'scale-balance', title: 'Écarts de budget',
    text: 'Compare ce que vous aviez prévu avec ce que vous avez réellement dépensé, catégorie par catégorie. Vert = sous le budget, rouge = au-dessus.',
  },
  {
    section: 'analyse', screen: 'LifeOS', noTarget: true,
    icon: 'notebook-outline', title: 'LifeOS',
    text: 'LifeOS transforme vos objectifs en petites actions quotidiennes et suit votre série de jours. Vous pouvez ignorer une action sans perdre vos données.',
  },
  {
    section: 'analyse', screen: 'tab:Dashboard', noTarget: true,
    icon: 'notebook-outline', title: 'LifeOS et défis',
    text: 'LifeOS propose un objectif quotidien et des défis hebdomadaires pour créer une habitude. Vous pouvez ignorer un défi sans perdre vos données.',
  },

  // ── Profil & réglages ───────────────────────────────────────────────────
  {
    section: 'profil', screen: 'tab:Settings', targetKey: 'settings_theme',
    icon: 'theme-light-dark', title: 'Apparence',
    text: 'Le mode sombre change uniquement les couleurs. Votre choix est enregistré et restauré au prochain lancement.',
  },
  {
    section: 'profil', screen: 'tab:Settings', targetKey: 'settings_currency',
    icon: 'currency-usd', title: 'Devise et pays',
    text: 'La devise s’applique à tous les montants affichés. Le pays règle la TVA utilisée dans les factures. Ces réglages ne convertissent pas vos anciennes transactions.',
  },
  {
    section: 'profil', screen: 'tab:Settings', targetKey: 'settings_security',
    icon: 'shield-lock-outline', title: 'Sécurité',
    text: 'Le code PIN Trivida est indépendant du téléphone : il protège l’application à l’ouverture et un code de récupération permet de le réinitialiser.',
  },
  {
    section: 'profil', screen: 'tab:Settings', targetKey: 'settings_analytics',
    icon: 'chart-box-outline', title: 'Mesure d’usage anonyme',
    text: 'Quand c’est activé, Trivida envoie seulement des événements techniques (ouverture, inscription, première transaction) sans montant exact, sans texte de transaction et sans nom. Désactivé, plus rien n’est envoyé et la file locale est vidée. Ce choix est conservé après fermeture.',
  },
  {
    section: 'profil', screen: 'tab:Settings', targetKey: 'settings_notifications',
    icon: 'bell-outline', title: 'Notifications',
    text: 'Quatre rappels par jour au maximum : objectif du matin, check-in des dépenses, bilan du soir et résumé. Désactivé, aucune notification n’est planifiée.',
  },
  {
    section: 'profil', screen: 'OnboardingIntel', noTarget: true,
    icon: 'account-heart-outline', title: 'Votre profil financier',
    text: 'Objectif principal, obstacles et habitudes servent à personnaliser les conseils et les notifications. Vous pouvez modifier ces réponses à tout moment.',
  },
  {
    section: 'profil', screen: 'RecurringFlowForm', noTarget: true,
    icon: 'calendar-sync-outline', title: 'Opérations récurrentes',
    text: 'Un loyer ou un salaire revient chaque mois : enregistrez-le une fois. À chaque échéance, Trivida propose de l’ajouter ; rien n’est écrit sans votre accord.',
  },
  {
    section: 'profil', screen: 'SyncStatus', noTarget: true,
    icon: 'cloud-sync-outline', title: 'Synchronisation',
    text: 'Vos données restent sur l’appareil et sont envoyées au serveur quand vous êtes connecté. Cet écran montre ce qui est déjà parti et ce qui attend encore. Rien n’est perdu hors connexion.',
  },
  {
    section: 'profil', screen: 'EditProfile', noTarget: true,
    icon: 'account-edit-outline', title: 'Profil',
    text: 'Modifiez votre nom et vos informations. Votre adresse e-mail sert d’identifiant : elle ne peut pas être prise par un autre compte.',
  },
  {
    section: 'profil', screen: 'PinSetup', noTarget: true,
    icon: 'key-variant', title: 'Code PIN',
    text: 'Choisissez 4 à 6 chiffres. Un code de récupération s’affiche une seule fois : notez-le, il permet de déverrouiller l’application si vous oubliez le PIN.',
  },
  {
    section: 'profil', screen: 'ChangePassword', noTarget: true,
    icon: 'lock-reset', title: 'Mot de passe',
    text: 'Le changement demande votre mot de passe actuel. Après validation, les autres sessions sont déconnectées.',
  },
  {
    section: 'profil', screen: 'Badges', noTarget: true,
    icon: 'medal-outline', title: 'Badges',
    text: 'Les badges récompensent des étapes réelles : première transaction, objectif atteint, série de jours. Ils sont décoratifs et n’ont aucun effet sur votre argent.',
  },
  {
    section: 'profil', screen: 'Referral', noTarget: true,
    icon: 'gift-outline', title: 'Parrainage',
    text: 'Partagez votre code. Une récompense n’est accordée que lorsque les conditions affichées sont remplies ; elles viennent du serveur, jamais d’un chiffre codé dans l’application.',
  },
  {
    section: 'profil', screen: 'About', noTarget: true,
    icon: 'information-outline', title: 'À propos',
    text: 'Version de l’application, mentions légales et contact. C’est ici que vous vérifiez que vous utilisez la dernière version.',
  },

  // ── Récapitulatif ───────────────────────────────────────────────────────
  {
    section: 'fin', screen: 'tab:Dashboard', noTarget: true,
    icon: 'check-decagram-outline', title: 'Vous savez maintenant…',
    text: 'Enregistrer une opération, lire votre solde, retrouver et corriger une transaction, gérer clients et factures, créer un objectif d’épargne, suivre une dette, lire vos écarts de budget et régler la sécurité et la confidentialité. Vous pouvez rejouer ce parcours depuis Profil › Rejouer le tutoriel.',
    actionLabel: 'Terminer',
  },
];

export const GUIDE_STEPS: GuideStep[] = RAW_STEPS.map((step, id) => ({
  ...step,
  id,
  route: SCREEN_ROUTES[step.screen] ?? null,
  actionLabel: step.actionLabel || 'Suivant',
}));

export const TOTAL_TOUR_STEPS = GUIDE_STEPS.length;

export const SECTION_INDEXES: Record<string, number> = GUIDE_SECTIONS.reduce((acc, section) => {
  const index = GUIDE_STEPS.findIndex((step) => step.section === section.id);
  if (index >= 0) acc[section.id] = index;
  return acc;
}, {} as Record<string, number>);

export interface ScreenTourStep {
  targetKey?: string;
  icon: string;
  title: string;
  text: string;
  actionLabel: string;
}

/** Mini-tutoriels contextuels par route web (repris de SCREEN_TOURS du mobile). */
export const SCREEN_TOURS: Record<string, { name: string; steps: ScreenTourStep[] }> = {
  '/dashboard': {
    name: 'Dashboard',
    steps: [
      { targetKey: 'add_btn', icon: 'plus-circle-outline', title: 'Ajouter une opération', text: 'Ce bouton ouvre la saisie d’un revenu, d’une dépense ou d’un prêt. C’est ici que tout commence.', actionLabel: 'Suivant' },
      { targetKey: 'finance_card', icon: 'wallet', title: 'Votre situation', text: 'Cette carte résume votre solde, votre épargne et votre total disponible. Elle se met à jour à chaque opération.', actionLabel: 'Compris' },
    ],
  },
  '/business': {
    name: 'Business',
    steps: [
      { targetKey: 'business_fab', icon: 'briefcase-plus', title: 'Votre activité', text: 'Ajoutez une activité, un client, une facture ou une recette. Le module Business est séparé de vos finances personnelles.', actionLabel: 'Compris' },
    ],
  },
  '/savings': {
    name: 'Savings',
    steps: [
      { targetKey: 'savings_fab', icon: 'piggy-bank', title: 'Vos objectifs', text: 'Créez un objectif (voyage, achat, projet) puis enregistrez des contributions pour suivre sa progression.', actionLabel: 'Compris' },
    ],
  },
  '/debts': {
    name: 'DebtManagement',
    steps: [
      { targetKey: 'debt_add_btn', icon: 'account-cash-outline', title: 'Suivre une dette', text: 'Appuyez ici pour enregistrer une dette : soit vous devez de l’argent à quelqu’un, soit on vous en doit.', actionLabel: 'Suivant' },
      { targetKey: 'debt_filter_tabs', icon: 'filter-variant', title: 'Filtrer vos dettes', text: 'Basculez entre « Je dois » et « On me doit » pour retrouver rapidement le bon type de dette.', actionLabel: 'Compris' },
    ],
  },
  '/transactions': {
    name: 'Transactions',
    steps: [
      { targetKey: 'tx_search_input', icon: 'magnify', title: 'Rechercher une transaction', text: 'Retrouvez rapidement une transaction par son libellé ou sa catégorie.', actionLabel: 'Suivant' },
      { targetKey: 'tx_filter_chips', icon: 'filter-variant', title: 'Filtrer par type', text: 'Affichez uniquement les revenus, les dépenses ou les prêts selon ce que vous cherchez.', actionLabel: 'Suivant' },
      { targetKey: 'tx_first_item', icon: 'gesture-tap', title: 'Détails d’une transaction', text: 'Appuyez sur une transaction pour voir le détail, la modifier ou la supprimer.', actionLabel: 'Compris' },
    ],
  },
  '/settings': {
    name: 'Settings',
    steps: [
      { targetKey: 'settings_theme', icon: 'theme-light-dark', title: 'Apparence', text: 'Basculez entre le mode clair et sombre selon votre préférence.', actionLabel: 'Suivant' },
      { targetKey: 'settings_currency', icon: 'currency-usd', title: 'Devise', text: 'Choisissez la devise utilisée pour tous vos montants dans l’application.', actionLabel: 'Suivant' },
      { targetKey: 'settings_security', icon: 'shield-lock-outline', title: 'Sécurité', text: 'Protégez l’accès à vos données financières avec un code PIN et un code de récupération.', actionLabel: 'Compris' },
    ],
  },
  '/about': {
    name: 'About',
    steps: [
      { targetKey: 'about_content', icon: 'information-outline', title: 'À propos de Trivida', text: 'Retrouvez ici la version de l’application, les mentions légales et nos coordonnées de contact.', actionLabel: 'Compris' },
    ],
  },
};
