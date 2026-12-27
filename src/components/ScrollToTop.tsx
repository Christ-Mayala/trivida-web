'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Ramène la page en haut à chaque changement de route.
 * Next.js ne le fait pas toujours lorsque la page cible est courte et déjà
 * visible dans le viewport (ex. navigation depuis le bas de « Paramètres »
 * vers « Abonnement »). On ignore les liens avec ancre (#section) et le
 * premier rendu pour ne pas gêner la restauration du navigateur.
 */
export function ScrollToTop() {
  const pathname = usePathname();
  const previousPathname = useRef<string | null>(null);

  useEffect(() => {
    if (previousPathname.current === null) {
      previousPathname.current = pathname;
      return;
    }
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;

    if (window.location.hash) return;
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
