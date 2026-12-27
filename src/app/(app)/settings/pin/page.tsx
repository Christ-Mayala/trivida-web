'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, KeyRound, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { ErrorBox, Field, NoticeBox, PageHeader } from '@/components/ui';
import { generateRecoveryCode, lockedMessage, securityService } from '@/lib/security';

export default function PinSetupPage() {
  const [loading, setLoading] = useState(true);
  const [isPinEnabled, setIsPinEnabled] = useState(false);
  const [mode, setMode] = useState<'set' | 'change' | 'remove'>('set');
  const [step, setStep] = useState(1);
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);

  useEffect(() => {
    const enabled = securityService.isPinEnabled();
    setIsPinEnabled(enabled);
    setMode(enabled ? 'change' : 'set');
    setLoading(false);
  }, []);

  const resetInputs = () => { setPin1(''); setPin2(''); setError(''); };
  const switchMode = (m: 'set' | 'change' | 'remove') => { setMode(m); setStep(1); resetInputs(); setNotice(''); };
  const digits = (v: string) => v.replace(/[^0-9]/g, '').slice(0, 6);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const code = pin1.trim();
    if (!/^\d{4,6}$/.test(code)) return setError('Le code doit contenir 4 à 6 chiffres.');

    if (mode === 'remove') {
      const res = await securityService.verifyPinGuarded(code);
      if (res.locked) return setError(lockedMessage(res.remaining || 0));
      if (!res.ok) return setError('Code incorrect.');
      setBusy(true);
      securityService.removePin();
      setBusy(false);
      setIsPinEnabled(false);
      setMode('set');
      resetInputs();
      setNotice('Code PIN supprimé. Le verrouillage par code PIN est désactivé.');
      return;
    }

    if (mode === 'change' && step === 1) {
      const res = await securityService.verifyPinGuarded(code);
      if (res.locked) return setError(lockedMessage(res.remaining || 0));
      if (!res.ok) return setError('Code incorrect.');
      setStep(2);
      resetInputs();
      return;
    }

    if (code !== pin2.trim()) return setError('Les deux codes ne correspondent pas.');

    setBusy(true);
    try {
      await securityService.setPin(code);
      const recovery = generateRecoveryCode();
      await securityService.setRecoveryCode(recovery);
      setRecoveryCode(recovery);
      setIsPinEnabled(true);
      resetInputs();
      setNotice('');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return null;

  return (
    <div className="pin-page">
      <PageHeader
        title={isPinEnabled ? 'Modifier le code PIN Trivida' : 'Activer un code PIN Trivida'}
        subtitle="Verrouillez l'application à l'ouverture avec un code à 4 à 6 chiffres"
        action={<Link href="/settings" className="btn btn-ghost btn-sm"><ArrowLeft size={14} /> Retour</Link>}
      />

      {recoveryCode ? (
        <div className="card pin-card pin-recovery-card">
          <div className="pin-card-head">
            <span className="pin-card-icon is-recovery" aria-hidden="true"><KeyRound size={18} /></span>
            <div>
              <strong>Code de récupération</strong>
              <span>À conserver en lieu sûr</span>
            </div>
          </div>
          <NoticeBox>
            <strong>Code de récupération (affiché une seule fois)</strong>
            <div className="pin-recovery-code">{recoveryCode}</div>
            <div className="small">
              Notez ce code. Il permet de réinitialiser le PIN si vous l&apos;oubliez. Il ne sera plus affiché.
            </div>
            <button className="btn btn-sm" style={{ marginTop: 12 }} onClick={() => setRecoveryCode(null)}>J&apos;ai noté le code</button>
          </NoticeBox>
        </div>
      ) : (
        <div className="card pin-card">
          <div className="pin-card-head">
            <span className="pin-card-icon" aria-hidden="true"><KeyRound size={18} /></span>
            <div>
              <strong>{mode === 'remove' ? 'Supprimer le code PIN' : mode === 'change' ? 'Modifier le code PIN' : 'Choisir un code PIN'}</strong>
              <span>
                {mode === 'remove'
                  ? 'Entre ton code actuel pour désactiver le verrouillage.'
                  : mode === 'change' && step === 1
                    ? 'Entre ton code actuel pour continuer.'
                    : '4 à 6 chiffres, faciles à retenir pour toi.'}
              </span>
            </div>
            {mode !== 'remove' && (
              <div className="pin-steps" aria-hidden="true">
                <span className={`pin-step-dot ${mode === 'set' || step === 1 ? 'is-active' : 'is-done'}`}>1</span>
                <span className="pin-step-line" />
                <span className={`pin-step-dot ${mode === 'change' && step === 2 ? 'is-active' : ''}`}>2</span>
              </div>
            )}
          </div>

          {isPinEnabled && (
            <div className="chip-row pin-mode-row">
              <button type="button" className={`chip ${mode === 'change' ? 'active' : ''}`} onClick={() => switchMode('change')}>Modifier</button>
              <button type="button" className={`chip ${mode === 'remove' ? 'active' : ''}`} onClick={() => switchMode('remove')}>Supprimer</button>
            </div>
          )}
          <ErrorBox message={error} />
          {notice && <NoticeBox>{notice}</NoticeBox>}
          <form onSubmit={handleSubmit}>
            {mode === 'change' && step === 1 && (
              <Field label="Code actuel">
                <input className="input pin-input" inputMode="numeric" type="password" maxLength={6} value={pin1} onChange={(e) => setPin1(digits(e.target.value))} placeholder="••••" />
              </Field>
            )}
            {mode === 'remove' && (
              <Field label="Code actuel">
                <input className="input pin-input" inputMode="numeric" type="password" maxLength={6} value={pin1} onChange={(e) => setPin1(digits(e.target.value))} placeholder="••••" />
              </Field>
            )}
            {mode !== 'remove' && (mode === 'set' || step === 2) && (
              <>
                <Field label={mode === 'change' ? 'Nouveau code (4 à 6 chiffres)' : 'Nouveau code (4 à 6 chiffres)'}>
                  <input className="input pin-input" inputMode="numeric" type="password" maxLength={6} value={pin1} onChange={(e) => setPin1(digits(e.target.value))} placeholder="••••" />
                </Field>
                <Field label="Confirmer le nouveau code">
                  <input className="input pin-input" inputMode="numeric" type="password" maxLength={6} value={pin2} onChange={(e) => setPin2(digits(e.target.value))} placeholder="••••" />
                </Field>
              </>
            )}
            <button type="submit" className="btn btn-block pin-submit" disabled={busy}>
              {mode === 'remove' ? <><Trash2 size={15} /> Supprimer le code PIN</> : mode === 'change' && step === 1 ? <><ShieldCheck size={15} /> Valider le code actuel</> : <><KeyRound size={15} /> Enregistrer le code PIN</>}
            </button>
          </form>
        </div>
      )}

      <div className="pin-info">
        <span className="pin-info-icon" aria-hidden="true"><Lock size={16} /></span>
        <p>
          Le code PIN est stocké sous forme hachée sur cet appareil. Après 3 codes incorrects, la saisie est bloquée
          30 secondes ; après 5 erreurs, 5 minutes. Sur le web, le verrouillage protège l&apos;accès à l&apos;interface
          sur cet appareil ; il ne remplace pas la sécurité de votre ordinateur.
        </p>
      </div>
    </div>
  );
}
