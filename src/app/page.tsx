import { origin, publicMetadata } from '@/lib/seo';
import Landing from './Landing';

export const metadata = publicMetadata('/');

export default function Home() {
  const website = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': origin + '/#publisher',
        name: 'CyberFusion Group',
        contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', url: origin + '/contact' },
      },
      {
        '@type': 'WebSite', name: 'Trivida', url: origin, inLanguage: 'fr',
        publisher: { '@id': origin + '/#publisher' },
      },
      {
        '@type': 'SoftwareApplication',
        name: 'Trivida',
        url: origin,
        image: origin + '/icon-512.png',
        publisher: { '@id': origin + '/#publisher' },
        applicationCategory: 'FinanceApplication',
        operatingSystem: 'Android, iOS, Web',
        installUrl: origin + '/installation',
        offers: { '@type': 'Offer', name: 'Gratuit', price: 0, priceCurrency: 'XAF', url: origin + '/pricing' },
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(website) }} />
      <Landing />
    </>
  );
}
