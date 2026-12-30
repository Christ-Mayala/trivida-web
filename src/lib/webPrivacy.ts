import { authenticatedJson, TOKEN_KEYS } from './api';
import { getSettings, saveSettings } from './settings';
import { storage } from './storage';

export const privacyKeys = ['aiFinancialContextEnabled', 'analyticsEnabled', 'intelSimpleActionsEnabled', 'intelSensitiveActionsEnabled'] as const;
type Key = typeof privacyKeys[number];
type Choices = Partial<Record<Key, boolean>>;
let pending: Promise<boolean> | undefined;

export function setPrivacy(key: Key, value: boolean) {
  storage.setJSON('privacy_pending', { ...storage.getJSON<Choices>('privacy_pending', {}), [key]: value });
  saveSettings({ [key]: value });
  if (key === 'aiFinancialContextEnabled') storage.set('history_since', String(Date.now()));
  return syncPrivacy();
}

export function syncPrivacy(): Promise<boolean> {
  if (!storage.get(TOKEN_KEYS.ACCESS)) return Promise.resolve(false);
  if (pending) return pending.then(ok => storage.get('privacy_pending') ? syncPrivacy() : ok);
  const session = storage.get('session_id');
  const patch = storage.get('privacy_pending');
  pending = authenticatedJson<Choices & { revision?: string }>('/auth/web/privacy', patch ? { method: 'PATCH', body: patch } : {})
    .then(data => {
      if (session !== storage.get('session_id') || !storage.get(TOKEN_KEYS.ACCESS) ||
          privacyKeys.some(key => typeof data?.[key] !== 'boolean')) return false;
      if (patch !== storage.get('privacy_pending')) return false;
      if (patch) storage.remove('privacy_pending');
      const before = getSettings();
      if (before.aiFinancialContextEnabled !== data.aiFinancialContextEnabled || !storage.get('history_since') ||
          (data.revision && data.revision !== storage.get('privacy_revision'))) {
        storage.set('history_since', String(Date.now()));
      }
      if (data.revision) storage.set('privacy_revision', data.revision);
      saveSettings(Object.fromEntries(privacyKeys.map(key => [key, data[key]])));
      window.dispatchEvent(new Event('trivida-privacy'));
      return true;
    })
    .catch(() => false)
    .finally(() => { pending = undefined; });
  return pending;
}
