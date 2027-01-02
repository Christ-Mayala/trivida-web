import Link from 'next/link';
import { Share, PlusSquare, Check } from 'lucide-react';
import { Navigation, Footer } from '../PublicLayout';
import { publicMetadata } from '@/lib/seo';
import site from '../landing.module.css';
import s from './guide.module.css';

export const metadata = publicMetadata('/installation');

export default function Installation() {
  return (
    <div className={site.site} id="top">
      <Navigation />
      <main className={s.guide}>
        <h1>Installer Trivida</h1>
        <p><a href="#apple">iPhone et iPad</a> · <a href="#android">Android</a> · <a href="#ordinateur">Ordinateur</a></p>
        <h2 id="apple">Sur iPhone ou iPad</h2>
        <p>Ouvrez <a href="https://trivida.site/">trivida.site</a> dans Safari.
          Depuis WhatsApp ou Facebook, utilisez le menu du navigateur intégré pour ouvrir la page dans Safari.</p>
        <ol>
          <li><Share aria-hidden="true" /><div><strong>Partager</strong>Touchez le carré avec la flèche vers le haut. Selon votre version de Safari, ouvrez d’abord le menu « … ».</div></li>
          <li><PlusSquare aria-hidden="true" /><div><strong>Sur l’écran d’accueil</strong>Faites défiler les actions du menu de partage. Si cette option manque, touchez « Modifier les actions » pour l’ajouter.</div></li>
          <li><Check aria-hidden="true" /><div><strong>Ajouter</strong>Activez « Ouvrir comme app web » si cette option apparaît, puis touchez « Ajouter ». Ouvrez Trivida depuis sa nouvelle icône.</div></li>
        </ol>
        <Link className={site.primary} href="/dashboard">Ouvrir Trivida</Link>
        <h2 id="android">Sur Android</h2>
        <p>Retrouvez <a href="https://play.google.com/store/apps/details?id=com.christ_mayala.trivida">Trivida sur Google Play</a> ou ouvrez le menu de Chrome et choisissez « Ajouter à l’écran d’accueil ».</p>
        <h2 id="ordinateur">Sur ordinateur</h2>
        <p>Dans Chrome ou Edge, choisissez « Installer Trivida » dans le menu du navigateur si l’option est disponible.</p>
        <Link href="/contact">Contacter l’assistance</Link>
      </main>
      <Footer />
    </div>
  );
}
