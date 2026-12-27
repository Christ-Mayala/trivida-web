'use client';

import React from 'react';

/** Écran de démarrage : logo Trivida sur le fond vert de l'application. */
export function Splash() {
  return (
    <div className="splash-screen" role="status" aria-label="Démarrage de Trivida">
      <img src="/trivida-logo.png" alt="Trivida" className="splash-logo" />
      <div className="splash-name">Trivida</div>
      <div className="splash-loader" />
    </div>
  );
}
