import React from 'react';

/** Squelette affiché pendant le chargement d'un écran de l'application. */
export default function AppLoading() {
  return (
    <div className="app-loading" aria-busy="true" aria-live="polite" aria-label="Chargement de l’écran">
      <div className="app-loading-head">
        <div className="app-skeleton app-skeleton-title" />
        <div className="app-skeleton app-skeleton-sub" />
      </div>
      <div className="app-loading-tiles">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="app-skeleton app-skeleton-tile" />
        ))}
      </div>
      <div className="app-loading-panel">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="app-loading-row">
            <div className="app-skeleton app-skeleton-dot" />
            <div className="app-loading-lines">
              <div className="app-skeleton app-skeleton-line" style={{ width: `${item % 2 === 0 ? 62 : 44}%` }} />
              <div className="app-skeleton app-skeleton-line is-short" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
