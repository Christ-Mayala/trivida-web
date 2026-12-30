'use client';

import React, { useEffect, useState } from 'react';
import { Laptop, LogOut } from 'lucide-react';
import { Card, ErrorBox } from './ui';
import { sessionRequest } from '@/lib/api';
import { useAuth } from '@/context/AuthProvider';

interface Device { id: string; current: boolean; label: string; at: string | null }

export function DeviceSessions() {
  const { logout } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function load() {
    setBusy(true);
    setError('');
    try { setDevices(await sessionRequest<Device[]>('sessions')); }
    catch { setError('Impossible de charger les appareils. Actualisez la liste.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { void load(); }, []);
  async function revoke(device: Device) {
    if (!window.confirm('Déconnecter cet appareil au prochain renouvellement ?')) return;
    setBusy(true);
    try {
      await sessionRequest('revoke', { deviceId: device.id });
      await load();
    } catch { setError('Session modifiée ou indisponible. Actualisez la liste.'); }
    finally { setBusy(false); }
  }
  return (
    <section>
      <div className="settings-section-title">APPAREILS ET SESSIONS</div>
      <Card>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <strong>Mes appareils</strong>
          <button className="btn btn-outline" disabled={busy} onClick={load}>Actualiser</button>
        </div>
        <p className="small muted">La révocation bloque le prochain renouvellement. Un accès déjà délivré reste valide jusqu’à son expiration.</p>
        <ErrorBox message={error} />
        {devices.map((device, index) => (
          <div key={device.id} className="list-item" style={{ flexWrap: 'wrap', gap: 10 }}>
            <Laptop size={18} />
            <div className="flex-1">
              <strong>{device.label}{device.current ? ' · Cet appareil' : ' · ' + (index + 1)}</strong>
              {device.at && <div className="small muted">Renouvelé le {new Date(device.at).toLocaleString('fr-FR')}</div>}
            </div>
            {!device.current && <button className="btn btn-outline" disabled={busy} onClick={() => revoke(device)}>Révoquer</button>}
          </div>
        ))}
        <button className="btn btn-outline" disabled={busy} onClick={async () => {
          if (!window.confirm('Fermer toutes les sessions, y compris celle-ci ?')) return;
          setBusy(true);
          try { await logout(true); }
          catch { setError('Impossible de confirmer la déconnexion générale. Réessayez en ligne.'); }
          finally { setBusy(false); }
        }}><LogOut size={16} /> Déconnecter tous les appareils</button>
      </Card>
    </section>
  );
}
