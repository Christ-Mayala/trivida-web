'use client';

import { API_BASE_URL, TOKEN_KEYS, syncApi, type SyncPullChange } from './api';
import { getOrCreateDeviceId, storage } from './storage';
import type { EntityName, EntityMap } from './types';

export type Collections = { [K in EntityName]: EntityMap[K][] };
export type SyncOperation = 'INSERT' | 'UPDATE' | 'DELETE';

export interface QueuedOp {
  batchId?:string; batchSize?:number;
  id: string;
  entity: EntityName;
  localId: string;
  operation: SyncOperation;
  payload: Record<string, unknown>;
  createdAt: number;
  syncedAt?: number;
  retries: number;
  deadAt?: number;
  lastError?: string;
}

const COLLECTIONS_KEY = 'web_collections_v1';
const QUEUE_KEY = 'web_sync_queue';
const LAST_SYNC_KEY = 'last_sync_at';
/** Curseur opaque du serveur (`meta.nextCursor`) : position exacte du dernier pull complet. */
const SYNC_CURSOR_KEY = 'sync_cursor';
const MAX_RETRIES = 3;
const PULL_PAGE_LIMIT = 200;
const MAX_PULL_PAGES = 1000;

/** Mapping des entités, repris de src/utils/SyncService.js du mobile. */
export const FIELD_MAPPING: Record<EntityName, { fields: string[]; excludeFields: string[]; pkField?: string }> = {
  transaction: {
    fields: ['id', 'type', 'category', 'amount', 'date', 'description', 'items', 'activityId', 'linkedId', 'moduleType', 'isBusiness', 'expenseKind'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'createdAt', 'synced', 'updatedAt', '__v'],
  },
  customer: {
    fields: ['id', 'name', 'phone', 'email', 'address', 'totalDebt', 'activityId', 'createdAt'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'updatedAt', '__v'],
  },
  activity: {
    fields: ['id', 'name', 'type', 'manager', 'description', 'metadata', 'createdAt'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'updatedAt', '__v'],
  },
  debt: {
    fields: ['id', 'contactName', 'contactPhone', 'amount', 'initialAmount', 'type', 'status', 'dueDate', 'notes', 'createdAt'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'updatedAt', '__v'],
  },
  savings_goal: {
    fields: ['id', 'name', 'targetAmount', 'currentAmount', 'targetDate', 'createdAt', 'status'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'updatedAt', '__v'],
  },
  invoice: {
    fields: ['id', 'invoiceNumber', 'customerId', 'amount', 'status', 'date', 'dueDate', 'notes', 'pdfPath'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'createdAt', 'updatedAt', '__v'],
  },
  activity_recette: {
    fields: ['id', 'activityId', 'customerId', 'amount', 'date', 'notes', 'invoiceId'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'createdAt', 'updatedAt', '__v'],
  },
  stock: {
    fields: ['id', 'name', 'quantity', 'price', 'activityId', 'minThreshold', 'barcode', 'updatedAt'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'createdAt', '__v'],
  },
  business_profile: {
    fields: ['id', 'businessName', 'address', 'phone', 'email', 'niu', 'rccm', 'paymentMethods', 'terms', 'logo', 'createdAt'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'updatedAt', '__v'],
  },
  product_catalog: {
    fields: ['id', 'name', 'price_suggested', 'category', 'barcode', 'createdAt', 'updatedAt'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', '__v'],
  },
  recurring_flow: {
    fields: ['id', 'label', 'type', 'amount', 'frequency', 'category', 'nextDate', 'endDate', 'isActive', 'createdAt'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', 'updatedAt', '__v'],
  },
  intel_note: {
    fields: ['id', 'kind', 'title', 'content', 'remindAt', 'status', 'clientUpdatedAt', 'createdAt', 'updatedAt'],
    excludeFields: ['_id', 'userId', 'deleted', 'deletedAt', '__v'],
  },
};

/** Entités soumises à l'offre Premium/Business côté API (voir sync.controller.js). */
export const BUSINESS_ENTITIES: EntityName[] = [
  'customer',
  'activity',
  'invoice',
  'activity_recette',
  'stock',
  'product_catalog',
  'business_profile',
];

export const EMPTY_COLLECTIONS: Collections = {
  transaction: [],
  customer: [],
  activity: [],
  debt: [],
  savings_goal: [],
  invoice: [],
  activity_recette: [],
  stock: [],
  business_profile: [],
  product_catalog: [],
  recurring_flow: [],
  intel_note: [],
};

// Les premières versions web utilisaient le libellé français dans les données.
function normalizeLegacy(entity: EntityName, data: Record<string, unknown>) {
  if (entity === 'intel_note' && data.kind === 'rappel') return { ...data, kind: 'reminder' };
  return data;
}

export const loadCollections = (): Collections => {
  const data = { ...EMPTY_COLLECTIONS, ...storage.getJSON<Partial<Collections>>(COLLECTIONS_KEY, {}) } as Collections;
  data.intel_note = data.intel_note.map(n => n.kind === 'rappel' ? { ...n, kind: 'reminder' } : n);
  return data;
};

export const saveCollections = (collections: Collections) => {
  storage.setJSON(COLLECTIONS_KEY, collections);
};

/** Incrémenté à chaque vidage de session : une synchro lancée avant est ignorée. */
let sessionEpoch = 0;

export const clearCollections = () => {
  sessionEpoch++;
  storage.remove(COLLECTIONS_KEY);
  storage.remove('trivida_intel_action_log_v1');
  storage.remove(QUEUE_KEY);
  storage.remove(LAST_SYNC_KEY);
  storage.remove(SYNC_CURSOR_KEY);
};

export const loadQueue = (): QueuedOp[] => storage.getJSON<QueuedOp[]>(QUEUE_KEY, []);
export const saveQueue = (queue: QueuedOp[]) => storage.setJSON(QUEUE_KEY, queue);

export const getLastSyncAt = () => Number(storage.get(LAST_SYNC_KEY) || 0) || null;

/** Extrait les champs connus du serveur, mappe localId → id et convertit les dates ISO en timestamps. */
export function mapServerData(entity: EntityName, data: Record<string, unknown>): Record<string, unknown> | null {
  const mapping = FIELD_MAPPING[entity];
  if (!mapping) return null;
  const result: Record<string, unknown> = {};
  for (const [key, rawValue] of Object.entries(data)) {
    if (mapping.excludeFields.includes(key)) continue;
    const localKey = key === 'localId' ? 'id' : key;
    if (!mapping.fields.includes(localKey)) continue;
    let value = rawValue;
    if (['createdAt','updatedAt','date','targetDate','dueDate','nextDate','endDate','remindAt'].includes(localKey) && typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      const ts = new Date(value).getTime();
      if (!Number.isNaN(ts)) value = ts;
    }
    // Les relations renvoyées par Mongo sont souvent numériques, les clés web sont des chaînes.
    if (value != null && ['id','activityId','customerId','invoiceId','linkedId'].includes(localKey)) value = String(value);
    if (entity === 'savings_goal' && localKey === 'status' && !value) continue;
    result[localKey] = value;
  }
  if (result.id == null) delete result.id;
  return normalizeLegacy(entity, result);
}

/** Prépare la charge utile d'une opération push (sans champs locaux). */
export function buildPayload(entity: EntityName, record: Record<string, unknown>): Record<string, unknown> {
  const mapping = FIELD_MAPPING[entity];
  const payload: Record<string, unknown> = {};
  for (const field of mapping.fields) {
    if (field === 'id') continue;
    if (record[field] !== undefined) payload[field] = record[field];
  }
  const numericId = Number(record.id);
  payload.localId = Number.isFinite(numericId) && String(record.id).trim() !== '' && /^\d+$/.test(String(record.id))
    ? Number(record.id)
    : String(record.id);
  return normalizeLegacy(entity, payload);
}

type Listener = (state: SyncState) => void;

export interface SyncState {
  syncing: boolean;
  lastSyncAt: number | null;
  pending: number;
  rejected: number;
  rejectedReasons: string[];
  error: string | null;
  lastPullCounts: Record<string, number>;
}

/**
 * Service de synchronisation web : file locale → /sync/push puis /sync/pull.
 * Ne fait rien sans jeton (mode invité).
 */
export class SyncService {
  private listeners = new Set<Listener>();
  private syncing = false;
  private rerunRequested = false;
  private state: SyncState = {
    syncing: false,
    lastSyncAt: null,
    pending: 0,
    rejected: 0,
    rejectedReasons: [],
    error: null,
    lastPullCounts: {},
  };
  private onRemoteChanges: ((collections: Collections) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.state.lastSyncAt = getLastSyncAt();
      this.state.lastPullCounts = {};
      const queue = loadQueue();
      this.state.pending = queue.filter((q) => !q.syncedAt && !q.deadAt).length;
      const dead = queue.filter((q) => q.deadAt);
      this.state.rejected = dead.length;
      this.state.rejectedReasons = [...new Set(dead.map((q) => q.lastError || '').filter(Boolean))];
    }
  }

  subscribe(listener: Listener) {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setOnRemoteChanges(fn: (collections: Collections) => void) {
    this.onRemoteChanges = fn;
  }

  private emit(patch: Partial<SyncState>) {
    const queue = loadQueue();
    const next: SyncState = {
      ...this.state,
      ...patch,
      pending: queue.filter((q) => !q.syncedAt && !q.deadAt).length,
      rejected: queue.filter((q) => q.deadAt).length,
      rejectedReasons: [...new Set(queue.filter((q) => q.deadAt).map((q) => q.lastError || '').filter(Boolean))],
    };
    this.state = next;
    this.listeners.forEach((l) => l(next));
  }

  hasSession() {
    return Boolean(storage.get(TOKEN_KEYS.ACCESS));
  }

  // Publier le lot dans la file une seule fois. En cas de stockage saturé,
  // restaurer la collection avant tout envoi ou rafraîchissement de l’écran.
  commitTransactions(next: Collections, records: EntityMap['transaction'][], op: 'INSERT' | 'DELETE', debts: EntityMap['debt'][] = [], goals: EntityMap['savings_goal'][] = []) {
    const original = storage.get(COLLECTIONS_KEY);
    const changes = [...goals.map(record=>({entity:"savings_goal" as const,record})),...debts.map(record=>({entity:'debt' as const,record})), ...records.map(record=>({entity:'transaction' as const,record}))];
    if (op === 'DELETE') changes.reverse();
    const batchId='web_'+Date.now()+'_'+Math.random().toString(36).slice(2);
    const queue = loadQueue();
    for (const {record,entity} of changes) {
      const localId = String(record.id);
      const operation=entity==='savings_goal' ? 'UPDATE' : op;
      queue.push({
        batchId,batchSize:changes.length,id: [entity,localId,operation,batchId].join(':'), entity, localId,
        operation, createdAt:Date.now(), retries:0,
        payload: operation === 'DELETE' ? {localId,id:localId} : buildPayload(entity,{...record}),
      });
    }
    const data = JSON.stringify(next);
    const pending = JSON.stringify(queue);
    storage.set(COLLECTIONS_KEY,data);
    if (storage.get(COLLECTIONS_KEY) !== data) throw Error('Stockage indisponible. Liste non enregistrée.');
    storage.set(QUEUE_KEY,pending);
    if (storage.get(QUEUE_KEY) !== pending) {
      if (original === null) storage.remove(COLLECTIONS_KEY);
      else storage.set(COLLECTIONS_KEY,original);
      throw Error('Stockage insuffisant pour synchroniser la liste.');
    }
    this.emit({});
    if (this.hasSession()) void this.sync();
  }

  enqueue(entity: EntityName, op: SyncOperation, record: { id: string } & Record<string, unknown>) {
    const queue = loadQueue();
    const localId = String(record.id);
    // Fusionne avec une opération non encore envoyée pour la même entité/ligne.
    const existingIdx = queue.findIndex(
      (q) => !q.batchId && !q.syncedAt && !q.deadAt && q.entity === entity && q.localId === localId,
    );
    const next: QueuedOp = {
      id: `${entity}:${localId}:${Date.now()}`,
      entity,
      localId,
      operation: op,
      payload: op === 'DELETE' ? { localId, id: localId } : buildPayload(entity, record),
      createdAt: Date.now(),
      retries: 0,
    };
    if (existingIdx >= 0) {
      // Remplace l'opération non envoyée par la dernière intention. On ne supprime
      // jamais la ligne de file : un INSERT déjà parti dans un push en cours doit
      // pouvoir être suivi d'un DELETE, sinon l'enregistrement ressuscite au pull.
      queue[existingIdx] = next;
    } else {
      queue.push(next);
    }
    saveQueue(queue);
    this.emit({});
    if (this.hasSession()) void this.sync();
  }

  async sync(force = false): Promise<boolean> {
    if (!this.hasSession()) return false;
    if (this.syncing) {
      // Une synchro est déjà en cours (ex. tentative hors ligne) : on en relance une à la fin.
      this.rerunRequested = true;
      return false;
    }
    this.syncing = true;
    this.emit({ syncing: true, error: null });
    const epoch = sessionEpoch;
    try {
      const queue = loadQueue();
      const waiting = queue.filter((q) => !q.syncedAt && !q.deadAt && q.retries < MAX_RETRIES);
      const deviceId = getOrCreateDeviceId();
      let sentPendingIds = new Set<string>();
      while (waiting.length > 0) {
        if(epoch!==sessionEpoch) return false;
        const {batchId,batchSize}=waiting[0];
        const boundary=waiting.findIndex(item=>item.batchId!==batchId);
        const pending=waiting.splice(0,boundary<0?waiting.length:boundary);
        if(batchId && pending.length!==batchSize) throw Error('Lot Intel incomplet.');
        const response = await syncApi.push(
          pending.map((q) => ({
            entity: q.entity,
            localId: q.localId,
            operation: q.operation,
            payload: { ...normalizeLegacy(q.entity, q.payload), deviceId },
          })),batchId
        );
        if(batchId && (response?.batchId!==batchId || response?.results?.length!==pending.length || response.errors?.length)) throw Error('Confirmation du lot absente.');
        const errors = (response?.errors || []) as { entity?: string; localId?: string; error?: string; code?: string }[];
        if (epoch !== sessionEpoch) return false;
        const results = (response?.results || []) as { entity?: string; localId?: string; status?:string; serverData?:Record<string,unknown> }[];
        const okKeys = new Set(results.map((r) => `${r.entity}:${r.localId}`));
        const errorByKey = new Map(errors.map((e) => [`${e.entity}:${e.localId}`, e]));
        // Aucun accusé de réception implicite, même si le serveur répond 200.
        const keys = new Set(pending.map(q => [q.entity,q.localId].join(':')));
        if (keys.size !== pending.length || [...keys].some(k => !okKeys.has(k) && !errorByKey.has(k))
          || results.length !== okKeys.size || [...okKeys].some(k => !keys.has(k) || errorByKey.has(k))) {
          throw Error('Confirmation de synchronisation incomplète. Opérations conservées.');
        }
        const pendingIds = new Set(pending.map((p) => p.id));
        for(const id of pendingIds) sentPendingIds.add(id);
        const updated = loadQueue().map((q) => {
          if (!pendingIds.has(q.id)) return q;
          const key = `${q.entity}:${q.localId}`;
          const err = errorByKey.get(key);
          if (err) {
            const planRejected = err.code === 'PLAN_REQUIRED';
            const retries = q.retries + 1;
            const dead = planRejected || retries >= MAX_RETRIES;
            return {
              ...q,
              retries,
              lastError: err.error || 'Opération refusée par le serveur',
              ...(dead ? { deadAt: Date.now() } : {}),
            };
          }
          if (okKeys.has(key)) {
            return { ...q, syncedAt: Date.now(), lastError: undefined, retries: 0 };
          }
          return q;
        });
        // Session fermée entre-temps : ne pas écrire dans le stockage vidé.
        if (epoch !== sessionEpoch) return false;
        for(const r of results){
          if(r.entity!=='intel_note' || r.status!=='conflict_server_wins') continue;
          const winner=mapServerData('intel_note',r.serverData || {});
          if(!winner || String(winner.id)!==String(r.localId)) throw Error('Conflit de rappel non résolu.');
          if(updated.some(q=>!q.syncedAt && q.entity==='intel_note' && String(q.localId)===String(r.localId))) continue;
          const data=loadCollections();
          const i=data.intel_note.findIndex(n=>String(n.id)===String(r.localId));
          if(i>=0) {
            data.intel_note[i]={...data.intel_note[i],...winner,id:String(r.localId)};
            saveCollections(data);
            this.onRemoteChanges?.(data);
          }
        }
        if(epoch!==sessionEpoch) return false;
        saveQueue(updated);
      }

      // Pull paginé par curseur serveur. Sans curseur stocké (première sync ou
      // migration depuis l'ancien last_sync_at local) : pull complet paginé,
      // pour rattraper les documents que l'ancien plafond de 200 masquait.
      const storedCursor = force ? null : storage.get(SYNC_CURSOR_KEY);
      const changes: SyncPullChange[] = [];
      const metaCounts: Record<string, number> = {};
      const seenCursors = new Set<string>();
      let pageCursor: string | null = storedCursor && storedCursor.trim() ? storedCursor : null;
      let finalCursor: string | null = pageCursor;
      let pagesCompleted = false;

      for (let page = 0; page < MAX_PULL_PAGES; page++) {
        const pull = await syncApi.pull({ cursor: pageCursor, limit: PULL_PAGE_LIMIT });
        if (epoch !== sessionEpoch) return false;
        const meta = pull?.meta;
        if (Array.isArray(meta?.errors) && meta.errors.length > 0) {
          throw new Error(`Synchronisation incomplète (${meta.errors.join(', ')})`);
        }
        if (!Array.isArray(pull?.changes)) throw Error('Réponse de synchronisation incomplète.');
        for (const change of pull.changes) changes.push(change);
        if (meta?.entities) {
          for (const [entity, info] of Object.entries(meta.entities)) {
            metaCounts[entity] = (metaCounts[entity] || 0) + Number(info?.returned || 0);
          }
        }
        const nextCursor = meta?.nextCursor || null;
        if (meta?.hasMore) {
          if (!nextCursor) throw new Error('Pagination de synchronisation incomplète');
          if (seenCursors.has(nextCursor)) throw new Error('Curseur de synchronisation en boucle');
          seenCursors.add(nextCursor);
          pageCursor = nextCursor;
          finalCursor = nextCursor;
          continue;
        }
        finalCursor = nextCursor ?? pageCursor;
        pagesCompleted = true;
        break;
      }
      if (!pagesCompleted) throw new Error('Synchronisation incomplète : trop de pages');

      if (changes.length > 0) {
        // Les opérations encore en file (ou envoyées pendant ce pull) sont plus
        // récentes que le serveur : un vieux pull ne doit pas réécrire/ressusciter
        // une ligne supprimée ou modifiée localement entre-temps.
        const protectedKeys = new Set(
          loadQueue().filter((q) => !q.syncedAt || q.retries > 0 || sentPendingIds.has(q.id)).map((q) => `${q.entity}:${q.localId}`),
        );
        const collections = loadCollections();
        for (const change of changes) {
          const entity = change.entity as EntityName;
          if (!(entity in FIELD_MAPPING)) continue;
          const mapped = mapServerData(entity, change.data || {});
          if (!mapped) continue;
          const id = String(mapped.id ?? change.data?.localId ?? change.data?.id ?? '');
          if (!id) continue;
          const key = `${entity}:${id}`;
          const pendingForRow = protectedKeys.has(key);
          if (pendingForRow) continue;
          const list = (collections[entity] as unknown as Record<string, unknown>[]).slice();
          const idx = list.findIndex((r) => String(r.id) === id);
          if (change.operation === 'DELETE') {
            if (idx >= 0) list.splice(idx, 1);
          } else {
            const merged = idx >= 0 ? { ...list[idx], ...mapped, id } : { ...mapped, id };
            if (idx >= 0) list[idx] = merged;
            else list.push(merged);
          }
          (collections[entity] as unknown) = list as never;
        }
        saveCollections(collections);
        this.onRemoteChanges?.(collections);
      }

      if (epoch !== sessionEpoch) return false;
      if (finalCursor) storage.set(SYNC_CURSOR_KEY, finalCursor);
      const now = Date.now();
      storage.set(LAST_SYNC_KEY, String(now));
      this.emit({ lastSyncAt: now, error: null, lastPullCounts: metaCounts });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erreur de synchronisation';
      if (epoch === sessionEpoch) this.emit({ error: message });
      return false;
    } finally {
      this.syncing = false;
      if (epoch === sessionEpoch) this.emit({ syncing: false });
      if (this.rerunRequested) {
        this.rerunRequested = false;
        if (this.hasSession()) void this.sync();
      }
    }
  }

  /** Force une synchronisation complète (pull sans filtre `since`), comme le bouton du mobile. */
  async forceSync(): Promise<boolean> {
    return this.sync(true);
  }
}

export const syncService = new SyncService();

/** Le mobile expose la même URL de base : utile pour le diagnostic. */
export const syncBaseUrl = API_BASE_URL;
