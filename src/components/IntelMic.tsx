'use client';
import {useRef, useState, useEffect} from 'react';
import {Mic, Square} from 'lucide-react';

type Recognition = {
  lang:string; interimResults:boolean; continuous:boolean; start():void; stop():void; abort():void;
  onresult:(event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void;
  onend:()=>void; onerror:()=>void;
};
type Engine = new () => Recognition;
export default function IntelMic({value,update,onListening, disabled, warn}:{value:string;update:(text:string)=>void;onListening:(active:boolean)=>void; disabled:boolean; warn:(message:string)=>void}) {
  const current = useRef<Recognition|null>(null);
  const [active,setActive] = useState(false);
  useEffect(()=>()=>{const mic=current.current;current.current=null;mic?.abort();onListening(false);},[]);
  const toggle = () => {
    if(current.current) return current.current.stop();
    const browser = window as Window & {SpeechRecognition?:Engine; webkitSpeechRecognition?:Engine};
    const API = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if(!API) return warn('Dictée indisponible dans ce navigateur. Utilise le micro de ton clavier.');
    const done = () => {current.current=null;setActive(false);onListening(false);};
    try {
      warn('');
      const mic = new API();
      current.current=mic;
      mic.lang='fr-FR';
      mic.continuous=true;
      mic.interimResults=true;
      mic.onresult=e=>{if(current.current===mic) update([value.trimEnd(),...Array.from(e.results,r=>r[0].transcript.trim())].filter(Boolean).join(' '));};
      mic.onend=()=>{if(current.current===mic) done();};
      mic.onerror=()=>{if(current.current===mic){warn('Dictée interrompue. Vérifie les autorisations du microphone.');done();}};
      mic.start(); setActive(true);onListening(true);
    } catch {done();warn('Impossible de lancer la dictée.');}
  };
  return <button type="button" className="icon-btn" aria-label={active?'Arrêter la dictée':'Dicter mes achats'} disabled={disabled && !active} onClick={toggle}>
    {active?<Square size={18}/>:<Mic size={20}/>}
  </button>;
}
