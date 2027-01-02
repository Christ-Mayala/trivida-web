import Link from 'next/link';
import { Navigation, Footer } from '../PublicLayout';
import site from '../landing.module.css';
import s from '../installation/guide.module.css';

export default function GuidesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={site.site} id="top">
      <Navigation />
      <main className={s.guide}>
        <article>{children}</article>
        <p><Link href="/installation">Installer Trivida sur mon appareil</Link></p>
      </main>
      <Footer />
    </div>
  );
}
