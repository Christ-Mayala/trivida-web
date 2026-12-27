'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Calculator, Delete, History, Percent, RefreshCw } from 'lucide-react';
import { Card, PageHeader } from '@/components/ui';
import {
  CURRENCIES,
  getCurrencyInfo,
  getDefaultVatRate,
  getStoredCountryCode,
  getVatCountry,
  getVatRatesForCountry,
} from '@/lib/preferences';

type Mode = 'basic' | 'tva' | 'currency';

const PEGGED_EUR_RATES: Record<string, number> = { XAF: 655.957, XOF: 655.957 };
const DEFAULT_EXCHANGE_RATES: Record<string, number> = { EUR: 1, USD: 1.09, XAF: 655.957, XOF: 655.957, CDF: 2850 };
const MAX_DIGITS = 15;

const normalizeRates = (rates: Record<string, unknown>) => {
  const out: Record<string, number> = {};
  Object.keys(rates || {}).forEach((code) => {
    const value = Number(rates[code]);
    if (/^[A-Za-z]{3}$/.test(code) && Number.isFinite(value) && value > 0) out[code.toUpperCase()] = value;
  });
  return out;
};

const formatCalc = (value: number, decimals = 2, symbol = '') => {
  if (!Number.isFinite(value)) return symbol ? `— ${symbol}` : '—';
  const parts = Math.abs(value).toFixed(decimals).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${value < 0 ? '-' : ''}${parts.join('.')}${symbol ? ` ${symbol}` : ''}`;
};

export default function CalculatorPage() {
  const [mode, setMode] = useState<Mode>('basic');
  const [countryCode, setCountryCode] = useState('CG');
  const [currencySymbol, setCurrencySymbol] = useState('XAF');

  useEffect(() => {
    setCountryCode(getStoredCountryCode());
    setCurrencySymbol(getCurrencyInfo().symbol);
  }, []);

  // ── Basique ──
  const [display, setDisplay] = useState('0');
  const [prevValue, setPrevValue] = useState<number | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [expression, setExpression] = useState('');
  const [history, setHistory] = useState<{ expr: string; result: string }[]>([]);
  const [showHist, setShowHist] = useState(false);
  const [justDone, setJustDone] = useState(false);

  const SYM: Record<string, string> = { '/': '÷', '*': '×', '-': '−', '+': '+' };

  const inputDigit = useCallback((digit: string) => {
    setDisplay((prev) => {
      if (waiting || justDone) return digit;
      if (prev === '0') return digit;
      if (prev.replace(/[^0-9]/g, '').length >= MAX_DIGITS) return prev;
      return prev + digit;
    });
    setWaiting(false);
    setJustDone(false);
  }, [waiting, justDone]);

  const inputDot = useCallback(() => {
    setDisplay((prev) => {
      if (waiting || justDone) return '0.';
      return prev.includes('.') ? prev : prev + '.';
    });
    setWaiting(false);
    setJustDone(false);
  }, [waiting, justDone]);

  const clear = useCallback(() => {
    setDisplay('0'); setPrevValue(null); setOperator(null); setWaiting(false); setExpression(''); setJustDone(false);
  }, []);

  const backspace = useCallback(() => {
    setDisplay((d) => (d.length > 1 ? d.slice(0, -1) : '0'));
  }, []);

  const toggleSign = useCallback(() => {
    setDisplay((d) => (d === '0' ? d : d.startsWith('-') ? d.slice(1) : `-${d}`));
  }, []);

  const percent = useCallback(() => {
    setDisplay((d) => String(parseFloat(d) / 100));
  }, []);

  const compute = (a: number, b: number, op: string) => {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b === 0 ? NaN : a / b;
      default: return b;
    }
  };

  const calculate = useCallback((nextOp: string | null) => {
    const current = parseFloat(display) || 0;
    if (prevValue !== null && operator && !waiting) {
      const result = compute(prevValue, current, operator);
      if (!Number.isFinite(result)) { setDisplay('Erreur'); setPrevValue(null); setOperator(null); setWaiting(true); return; }
      const rounded = Math.round(result * 1e10) / 1e10;
      const row = { expr: `${prevValue} ${SYM[operator]} ${current} =`, result: String(rounded) };
      if (nextOp === null) setHistory((h) => [row, ...h].slice(0, 30));
      setDisplay(String(rounded));
      setExpression(nextOp ? `${rounded} ${SYM[nextOp]}` : '');
      setPrevValue(nextOp ? rounded : null);
      setOperator(nextOp);
      setWaiting(true);
      setJustDone(nextOp === null);
    } else {
      setPrevValue(current);
      setOperator(nextOp);
      setExpression(nextOp ? `${display} ${SYM[nextOp]}` : '');
      setWaiting(true);
    }
  }, [display, prevValue, operator, waiting]);

  // ── TVA ──
  const { country, rates: vatRates } = useMemo(() => getVatRatesForCountry(countryCode), [countryCode]);
  const [tvaRate, setTvaRate] = useState(() => getDefaultVatRate(countryCode));
  const [tvaMode, setTvaMode] = useState<'ht-to-ttc' | 'ttc-to-ht'>('ht-to-ttc');
  const [tvaInput, setTvaInput] = useState('0');

  useEffect(() => {
    setTvaRate((current) => (vatRates.some((r) => r.value === current) ? current : getDefaultVatRate(countryCode)));
  }, [countryCode, vatRates]);

  const tvaValue = parseFloat(tvaInput) || 0;
  const tvaResult = useMemo(() => {
    const rate = tvaRate / 100;
    if (tvaMode === 'ht-to-ttc') return { ht: tvaValue, ttc: tvaValue * (1 + rate), tvaAmount: tvaValue * rate };
    const ht = tvaValue / (1 + rate);
    return { ht, ttc: tvaValue, tvaAmount: tvaValue - ht };
  }, [tvaInput, tvaRate, tvaMode]);

  // ── Devises ──
  const [fromCurrency, setFromCurrency] = useState('EUR');
  const [toCurrency, setToCurrency] = useState('XAF');
  const [currencyInput, setCurrencyInput] = useState('0');
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [ratesDate, setRatesDate] = useState<string | null>(null);
  const [ratesSource, setRatesSource] = useState<'bce' | 'repli' | null>(null);
  const [loadingRates, setLoadingRates] = useState(false);
  const [ratesError, setRatesError] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const fetchRates = useCallback(async () => {
    setLoadingRates(true);
    setRatesError(null);
    const supported = CURRENCIES.map((c) => c.code).filter((c) => c !== 'EUR' && !PEGGED_EUR_RATES[c] && c !== 'CDF');
    const candidates: { provider: 'bce' | 'repli'; date: string | null; rates: Record<string, number>; age: number }[] = [];
    let lastError: unknown = null;
    const sources: { id: 'bce' | 'repli'; url: string; pick: (data: Record<string, unknown>) => { date: string | null; rates: Record<string, unknown> } }[] = [
      { id: 'bce', url: `https://api.frankfurter.app/latest${supported.length ? `?to=${supported.join(',')}` : ''}`, pick: (d) => ({ date: (d.date as string) || null, rates: (d.rates as Record<string, unknown>) || {} }) },
      { id: 'repli', url: 'https://latest.currency-api.pages.dev/v1/currencies/eur.json', pick: (d) => ({ date: (d.date as string) || null, rates: (d.eur as Record<string, unknown>) || {} }) },
    ];
    for (const source of sources) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        const res = await fetch(source.url, { signal: controller.signal });
        clearTimeout(timer);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const parsed = source.pick(await res.json());
        const age = Number.isFinite(Date.parse(parsed.date || '')) ? Math.floor((Date.now() - Date.parse(parsed.date || '')) / 86400000) : null;
        candidates.push({ provider: source.id, date: parsed.date, rates: normalizeRates(parsed.rates), age: age === null ? Number.POSITIVE_INFINITY : age });
      } catch (error) {
        lastError = error;
      }
    }
    if (!mounted.current) return;
    if (candidates.length) {
      const ordered = [...candidates].sort((a, b) => (a.age !== b.age ? a.age - b.age : a.provider === 'bce' ? -1 : 1));
      const chosen = ordered[0];
      setRates({ ...DEFAULT_EXCHANGE_RATES, ...chosen.rates });
      setRatesDate(chosen.date);
      setRatesSource(chosen.provider);
    } else {
      setRatesError(lastError instanceof Error ? lastError.message : 'Taux indisponibles');
    }
    setLoadingRates(false);
  }, []);

  const rateOf = (code: string) => {
    if (code === 'EUR') return 1;
    const currentRates = rates || DEFAULT_EXCHANGE_RATES;
    const r = currentRates[code];
    if (Number.isFinite(r) && r > 0) return r;
    const fallback = DEFAULT_EXCHANGE_RATES[code];
    return Number.isFinite(fallback) && fallback > 0 ? fallback : null;
  };
  const currencyValue = parseFloat(currencyInput) || 0;
  const fromRate = rateOf(fromCurrency);
  const toRate = rateOf(toCurrency);
  const currencyResult = fromRate && toRate ? (fromCurrency === 'EUR' ? currencyValue : currencyValue / fromRate) * (toCurrency === 'EUR' ? 1 : toRate) : null;
  const unitRate = fromRate && toRate ? toRate / fromRate : null;
  const usingLiveRates = !!rates && !ratesError;
  const isPegged = (fromCurrency === 'EUR' || toCurrency === 'EUR') && (PEGGED_EUR_RATES[fromCurrency] || PEGGED_EUR_RATES[toCurrency]);

  const appendCurrency = (key: string) => {
    setCurrencyInput((prev) => {
      if (key === 'AC') return '0';
      if (key === 'back') return prev.length > 1 ? prev.slice(0, -1) : '0';
      if (key === '.') return prev.includes('.') ? prev : `${prev}.`;
      if (key === '00') {
        const base = prev === '0' ? '' : prev;
        return (base + '00').replace(/[^0-9]/g, '').length > MAX_DIGITS ? prev : base + '00';
      }
      if (prev.replace(/[^0-9]/g, '').length >= MAX_DIGITS) return prev;
      return prev === '0' ? key : prev + key;
    });
  };

  const keypadBtn = (label: string, onPress: () => void, tone: 'num' | 'op' | 'clr' | 'eq' = 'num', wide = false) => (
    <button
      key={label}
      type="button"
      className={`calc-btn calc-${tone} ${wide ? 'calc-wide' : ''}`}
      onClick={onPress}
      aria-label={label === 'back' ? 'Effacer un chiffre' : label}
    >
      {label === 'back' ? <Delete size={20} /> : label}
    </button>
  );

  return (
    <div className="cl-page">
      <PageHeader title="Calculatrice Pro" subtitle="Calculs rapides, TVA et conversion de devises" />

      <div className="segmented cl-modes" role="tablist" aria-label="Modes de la calculatrice">
        {[
          { value: 'basic', label: 'Calculatrice', icon: Calculator },
          { value: 'tva', label: 'TVA', icon: Percent },
          { value: 'currency', label: 'Devises', icon: ArrowLeftRight },
        ].map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.value}
              type="button"
              role="tab"
              aria-selected={mode === m.value}
              className={`segmented-item ${mode === m.value ? 'active' : ''}`}
              onClick={() => setMode(m.value as Mode)}
            >
              <Icon size={14} />
              {m.label}
            </button>
          );
        })}
      </div>

      {mode === 'basic' && (
        <Card className="cl-card">
          <div className="cl-card-head">
            <div className="cl-card-title">
              <span className="cl-card-icon"><Calculator size={17} /></span>
              <div>
                <strong>Calculatrice</strong>
                <span className="cl-card-sub">Calculs du quotidien</span>
              </div>
            </div>
            <button
              type="button"
              className={`btn btn-sm btn-ghost cl-hist-btn ${showHist ? 'is-active' : ''}`}
              onClick={() => setShowHist((v) => !v)}
              aria-label="Historique"
              aria-pressed={showHist}
            >
              <History size={16} /> Historique
            </button>
          </div>

          {showHist ? (
            <div className="cl-history">
              {history.length === 0 ? (
                <div className="cl-history-empty">Aucun calcul récent</div>
              ) : history.map((e, i) => (
                <div key={i} className="cl-history-row">
                  <span className="cl-history-expr">{e.expr}</span>
                  <strong className="cl-history-result">{e.result}</strong>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="calc-display cl-display">
                <div className="calc-expr">{expression || ' '}</div>
                <div className="calc-value">{operator && !waiting ? `${SYM[operator]} ` : ''}{display}</div>
              </div>
              <div className="calc-grid cl-keypad">
                {keypadBtn('AC', clear, 'clr')}
                {keypadBtn('+/-', toggleSign, 'op')}
                {keypadBtn('%', percent, 'op')}
                {keypadBtn('÷', () => calculate('/'), 'op')}
                {keypadBtn('7', () => inputDigit('7'))}
                {keypadBtn('8', () => inputDigit('8'))}
                {keypadBtn('9', () => inputDigit('9'))}
                {keypadBtn('×', () => calculate('*'), 'op')}
                {keypadBtn('4', () => inputDigit('4'))}
                {keypadBtn('5', () => inputDigit('5'))}
                {keypadBtn('6', () => inputDigit('6'))}
                {keypadBtn('−', () => calculate('-'), 'op')}
                {keypadBtn('1', () => inputDigit('1'))}
                {keypadBtn('2', () => inputDigit('2'))}
                {keypadBtn('3', () => inputDigit('3'))}
                {keypadBtn('+', () => calculate('+'), 'op')}
                {keypadBtn('0', () => inputDigit('0'), 'num', true)}
                {keypadBtn('.', inputDot)}
                {keypadBtn('=', () => calculate(null), 'eq')}
              </div>
            </>
          )}
        </Card>
      )}

      {mode === 'tva' && (
        <Card className="cl-card">
          <div className="cl-card-head">
            <div className="cl-card-title">
              <span className="cl-card-icon"><Percent size={17} /></span>
              <div>
                <strong>TVA</strong>
                <span className="cl-card-sub">Convertir HT et TTC selon ton pays</span>
              </div>
            </div>
          </div>

          <div className="segmented cl-submodes" role="tablist" aria-label="Sens de conversion TVA">
            <button type="button" role="tab" aria-selected={tvaMode === 'ht-to-ttc'} className={`segmented-item ${tvaMode === 'ht-to-ttc' ? 'active' : ''}`} onClick={() => setTvaMode('ht-to-ttc')}>HT → TTC</button>
            <button type="button" role="tab" aria-selected={tvaMode === 'ttc-to-ht'} className={`segmented-item ${tvaMode === 'ttc-to-ht' ? 'active' : ''}`} onClick={() => setTvaMode('ttc-to-ht')}>TTC → HT</button>
          </div>

          <div className="chip-row cl-rates">
            {vatRates.map((rate) => (
              <button key={rate.value} type="button" className={`chip ${tvaRate === rate.value ? 'active' : ''}`} onClick={() => setTvaRate(rate.value)}>
                {rate.label}
              </button>
            ))}
          </div>
          <div className="cl-country-note">
            <span aria-hidden="true">{country.flag}</span>
            <span>
              {country.name}{country.breakdown ? ` : ${country.breakdown}` : ` : TVA ${country.rate} %`}
              {country.totalRate ? (tvaRate === country.rate ? ' — hors centimes' : ' — centimes inclus') : ''}
            </span>
          </div>

          <label className="cl-field-label" htmlFor="cl-tva-input">{tvaMode === 'ht-to-ttc' ? 'Montant HT saisi' : 'Montant TTC saisi'}</label>
          <input
            id="cl-tva-input"
            className="input mono-amount cl-input"
            inputMode="decimal"
            value={tvaInput}
            onChange={(e) => setTvaInput(e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''))}
            aria-label="Montant TVA"
          />

          <div className="cl-results">
            <div className="card cl-result">
              <span className="cl-result-label">HT</span>
              <strong className="cl-result-value">{formatCalc(tvaResult.ht, 0, currencySymbol)}</strong>
            </div>
            <div className="card cl-result is-accent">
              <span className="cl-result-label">TVA {tvaRate}%</span>
              <strong className="cl-result-value text-primary">{formatCalc(tvaResult.tvaAmount, 0, currencySymbol)}</strong>
            </div>
            <div className="card cl-result">
              <span className="cl-result-label">TTC</span>
              <strong className="cl-result-value">{formatCalc(tvaResult.ttc, 0, currencySymbol)}</strong>
            </div>
          </div>
        </Card>
      )}

      {mode === 'currency' && (
        <Card className="cl-card">
          <div className="cl-card-head">
            <div className="cl-card-title">
              <span className="cl-card-icon"><ArrowLeftRight size={17} /></span>
              <div>
                <strong>Convertisseur</strong>
                <span className="cl-card-sub">Taux de change du jour</span>
              </div>
            </div>
            <div className="cl-conv-actions">
              <button
                type="button"
                className="btn btn-sm btn-ghost cl-icon-action"
                onClick={() => { setFromCurrency(toCurrency); setToCurrency(fromCurrency); }}
                title="Inverser"
                aria-label="Inverser les devises"
              >
                <ArrowLeftRight size={15} />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost cl-icon-action"
                onClick={fetchRates}
                disabled={loadingRates}
                aria-label="Actualiser les taux"
              >
                <RefreshCw size={15} /> {loadingRates ? '…' : ''}
              </button>
            </div>
          </div>

          <div className="cl-currencies">
            <div className="cl-currency-field">
              <label className="cl-field-label" htmlFor="cl-from">De</label>
              <select id="cl-from" className="select" value={fromCurrency} onChange={(e) => setFromCurrency(e.target.value)}>
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </div>
            <div className="cl-currency-field">
              <label className="cl-field-label" htmlFor="cl-to">Vers</label>
              <select id="cl-to" className="select" value={toCurrency} onChange={(e) => setToCurrency(e.target.value)}>
                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </div>
          </div>

          <div className="calc-display cl-display">
            <div className="calc-expr">{currencyInput} {fromCurrency}</div>
            <div className="calc-value">{currencyResult !== null ? `${formatCalc(currencyResult, 2, toCurrency)}` : '—'}</div>
          </div>
          <div className="cl-rate-note">
            {isPegged && (fromCurrency === 'EUR' || toCurrency === 'EUR')
              ? 'Parité fixe EUR (exacte)'
              : usingLiveRates
                ? `${ratesSource === 'repli' ? 'Taux du jour' : 'Taux BCE'}${ratesDate ? ` du ${ratesDate.split('-').reverse().join('/')}` : ''}`
                : 'Taux indicatif (hors ligne)'}
            {unitRate ? ` · 1 ${fromCurrency} = ${unitRate.toLocaleString('fr-FR', { maximumFractionDigits: 4 })} ${toCurrency}` : ''}
          </div>

          <div className="calc-grid calc-grid-3 cl-keypad">
            {keypadBtn('AC', () => appendCurrency('AC'), 'clr')}
            {keypadBtn('back', () => appendCurrency('back'), 'op')}
            {keypadBtn('00', () => appendCurrency('00'))}
            {['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', ''].map((k, idx) => (
              k ? keypadBtn(k, () => appendCurrency(k)) : <span key={`empty-${idx}`} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
