'use client';

import { useState } from 'react';
import { Trash2, Plus, Check } from 'lucide-react';
import { storage } from '@/lib/storage';
import { impact, categories, correction, dayKey, inspect, newRow, summaryOf, type DraftRow } from '@/lib/intelBatch.mjs';
import type { Transaction } from '@/lib/types';
import styles from './IntelBatchReview.module.css';

type Props = {
  resume:(rows:DraftRow[])=>void; initial: DraftRow[]; currency: string; text: string; history: Transaction[]; askOnce: boolean;
  cancel: () => void; confirm: (payload: {rows:DraftRow[]; currency:string; acceptDuplicates:boolean}) => void;
};

export default function IntelBatchReview({ resume, initial, currency, text, history, askOnce, cancel, confirm }: Props) {
  const [rows,setRows] = useState(initial);
  const [accepted,setAccepted] = useState(false);
  const [phrase,setPhrase] = useState('');
  const [error,setError] = useState('');
  const check = inspect(rows,history);
  const change = (next:DraftRow[]) => { setRows(next); setAccepted(false); setError(''); };
  const patch = (i:number, values:Partial<DraftRow>) => change(rows.map((r,n) => i===n ? {...r,...values,unresolved:r.unresolved && !values.description} : r));
  const apply = () => {
    const updated = correction(rows,phrase);
    if (!updated) return setError('Précise un libellé et son prix ou modifie la ligne directement.');
    change(updated); setPhrase('');
  };
  return <div className={styles.review}>
    <div className={styles.list}>
      <p className="small muted">{text}</p>
      {rows.map((row,i) => <section className={styles.item} key={i} aria-label={'Opération '+(i+1)}>
        {row.receiptPrice && <p>Net payé sur le reçu · {row.receiptPrice}. Saisis le montant débité en {currency}.</p>}
        <div className={styles.row}>
          <input className="input" aria-label="Libellé" placeholder={row.type.startsWith('loan_') ? 'Nom du contact' : 'Libellé'} maxLength={160} value={row.description} onChange={e=>patch(i,{description:e.target.value})}/>
          <input className="input" inputMode="decimal" aria-label={'Montant en '+currency} placeholder={currency} value={row.amount} onChange={e=>patch(i,{amount:e.target.value})}/>
          <button className="icon-btn" aria-label={'Retirer '+row.description} onClick={()=>change(rows.filter((_,n)=>n!==i))}><Trash2 size={17}/></button>
        </div>
        <div className={styles.fields}>
          <select className="select" aria-label="Type" value={row.type} onChange={e=>patch(i,{type:e.target.value as DraftRow['type'],category:e.target.value.startsWith('loan_') ? categories[e.target.value as DraftRow['type']][0] : 'Autre'})}>
            <option value="depense">Dépense</option><option value="revenu">Revenu</option><option value="loan_out">Prêt accordé</option><option value="loan_in">Emprunt reçu</option>
          </select>
          <select className="select" aria-label="Catégorie" value={row.category} onChange={e=>patch(i,{category:e.target.value})}>
            {categories[row.type].map(c=><option key={c}>{c}</option>)}
          </select>
          <input type="date" aria-label="Date" className="input" max={dayKey(Date.now())} value={row.day} onChange={e=>patch(i,{day:e.target.value})}/>
        </div>
        {!inspect([row]).valid && <strong role="alert">Vérifie le libellé, le montant et la date.</strong>}
        {check.warnings.includes(i) && <strong>{check.matches[i]}</strong>}
      </section>)}
      {rows.length<40 && <button className="btn btn-outline" onClick={()=>change([...rows,newRow()])}><Plus size={16}/>Ajouter une ligne</button>}
      <div className={styles.actions}>
        <input className="input" aria-label="Ajouter ou corriger en une phrase" placeholder="Ajoute aussi le taxi de 1 000" value={phrase} onChange={e=>setPhrase(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')apply();}}/>
        <button className="icon-btn" aria-label="Appliquer la correction" onClick={apply}><Check size={18}/></button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!!check.warnings.length && <label><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/> Conserver les doublons signalés</label>}
    </div>
    {rows.some(r=>r.payment) && <p>Vérifie le motif, le sens et la date du paiement. Annule si c’est un transfert entre tes comptes.</p>}
    {rows.some(r=>r.unresolved && !r.payment) && <p role="alert">Le détail diffère du total. Précise le reste, écris « divers » ou corrige le détail et retire la ligne d’écart.</p>}
    {check.valid && <div style={{whiteSpace:'pre-line'}}>{impact(check,history,storage.getJSON('category_budgets',[]),currency)}</div>}
    <div className={styles.total} aria-live="polite">{summaryOf(check,currency) || 'Aucun montant valide'}</div>
    <span className="small muted">{askOnce ? 'Ton autorisation ne vaut que pour cette liste.' : 'Chaque ligne sera enregistrée séparément.'}</span>
    <button className="btn btn-outline" disabled={!rows.length} onClick={()=>resume(rows)}>Continuer dans le chat</button>
    <div className={styles.actions}>
      <button className="btn btn-outline" onClick={cancel}>Annuler</button>
      <button className="btn" disabled={!!phrase.trim() || !check.valid || (!!check.warnings.length && !accepted)}
        onClick={()=>confirm({rows,currency,acceptDuplicates:accepted})}>
        {askOnce?'Autoriser une fois':'Confirmer'} · {rows.length}
      </button>
    </div>
  </div>;
}
