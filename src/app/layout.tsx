import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeProvider';
import { AuthProvider } from '@/context/AuthProvider';
import { DataProvider } from '@/context/DataProvider';
import { OnboardingProvider } from '@/context/OnboardingProvider';
import { PwaRegister } from '@/components/PwaRegister';
import { ScrollToTop } from '@/components/ScrollToTop';

export const metadata: Metadata = {
  title: 'Trivida — Gestion financière',
  description: 'Gestion financière en XAF : dépenses, revenus, objectifs, dettes, factures, stock, rapports et assistant financier.',
  manifest: '/manifest.webmanifest',
  robots: { index: false, follow: true },
  applicationName: 'Trivida',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Trivida',
    startupImage: [
      { url: '/splash-1170x2532.png', media: '(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)' },
      { url: '/splash-1536x2048.png', media: '(device-width: 768px) and (device-height: 1024px) and (-webkit-device-pixel-ratio: 2)' },
    ],
  },
  icons: {
    icon: [
      { url: '/favicon.png', sizes: '64x64', type: 'image/png' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icon-180.png', sizes: '180x180', type: 'image/png' }],
    shortcut: '/favicon-32.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#006B4D',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <AuthProvider>
            <DataProvider>
              <OnboardingProvider>{children}</OnboardingProvider>
            </DataProvider>
          </AuthProvider>
        </ThemeProvider>
        <PwaRegister />
        <ScrollToTop />
      </body>
    </html>
  );
}
