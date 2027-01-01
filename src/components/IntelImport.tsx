import {authenticatedFetch} from '@/lib/api';
import {useState} from 'react';
import {receiptRows,type DraftRow} from '@/lib/intelBatch.mjs';
export default function IntelImport({open,disabled,warn,local}:{local:boolean;open:(rows:DraftRow[])=>void;disabled:boolean;warn:(s:string)=>void}){
  const [busy,setBusy]=useState(false);
  async function read(file:File) {
    setBusy(true);
    try {
      let source:string;
      if(/\.pdf$/i.test(file.name)){
        if(local) throw Error('PDF indisponible en mode local.');
        if(file.size>4*1024*1024) throw Error('PDF trop lourd. Maximum 4 Mo.');
        if(!window.confirm('Envoyer ce PDF à l’API Trivida pour extraire le texte sans appel au modèle ?')) return;
        const response=await authenticatedFetch('/ai/statement',{method:'POST',headers:{'Content-Type':'application/pdf'},body:file});
        const data=await response.json();
        if(!response.ok) throw Error(data.message||'Relevé illisible.');
        open(receiptRows(data.text,true));return;
      }
      if(/^image\/(jpeg|png|webp)$/.test(file.type)){
        if(file.size>10000000) throw Error('Image trop grande (10 Mo maximum).');
        const {createWorker}=await import('tesseract.js');
        const worker=await createWorker('fra');
        try { source=(await worker.recognize(file)).data.text; }
        finally { await worker.terminate(); }
      } else {
        if(file.size>90000 || !/\.(txt|csv)$/i.test(file.name)) throw Error('Sélectionne une photo ou un court extrait TXT ou CSV.');
        source=await file.text();
      }
      open(receiptRows(source));
    } catch(e){warn(e instanceof Error?e.message:'Lecture impossible.');}
    finally {setBusy(false);}
  }
  return <label style={{cursor:'pointer',fontWeight:600}}>{busy?'Lecture…':'+ Justificatif'}
    <input hidden type="file" disabled={busy||disabled} accept="image/jpeg,image/png,image/webp,.txt,.csv,.pdf"
      onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void read(f);}}/>
  </label>;
}