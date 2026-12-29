'use client';
import Link from 'next/link';
import {
  ArrowUpRight,
  MessageCircle,
  Mail,
  Phone,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { Navigation, Footer, useVisibleMotion } from '../PublicLayout';
import s from '../landing.module.css';
import c from './contact.module.css';

const phone = '+242 068 457 521';
const digits = phone.replace(/\D/g, '');
const email = 'cyberfusion22@gmail.com';
const channels = [
  {
    label: 'WhatsApp',
    value: phone,
    href: 'https://wa.me/' + digits,
    icon: MessageCircle,
  },
  { label: 'Téléphone', value: phone, href: 'tel:+' + digits, icon: Phone },
  { label: 'E-mail', value: email, href: 'mailto:' + email, icon: Mail },
];

export default function Contact() {
  const page = useVisibleMotion<HTMLElement>();
  return (
    <div className={s.site} id="top">
      <Navigation />
      <main ref={page} className={c.page}>
        <svg
          className={c.waves}
          aria-hidden="true"
          viewBox="0 0 1440 700"
          preserveAspectRatio="none"
        >
          {[0, 1].map((layer) => (
            <g key={layer}>
              {Array.from({ length: 26 }, (_, i) => (
                <path
                  key={i}
                  d={`M-30 ${470 + i * 7} C250 ${820 - i * 5} 490 ${
                    700 - i * 9
                  } 740 ${385 + i * 4} S1170 ${-80 + i * 10} 1480 ${
                    120 + i * 9
                  }`}
                />
              ))}
            </g>
          ))}
        </svg>
        <section>
          <div>
            <span className={s.kicker}>
              <MessageCircle size={18} /> Assistance Trivida
            </span>
            <h1>
              Parlons <em>ensemble.</em>
            </h1>
            <p>
              Une question sur votre compte, une offre ou une
              fonctionnalité&nbsp;? Contactez l’équipe de CyberFusion Group par
              le canal qui vous convient.
            </p>
            <Link href="/#questions">
              Consulter les questions fréquentes <ArrowRight size={18} />
            </Link>
          </div>
          <div className={c.panel}>
            <div className={c.signal} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
            <h2>Nous contacter</h2>
            {channels.map(({ icon: Icon, label, value, href }) => (
              <a
                key={label}
                href={href}
                target={href.startsWith('https') ? '_blank' : undefined}
                rel="noopener noreferrer"
              >
                <Icon />
                <span>
                  <small>{label}</small>
                  {value}
                </span>
                <ArrowUpRight size={19} />
              </a>
            ))}
            <div className={c.note}>
              <ShieldCheck size={21} />
              Ne communiquez jamais votre mot de passe, votre code PIN ou un
              code de vérification.
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
