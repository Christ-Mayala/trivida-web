'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Quote, MapPin } from 'lucide-react';
import s from './Portraits.module.css';

const profiles = [
  { name: 'Grâce', role: 'Commerçante', city: 'Brazzaville', topic: 'Factures',
    text: 'Quand une cliente paie en deux fois, je note le premier versement à la boutique. À la livraison, je retrouve le solde sans remonter toute la conversation WhatsApp.' },
  { name: 'Junior', role: 'Salarié', city: 'Pointe-Noire', topic: 'Budget',
    text: 'Je prends souvent un taxi pour rentrer du bureau. Le vendredi, je regarde le total de mes trajets pour savoir ce que je peux dépenser le week-end.' },
  { name: 'Divine', role: 'Étudiante', city: 'Kinshasa', topic: 'Épargne',
    text: 'Je mets de côté pour acheter mon premier ordinateur. Même les semaines où je peux épargner très peu, je vois mon objectif se rapprocher.' },
  { name: 'Patrick', role: 'Menuisier', city: 'Douala', topic: 'Trésorerie',
    text: 'Avant de commander le bois, je vérifie ce que mes clients ont déjà versé. Je sais combien je peux engager pour l’atelier sans toucher au budget de la maison.' },
  { name: 'Awa', role: 'Céramiste', city: 'Dakar', topic: 'Dépenses',
    text: 'Pour chaque série de bols, je note le prix de la terre, de l’émail et de la cuisson. Quand je prépare le marché du samedi, je sais ce que la série m’a coûté.' },
  { name: 'Marc', role: 'Graphiste', city: 'Abidjan', topic: 'Abonnements',
    text: 'Mes logiciels ne sont pas tous prélevés le même jour. Je les enregistre dans mes flux récurrents pour savoir combien laisser sur mon compte entre deux missions.' },
];

function portrait(i: number) {
  if (i >= 4) return { backgroundImage: 'url(/portraits-ateliers.webp)', backgroundSize: '100% 200%', backgroundPosition: i === 4 ? 'top' : 'bottom' };
  return { backgroundPosition: (i % 2 ? '100%' : '0%') + (i > 1 ? ' 100%' : ' 0%') };
}

export default function Portraits() {
  const [active, select] = useState(0);
  const start = useRef<number | null>(null);
  const move = (step: number) => select(i => (i + step + profiles.length) % profiles.length);
  const profile = profiles[active];
  const stage = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [hover, setHover] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [motion, setMotion] = useState(false);
  const playing = visible && motion && !hover && !keyboard;

  useEffect(() => {
    const pref = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const update = () => setMotion(pref.matches && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.4), { threshold: 0.4 });
    observer.observe(stage.current!);
    update();
    pref.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      pref.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => select(i => (i + 1) % profiles.length), 10000);
    return () => window.clearTimeout(timer);
  }, [playing, active]);

  return (
    <section className={s.section} id="portraits" aria-labelledby="portraits-title" aria-roledescription="carrousel">
      <div className={s.inner}>
        <header>
          <h2 id="portraits-title">Trivida dans <em>leur quotidien.</em></h2>
          <p>Six exemples d’utilisation écrits pour la démo, illustrés par des portraits générés par IA.</p>
        </header>
        <div className={s.stage} role="group" aria-label="Exemples d’utilisation" tabIndex={0}
          ref={stage}
          onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(true); }}
          onPointerLeave={() => setHover(false)}
          onFocus={e => setKeyboard(e.target.matches(':focus-visible'))}
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setKeyboard(false); }}
          onKeyDown={e => {
            setKeyboard(true);
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            e.preventDefault();
            move(e.key === 'ArrowRight' ? 1 : -1);
          }}
          onPointerDown={e => { if (e.pointerType === 'touch') start.current = e.clientX; }}
          onPointerCancel={() => { start.current = null; }}
          onPointerUp={e => {
            if (start.current === null) return;
            const dx = e.clientX - start.current;
            start.current = null;
            if (Math.abs(dx) > 45) move(dx < 0 ? 1 : -1);
          }}>
          <div className={s.photo}>
            {profiles.map((p,i) => <div key={p.name} className={s.frame} data-active={i === active} style={portrait(i)} />)}
            <span>{profile.topic}</span>
            <div className={s.identity} key={profile.name}>
              <b>{profile.name}</b>{profile.role} · <MapPin size={15}/> {profile.city}
            </div>
          </div>
          <div className={s.panel}>
            {playing && <div className={s.progress} key={active} aria-hidden="true" />}
            <div className={s.label}><Quote size={32} fill="currentColor"/>Exemple d’usage<span>0{active+1} / 0{profiles.length}</span></div>
            <div aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
              <blockquote key={active}><span className={s.hidden}>{profile.name}, {profile.topic}. </span>{profile.text}</blockquote>
            </div>
            <div className={s.nav}>
              {profiles.map((p,i) => <button key={p.name} className={s.avatar} type="button" aria-label={'Voir le profil de ' + p.name}
                aria-pressed={active === i} onClick={() => select(i)}><span style={portrait(i)} /></button>)}
              <button type="button" className={s.arrow} aria-label="Profil précédent" onClick={() => move(-1)}><ArrowLeft /></button>
              <button type="button" className={s.arrow} aria-label="Profil suivant" onClick={() => move(1)}><ArrowRight /></button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
