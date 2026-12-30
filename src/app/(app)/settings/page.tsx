'use client';

import { displayPlan } from '@/lib/subscriptionPlans';
import { DeviceSessions } from '@/components/DeviceSessions';
import { setPrivacy, privacyKeys } from '@/lib/webPrivacy';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Award, Bell, Briefcase, Calculator, ChartColumn, Check, ChevronRight, Compass, CreditCard, Earth, Eye, EyeOff,
  FileText, Fingerprint, Globe, KeyRound, Lock, LogOut, Mail, Moon, PlayCircle, Plus, RefreshCw, Rocket, RotateCcw,
  Settings as SettingsIcon, Share2, Shield, ShieldCheck, Sparkles, Sun, Target, Trash2, User, UserCheck, UserMinus, Users, Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { useTheme } from '@/context/ThemeProvider';
import { useOnboarding } from '@/context/OnboardingProvider';
import { Badge, Card, ErrorBox, Field, Modal, NoticeBox, PageHeader } from '@/components/ui';
import { authApi, sessionRequest, TOKEN_KEYS } from '@/lib/api';
import { getSettings, saveSettings } from '@/lib/settings';
import { storage } from '@/lib/storage';
import { clearCollections, syncService, SyncState } from '@/lib/sync';
import { securityService } from '@/lib/security';
import { formatAmount } from '@/lib/format';
import {
  applyServerPreferences,
  CURRENCIES, fetchPreferences, getCurrencyInfo, getStoredApiKey, getStoredCountryCode, getStoredCurrency,
  pushPreferences, setStoredCountry, setStoredCurrency, VAT_COUNTRIES,
} from '@/lib/preferences';

const greeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Bonjour';
  if (h >= 12 && h < 18) return 'Bon après-midi';
  if (h >= 18 && h < 22) return 'Bonsoir';
  return 'Bonne nuit';
};

const compact = (value: number) => {
  const abs = Math.abs(value || 0);
  if (abs >= 1_000_000) return `${(abs / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (abs >= 1000) return `${(abs / 1000).toFixed(2).replace(/\.00$/, '')}k`;
  return String(Math.round(abs));
};

const switchBtn = (checked: boolean, onClick: () => void, label: string) => (
  <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`switch ${checked ? 'on' : ''}`} onClick={onClick}>
    <span />
  </button>
);

export default function SettingsPage() {
  const router = useRouter();
  const { user, isGuest, isAuthenticated, logout, updateProfile, changePassword } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { replayTour, startScreenTour } = useOnboarding();

  const [budget, setBudget] = useState(0);
  const [countryCode, setCountryCode] = useState('CG');
  const [currency, setCurrency] = useState('XAF');
  const [apiKey, setApiKey] = useState('');
  const [apiKeyLoaded, setApiKeyLoaded] = useState(false);
  const [badges, setBadges] = useState<{ id: string; earnedAt?: number }[]>([]);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>({
    syncing: false, lastSyncAt: null, pending: 0, rejected: 0, rejectedReasons: [],     error: null,
    lastPullCounts: {},
  });

  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [shareContext, setShareContext] = useState(false);
  const [intelSimple, setIntelSimple] = useState(false);
  const [intelSensitive, setIntelSensitive] = useState(false);
  const [notifsEnabled, setNotifsEnabled] = useState(true);
  const [autoHide, setAutoHide] = useState(false);
  const [showBusinessBalance, setShowBusinessBalance] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState('');
  const [telephone, setTelephone] = useState('');
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [modal, setModal] = useState<'' | 'budget' | 'ai_key' | 'country' | 'currency'>('');
  const [budgetDraft, setBudgetDraft] = useState('');
  const [keyDraft, setKeyDraft] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const country = useMemo(() => VAT_COUNTRIES.find((c) => c.code === countryCode) || VAT_COUNTRIES.find((c) => c.code === 'CG')!, [countryCode]);
  const currencyInfo = useMemo(() => getCurrencyInfo(currency), [currency]);
  const initials = (name || user?.name || 'Utilisateur')
    .split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2) || 'U';

  const refreshLocal = useCallback(() => {
    const s = getSettings();
    setBudget(Number(s.monthlyBudget) || 0);
    setCountryCode(getStoredCountryCode());
    setCurrency(getStoredCurrency());
    setApiKey(getStoredApiKey());
    setAnalyticsEnabled(s.analyticsEnabled === true);
    setShareContext(s.aiFinancialContextEnabled === true);
    setIntelSimple(s.intelSimpleActionsEnabled === true);
    setIntelSensitive(s.intelSensitiveActionsEnabled === true);
    setNotifsEnabled(s.notifsEnabled !== false);
    setAutoHide(storage.get('auto_hide') === 'true' || s.hideAmounts === true);
    setShowBusinessBalance(s.showBusinessBalance === true);
    setPinEnabled(securityService.isPinEnabled());
  }, []);

  useEffect(() => {
    refreshLocal();
    const unsub = syncService.subscribe(setSyncState);
    window.addEventListener('trivida-privacy', refreshLocal);
    window.addEventListener('storage', refreshLocal);
    return () => {
      unsub();
      window.removeEventListener('trivida-privacy', refreshLocal);
      window.removeEventListener('storage', refreshLocal);
    };
  }, [refreshLocal]);

  // Préférences du compte : même route et mêmes clés que le mobile (GET /intel/preferences).
  useEffect(() => {
    if (!isAuthenticated) { setApiKeyLoaded(true); return; }
    let active = true;
    fetchPreferences().then((prefs) => {
      if (!active) return;
      applyServerPreferences(prefs);
      setBadges(prefs?.badges || []);
      refreshLocal();
      setApiKeyLoaded(true);
    });
    return () => { active = false; };
  }, [isAuthenticated, refreshLocal]);

  const flash = (message: string) => {
    setError('');
    setNotice(message);
    setTimeout(() => setNotice(''), 4000);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseFloat(budgetDraft.replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) return setError('Entrez un montant supérieur à zéro.');
    saveSettings({ monthlyBudget: value });
    setBudget(value);
    setModal('');
    setError('');
    flash('Budget mensuel enregistré.');
    if (isAuthenticated) await pushPreferences({ monthlyBudget: value });
  };

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = keyDraft.trim();
    if (trimmed.length > 500) return setError('Clé trop longue (500 caractères maximum).');
    if (trimmed) storage.set('api_key', trimmed); else storage.remove('api_key');
    setApiKey(trimmed);
    saveSettings({});
    setError('');
    if (isAuthenticated) {
      const result = await pushPreferences({ apiKey: trimmed });
      if (!result) { setError('Clé enregistrée sur cet appareil, mais le serveur n’a pas confirmé (hors ligne ?).'); return; }
    }
    setModal('');
    flash(trimmed ? 'Clé API enregistrée sur votre compte.' : 'Clé API supprimée.');
  };

  const handleEditProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Le nom est obligatoire');
    setBusy(true);
    const res = await updateProfile({ name: name.trim(), telephone: telephone.trim() });
    setBusy(false);
    if (res.success) { setEditOpen(false); setError(''); flash('Profil mis à jour avec succès'); }
    else setError(res.error || 'Erreur');
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) return setError('Veuillez remplir tous les champs');
    if (newPassword.length < 6) return setError('Le mot de passe doit contenir au moins 6 caractères');
    if (newPassword !== confirmPassword) return setError('Les mots de passe ne correspondent pas');
    setBusy(true);
    const res = await changePassword(currentPassword, newPassword);
    setBusy(false);
    if (res.success) {
      setPwdOpen(false); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setError('');
      flash('Mot de passe modifié.');
    } else setError(res.error || 'Erreur');
  };

  const handleLogout = async () => {
    await logout();
  };

  const handleResetData = () => {
    if (!window.confirm('Réinitialiser les données de cet appareil ? Les données déjà synchronisées restent sur votre compte.')) return;
    clearCollections();
    window.location.reload();
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Supprimer définitivement votre compte et toutes vos données ? Cette action est irréversible.')) return;
    setBusy(true);
    try {
      await authApi.deleteAccount();
      await sessionRequest('clear').catch(() => null);
      clearCollections();
      storage.remove(TOKEN_KEYS.ACCESS);
      storage.remove(TOKEN_KEYS.REFRESH);
      storage.remove(TOKEN_KEYS.USER);
      storage.remove('guest_mode');
      router.replace('/login');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de supprimer le compte');
    } finally {
      setBusy(false);
    }
  };

  const toggleSetting = (key: keyof ReturnType<typeof getSettings>, value: boolean) => {
    const privacy = privacyKeys.find(name => name === key);
    if (privacy && isAuthenticated) {
      void setPrivacy(privacy, value).then(ok => {
        if (!ok) setError('Préférence locale enregistrée. Synchronisation en attente.');
      });
      return;
    }
    saveSettings({ [key]: value });
  };

  const pickCountry = async (code: string) => {
    setStoredCountry(code);
    const nextCountry = VAT_COUNTRIES.find((c) => c.code === code);
    const nextCurrency = nextCountry?.currency || currency;
    setCountryCode(code);
    setCurrency(nextCurrency);
    setModal('');
    if (isAuthenticated) await pushPreferences({ country: code, currency: nextCurrency });
    if (code === 'OTHER') flash('Choisissez maintenant votre devise.');
  };

  const pickCurrency = async (code: string) => {
    setStoredCurrency(code);
    setCurrency(code);
    setModal('');
    if (isAuthenticated) await pushPreferences({ currency: code });
  };

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      if (navigator.share) await navigator.share({ title: 'Trivida', url });
      else { await navigator.clipboard.writeText(url); flash('Lien copié.'); }
    } catch { /* annulé */ }
  };

  const syncLabel = syncState.syncing
    ? 'Mise à jour en cours'
    : syncState.rejected > 0
      ? 'Tout n’est pas bien parti'
      : syncState.pending > 0
        ? 'Pas encore envoyé'
        : syncState.lastSyncAt
          ? 'Tout est à jour'
          : 'Jamais mis en ligne';

  const row = (icon: React.ReactNode, title: string, description: string | undefined, right?: React.ReactNode, onClick?: () => void, extra?: Record<string, unknown>, danger = false) => {
    const content = (
      <>
        <div
          className="cat-icon"
          style={{
            background: danger ? 'var(--error-container)' : 'var(--primary-container)',
            color: danger ? 'var(--on-error-container)' : 'var(--primary)',
          }}
        >
          {icon}
        </div>
        <div className="flex-1 set-row-body">
          <strong>{title}</strong>
          {description && <div className="small muted">{description}</div>}
        </div>
        {right}
      </>
    );
    if (onClick) {
      return (
        <button type="button" className="list-item settings-row" onClick={onClick} {...extra}>
          {content}
        </button>
      );
    }
    return <div className="list-item settings-row" {...extra}>{content}</div>;
  };

  return (
    <div className="set-page">
      <PageHeader
        title="Paramètres"
        subtitle="Gérez votre profil, thème, devise et compte"
      />

      {notice && <NoticeBox>{notice}</NoticeBox>}
      <ErrorBox message={error} />

      {/* ── Carte Profil (ModernProfileCard du mobile) ── */}
      <div className="profile-card">
        <div className="profile-glow" aria-hidden="true" />
        <div className="profile-top">
          <span className="profile-elite"><span className="profile-elite-dot" /> {isGuest ? 'Invité' : displayPlan(user)}</span>
          {!isGuest && (
            <button type="button" className="profile-edit" onClick={() => { setName(user?.name || ''); setTelephone(user?.telephone || ''); setError(''); setEditOpen(true); }}>
              Modifier
            </button>
          )}
        </div>
        <div className="profile-middle">
          <div className="profile-avatar">{initials}</div>
          <div className="flex-1" style={{ minWidth: 0 }}>
            <div className="profile-greeting">{greeting()}</div>
            <div className="profile-name">{isGuest ? 'Mode invité' : (user?.name || 'Utilisateur')}</div>
            <div className="profile-member"><span className="profile-member-dot" />Membre Trivida</div>
          </div>
        </div>
        <div className="profile-separator" />
        <div className="profile-stats">
          <div><strong>{compact(budget)}</strong><span>Budget / mois</span></div>
          <div><strong>{currencyInfo.symbol}</strong><span>Devise</span></div>
          <div><strong>Actif</strong><span>Statut</span></div>
        </div>
      </div>

      {/* ── MES BADGES ── */}
      <section>
        <div className="settings-section-title">MES BADGES</div>
        <Card>
          <div className="row-between">
            <div className="row" style={{ gap: 10 }}>
              <div className="cat-icon" style={{ background: 'rgba(242,201,76,0.18)', color: '#C79A1A' }}><Award size={18} /></div>
              <div>
                <strong>TON PROFIL BADGES</strong>
                <div className="small muted">
                  {badges.length > 0 ? `${badges.length} badge${badges.length > 1 ? 's' : ''} débloqué${badges.length > 1 ? 's' : ''} sur votre compte` : 'Aucun badge synchronisé pour ce compte'}
                </div>
              </div>
            </div>
            <Badge variant={badges.length > 0 ? 'success' : 'default'}>{badges.length} débloqué{badges.length > 1 ? 's' : ''}</Badge>
          </div>
        </Card>
      </section>

      {/* ── TON COMPTE ── */}
      <section>
        <div className="settings-section-title">TON COMPTE</div>
        <Card>
          {row(isAuthenticated ? <UserCheck size={18} /> : <User size={18} />,
            isAuthenticated ? 'Compte Connecté' : 'Mode Invité',
            isAuthenticated ? user?.email : 'Données uniquement sur cet appareil')}
          <div className="divider" />
          {isAuthenticated ? (
            row(<Lock size={18} />, 'Changer le mot de passe', 'Modifier votre mot de passe actuel',
              <ChevronRight size={18} className="muted" />, () => { setError(''); setPwdOpen(true); })
          ) : (
            <>
              {row(<KeyRound size={18} />, 'Se connecter', undefined, <ChevronRight size={18} className="muted" />, () => router.push('/login'))}
              <div className="divider" />
              {row(<Plus size={18} />, 'Créer un compte', undefined, <ChevronRight size={18} className="muted" />, () => router.push('/register'))}
            </>
          )}
        </Card>
      </section>

      {/* ── LÉGAL ── */}
      <section>
        <div className="settings-section-title">LÉGAL</div>
        <Card>
          <Link href="/privacy" className="list-item settings-row">
            <div className="cat-icon set-row-icon"><ShieldCheck size={18} /></div>
            <div className="flex-1">
              <strong>Politique de confidentialité</strong>
              <div className="small muted">Comment vos données sont collectées et utilisées</div>
            </div>
            <ChevronRight size={18} className="muted" />
          </Link>
        </Card>
      </section>

      {/* ── SYNCHRONISATION ── */}
      {isAuthenticated && (
        <section>
          <div className="settings-section-title">SYNCHRONISATION</div>
          <Card>
            {row(<RefreshCw size={18} />, syncLabel,
              syncState.pending > 0 ? `${syncState.pending} élément(s) attendent d’être mis en ligne` : syncState.lastSyncAt ? `Dernière mise à jour ${new Date(syncState.lastSyncAt).toLocaleString('fr-FR')}` : 'Lancez la synchronisation pour envoyer vos données',
              <button type="button" className="btn btn-sm btn-outline" onClick={() => syncService.sync()} disabled={syncState.syncing}>
                {syncState.syncing ? '…' : 'Actualiser'}
              </button>)}
            <div className="divider" />
            <Link href="/sync" className="list-item settings-row">
              <div className="cat-icon set-row-icon"><Eye size={18} /></div>
              <div className="flex-1"><strong>Voir les données en attente</strong></div>
              <ChevronRight size={18} className="muted" />
            </Link>
          </Card>
        </section>
      )}

      {/* ── APPLICATION ── */}
      <section>
        <div className="settings-section-title">APPLICATION</div>
        <Card>
          <div data-tour="settings_theme">
            {row(isDark ? <Moon size={18} /> : <Sun size={18} />, 'Mode Sombre', 'Basculer vers le thème sombre', switchBtn(isDark, toggleTheme, 'Mode sombre'))}
          </div>
          <div className="divider" />
          {row(<Earth size={18} />, 'Pays', `${country.flag} ${country.name} — TVA ${country.rate} %${country.totalRate ? ` · ${country.totalRate} % avec centimes` : ''}`,
            <ChevronRight size={18} className="muted" />, () => setModal('country'), { 'data-testid': 'settings-country' })}
          <div className="divider" />
          <div data-tour="settings_currency">
            {row(<Globe size={18} />, 'Devise', currencyInfo.label, <ChevronRight size={18} className="muted" />, () => setModal('currency'), { 'data-testid': 'settings-currency' })}
          </div>
          <div className="divider" />
          {row(<Wallet size={18} />, 'Budget Mensuel', `${(budget || 0).toLocaleString('fr-FR')} ${currencyInfo.symbol}`,
            <ChevronRight size={18} className="muted" />, () => { setBudgetDraft(String(budget || '')); setError(''); setModal('budget'); })}
          <div className="divider" />
          {row(<Calculator size={18} />, 'Calculatrice intelligente', 'Calculs, TVA du pays choisi et conversion de devises',
            <ChevronRight size={18} className="muted" />, () => router.push('/calculator'))}
          <div className="divider" />
          {row(<EyeOff size={18} />, 'Masquer les montants au démarrage', 'Confidentiel : vos montants restent cachés tant que vous ne les affichez pas',
            switchBtn(autoHide, () => {
              const next = !autoHide;
              setAutoHide(next);
              storage.set('auto_hide', next ? 'true' : 'false');
              saveSettings({ hideAmounts: next });
            }, 'Masquer les montants au démarrage'))}
          <div className="divider" />
          {row(<Briefcase size={18} />, 'Afficher Solde Business', 'Afficher le solde Business dans le Dashboard',
            switchBtn(showBusinessBalance, () => {
              const next = !showBusinessBalance;
              setShowBusinessBalance(next);
              toggleSetting('showBusinessBalance', next);
            }, 'Afficher Solde Business'))}
          <div className="divider" />
          <div data-tour="settings_security">
            {row(<Fingerprint size={18} />, 'Verrouillage de l’appareil', 'Sécuriser l’accès (code PIN Trivida sur le web)',
              <ChevronRight size={18} className="muted" />, () => router.push('/settings/pin'))}
          </div>
          <div className="divider" />
          {row(<KeyRound size={18} />, pinEnabled ? 'Modifier le code PIN Trivida' : 'Activer un code PIN Trivida',
            pinEnabled ? 'Verrouillage après 5 minutes sans activité' : 'Verrouillage indépendant de l’appareil (4 à 6 chiffres)',
            <ChevronRight size={18} className="muted" />, () => router.push('/settings/pin'))}
        </Card>
      </section>

      {isAuthenticated && <DeviceSessions />}

      {/* ── CONFIDENTIALITÉ ET DONNÉES ── */}
      <section>
        <div className="settings-section-title">CONFIDENTIALITÉ ET DONNÉES</div>
        <Card>
          {row(analyticsEnabled ? <ChartColumn size={18} /> : <EyeOff size={18} />, 'Envoyer les statistiques d’utilisation',
            analyticsEnabled ? 'Activé — Trivida compte les ouvertures par onglet, sans contenu financier.' : 'Arrêté — aucune statistique d’utilisation n’est envoyée.',
            switchBtn(analyticsEnabled, () => {
              const next = !analyticsEnabled;
              setAnalyticsEnabled(next);
              toggleSetting('analyticsEnabled', next);
            }, 'Envoyer les statistiques d’utilisation'))}
          <div className="settings-info-box">
            <strong>Ce qui est envoyé maintenant</strong>
            <p>{analyticsEnabled ? 'Un compteur d’ouvertures est associé au compte.' : 'Aucune statistique d’usage n’est envoyée.'}</p>
            <p>Ce choix est indépendant des autorisations Intel. Même avec les statistiques arrêtées, le texte de ta question est envoyé au chat IA pour qu’il puisse répondre. Les autorisations de consultation et d’action se règlent dans la section « Autorisations Intel » ci-dessous.</p>
          </div>
        </Card>
      </section>

      {/* ── ABONNEMENT ── */}
      <section>
        <div className="settings-section-title">ABONNEMENT</div>
        <Card>
          <Link href="/subscription" className="list-item settings-row">
            <div className="cat-icon set-row-icon"><CreditCard size={18} /></div>
            <div className="flex-1">
              <strong>Abonnement &amp; plan</strong>
              <div className="small muted">Choisir Premium ou Business et payer via SenePay</div>
            </div>
            <ChevronRight size={18} className="muted" />
          </Link>
        </Card>
      </section>

      <section>
        <div className="settings-section-title">MES NOTES ET RAPPELS</div>
        <Card>
          <Link href="/notes" className="list-item settings-row">
            <div className="cat-icon set-row-icon"><FileText size={18} /></div>
            <div className="flex-1">
              <strong>Notes et rappels</strong>
              <div className="small muted">Voir les notes et les rappels créés avec Trivida Intel</div>
            </div>
            <ChevronRight size={18} className="muted" />
          </Link>
        </Card>
      </section>

      {/* ── AUTORISATIONS INTEL ── */}
      <section>
        <div className="settings-section-title">AUTORISATIONS INTEL</div>
        <Card>
          {row(<Sparkles size={18} />, 'Consulter et analyser mes finances',
            shareContext ? 'Autorisé — le chat reçoit un résumé et des montants en tranches.' : 'Désactivé — le chat ne consulte pas tes chiffres.',
            switchBtn(shareContext, () => {
              const next = !shareContext;
              setShareContext(next);
              toggleSetting('aiFinancialContextEnabled', next);
            }, 'Consulter et analyser mes finances'))}
          <div className="divider" />
          {row(<Target size={18} />, 'Exécuter directement les actions simples',
            intelSimple ? 'Autorisé — Intel peut créer un objectif, une note ou un rappel après ta demande.' : 'Désactivé — Intel montre les détails et attend ta confirmation.',
            switchBtn(intelSimple, () => {
              const next = !intelSimple;
              setIntelSimple(next);
              toggleSetting('intelSimpleActionsEnabled', next);
            }, 'Exécuter directement les actions simples'))}
          <div className="divider" />
          {row(<Shield size={18} />, 'Autoriser les actions financières sensibles',
            intelSensitive ? 'Autorisé — avec confirmation explicite obligatoire avant chaque exécution.' : 'Désactivé — contributions, retraits, budgets, transactions, dettes et remboursements bloqués.',
            switchBtn(intelSensitive, () => {
              const next = !intelSensitive;
              setIntelSensitive(next);
              toggleSetting('intelSensitiveActionsEnabled', next);
            }, 'Autoriser les actions financières sensibles'))}
          <div className="settings-info-box">
            <p>Trois niveaux séparés : consultation (lecture seule), actions simples (création d’objectif, de note ou de rappel) et actions financières sensibles (argent, modifications, archivage). Les actions sensibles demandent toujours une confirmation explicite, même quand ce réglage est activé.</p>
          </div>
        </Card>
      </section>

      <section>
        <div className="settings-section-title">RAPPELS SUR CET APPAREIL</div>
        <Card>
          {row(<Bell size={18} />, 'Recevoir les rappels Trivida',
            notifsEnabled ? 'Activés — jusqu’à 4 rappels par jour, sur cet appareil.' : 'Désactivés — aucun rappel programmé.',
            switchBtn(notifsEnabled, () => {
              const next = !notifsEnabled;
              setNotifsEnabled(next);
              toggleSetting('notifsEnabled', next);
            }, 'Recevoir les rappels Trivida'))}
          {notifsEnabled && (
            <div className="settings-info-box">
              <strong>À QUEL MOMENT ?</strong>
              <p>8 h — Choisir ton objectif du jour<br />13 h — Penser à noter tes opérations<br />20 h — Faire le point sur la journée<br />22 h — Voir le résumé du jour</p>
              <p>Les rappels programmés sur téléphone ne sont pas encore disponibles sur le site web.</p>
            </div>
          )}
        </Card>
      </section>

      {/* ── INTEL ── */}
      <section>
        <div className="settings-section-title">MON PROFIL INTEL</div>
        <Card>
          {row(<Target size={18} />, 'Mon objectif principal', 'Disponible dans l’application mobile', <Badge>Mobile</Badge>)}
          <div className="divider" />
          {row(<Wallet size={18} />, 'Objectif d’épargne mensuel', 'À définir dans l’application mobile', <Badge>Mobile</Badge>)}
          <div className="divider" />
          {row(<User size={18} />, 'Modifier mon profil Intel', 'Disponible dans l’application mobile', <Badge>Mobile</Badge>)}
        </Card>
      </section>

      {/* ── IA ── */}
      <section>
        <div className="settings-section-title">IA</div>
        <Card data-testid="ai-section">
          {row(<ChartColumn size={18} />, 'Requêtes IA aujourd’hui',
            apiKey ? 'Illimité — clé personnelle active' : '5 requêtes IA gratuites par jour, réinitialisées à minuit')}
          <div className="divider" />
          <div data-testid="ai-key-row">
            {row(<KeyRound size={18} />, 'Clé API FreeLLM personnelle',
              apiKey ? '••••••••••••••••  (active)' : 'Non configurée — 5 req/jour par défaut',
              <ChevronRight size={18} className="muted" />, () => { setKeyDraft(apiKey); setShowKey(false); setError(''); setModal('ai_key'); })}
          </div>
          <div className="settings-info-box">
            <p>Sans clé personnelle : vous avez <strong>5 requêtes IA gratuites par jour</strong>, réinitialisées à minuit.</p>
            <p>Pour des requêtes illimitées, ajoutez votre propre clé FreeLLM. Contactez-nous dans À propos pour être guidé. La clé suit votre compte et reste chiffrée côté serveur.</p>
          </div>
        </Card>
      </section>

      {/* ── À PROPOS / AIDE ── */}
      <section>
        <div className="settings-section-title">À PROPOS ET AIDE</div>
        <Card>
          <Link href="/about" className="list-item settings-row">
            <div className="cat-icon set-row-icon"><Rocket size={18} /></div>
            <div className="flex-1"><strong>À propos de Trivida</strong></div>
            <ChevronRight size={18} className="muted" />
          </Link>
          <div className="divider" />
          <Link href="/guide" className="list-item settings-row">
            <div className="cat-icon set-row-icon"><Compass size={18} /></div>
            <div className="flex-1"><strong>Guide complet de l’application</strong></div>
            <ChevronRight size={18} className="muted" />
          </Link>
          <div className="divider" />
          {row(<RotateCcw size={18} />, 'Rejouer le tutoriel', 'Revoir tout le parcours guidé, écran par écran', <ChevronRight size={18} className="muted" />, () => replayTour())}
          <div className="divider" />
          {row(<PlayCircle size={18} />, 'Revoir le tutoriel de cet écran', undefined, <ChevronRight size={18} className="muted" />, () => startScreenTour('/settings'))}
          <div className="divider" />
          <Link href="/business/team" className="list-item settings-row">
            <div className="cat-icon set-row-icon"><Mail size={18} /></div>
            <div className="flex-1"><strong>Mes invitations</strong><div className="small muted">Invitations d’équipe Business reçues</div></div>
            <ChevronRight size={18} className="muted" />
          </Link>
          <div className="divider" />
          {row(<Users size={18} />, 'Parrainer un ami', 'Disponible dans l’application mobile', <Badge>Mobile</Badge>)}
          <div className="divider" />
          {row(<Share2 size={18} />, 'Partager l’application', 'Invitez vos proches avec le lien', <ChevronRight size={18} className="muted" />, handleShare)}
        </Card>
      </section>

      {/* ── DANGER ── */}
      <section>
        <div className="settings-section-title" style={{ color: 'var(--error)' }}>ACTIONS IRRÉVERSIBLES</div>
        <Card>
          {row(<Trash2 size={18} />, 'Réinitialiser les données', undefined, undefined, handleResetData, undefined, true)}
          <div className="divider" />
          {row(<LogOut size={18} />, isGuest ? 'Quitter le mode invité' : 'Se déconnecter', undefined, undefined, handleLogout)}
          {!isGuest && (
            <>
              <div className="divider" />
              {row(<UserMinus size={18} />, 'Supprimer mon compte', 'Suppression définitive du compte et des données', undefined, handleDeleteAccount, undefined, true)}
            </>
          )}
        </Card>
      </section>

      {/* ── Modales ── */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Modifier le profil">
        <ErrorBox message={error} />
        <form onSubmit={handleEditProfile}>
          <Field label="Nom complet">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Téléphone">
            <input className="input" type="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-block" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </form>
      </Modal>

      <Modal open={pwdOpen} onClose={() => setPwdOpen(false)} title="Changer le mot de passe">
        <ErrorBox message={error} />
        <form onSubmit={handlePassword}>
          <Field label="Mot de passe actuel">
            <input className="input" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </Field>
          <Field label="Nouveau mot de passe">
            <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </Field>
          <Field label="Confirmer le nouveau mot de passe">
            <input className="input" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </Field>
          <button type="submit" className="btn btn-block" disabled={busy}>{busy ? 'Modification…' : 'Modifier'}</button>
        </form>
      </Modal>

      <Modal open={modal === 'budget'} onClose={() => setModal('')} title="Budget Mensuel">
        <p className="small muted" style={{ marginBottom: 10 }}>Configuration Trivida Elite</p>
        <ErrorBox message={error} />
        <form onSubmit={handleSaveBudget}>
          <Field label={`OBJECTIF MENSUEL (${currencyInfo.symbol})`}>
            <input className="input" inputMode="decimal" placeholder="300000" value={budgetDraft} onChange={(e) => setBudgetDraft(e.target.value)} autoFocus />
          </Field>
          <button type="submit" className="btn btn-block">Enregistrer</button>
        </form>
      </Modal>

      <Modal open={modal === 'ai_key'} onClose={() => setModal('')} title="Clé IA (FreeLLM)">
        <p className="small muted" style={{ marginBottom: 10 }}>Optionnelle — le backend utilise sa propre clé par défaut</p>
        <ErrorBox message={error} />
        <form onSubmit={handleSaveKey}>
          <Field label="CLÉ API FREELLM">
            <div className="input-wrap">
              <input
                className="input"
                type={showKey ? 'text' : 'password'}
                placeholder="sk-freellm-..."
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                autoFocus
              />
              <button type="button" className="icon-suffix" onClick={() => setShowKey((v) => !v)} aria-label={showKey ? 'Masquer la clé' : 'Afficher la clé'}>
                {showKey ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </Field>
          <div className="row" style={{ gap: 8 }}>
            <button type="submit" className="btn btn-block">Enregistrer</button>
            {apiKey && (
              <button type="button" className="btn btn-outline" onClick={() => { setKeyDraft(''); }}>
                Effacer
              </button>
            )}
          </div>
        </form>
      </Modal>

      <Modal open={modal === 'country'} onClose={() => setModal('')} title="Choisir le pays">
        <p className="small muted" style={{ marginBottom: 8 }}>La TVA et la devise de l&apos;application s&apos;adaptent à ce choix.</p>
        <div className="settings-option-list">
          {VAT_COUNTRIES.map((c) => (
            <button key={c.code} type="button" className={`settings-option ${countryCode === c.code ? 'active' : ''}`} onClick={() => pickCountry(c.code)}>
              <span className="flex-1">{c.flag} {c.name}<span className="small muted"> · TVA {c.rate} %{c.currency ? ` · ${c.currency}` : ''}</span></span>
              {countryCode === c.code && <Check size={16} />}
            </button>
          ))}
        </div>
      </Modal>

      <Modal open={modal === 'currency'} onClose={() => setModal('')} title="Choisir la devise">
        <p className="small muted" style={{ marginBottom: 8 }}>Sélectionnez votre devise préférée</p>
        <div className="settings-option-list">
          {CURRENCIES.map((c) => (
            <button key={c.code} type="button" className={`settings-option ${currency === c.code ? 'active' : ''}`} onClick={() => pickCurrency(c.code)}>
              <span className="flex-1">{c.label}</span>
              {currency === c.code && <Check size={16} />}
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
