/**
 * Preuve locale de synchro entre deux appareils.
 * Aucun réseau, aucune clé @familyfit/, aucun projet Supabase.
 * Un bus en mémoire livre l’enregistrement ; l’autre appareil l’applique tout de suite.
 * Un champ inconnu déjà sur le disque n’est pas effacé.
 */

export type SyncRecord = {
  id: string;
  rev: number;
  updatedAt: string;
  fields: Record<string, unknown>;
};

export type DeviceId = 'phone' | 'tv';

export function mergeRecord(local: SyncRecord | undefined, incoming: SyncRecord): SyncRecord {
  if (!local) return { ...incoming, fields: { ...incoming.fields } };
  if (incoming.rev < local.rev) return local;
  if (incoming.rev > local.rev) {
    return { ...incoming, fields: { ...local.fields, ...incoming.fields } };
  }
  const updatedAt = incoming.updatedAt >= local.updatedAt ? incoming.updatedAt : local.updatedAt;
  return { id: local.id, rev: local.rev, updatedAt, fields: { ...local.fields, ...incoming.fields } };
}

export type Device = {
  id: DeviceId;
  read: (id: string) => SyncRecord | undefined;
  snapshot: () => SyncRecord[];
  upsert: (id: string, patch: Record<string, unknown>, at: string) => SyncRecord;
  apply: (incoming: SyncRecord) => SyncRecord;
};

export function createDevice(id: DeviceId): Device {
  const records = new Map<string, SyncRecord>();
  return {
    id,
    read: (recordId) => {
      const found = records.get(recordId);
      return found ? { ...found, fields: { ...found.fields } } : undefined;
    },
    snapshot: () => [...records.values()].map((row) => ({ ...row, fields: { ...row.fields } })).sort((a, b) => a.id.localeCompare(b.id)),
    upsert: (recordId, patch, at) => {
      const prev = records.get(recordId);
      const next: SyncRecord = {
        id: recordId,
        rev: (prev?.rev ?? 0) + 1,
        updatedAt: at,
        fields: { ...(prev?.fields ?? {}), ...patch },
      };
      records.set(recordId, next);
      return { ...next, fields: { ...next.fields } };
    },
    apply: (incoming) => {
      const merged = mergeRecord(records.get(incoming.id), incoming);
      records.set(incoming.id, merged);
      return { ...merged, fields: { ...merged.fields } };
    },
  };
}

export type SyncBus = {
  publish: (from: DeviceId, record: SyncRecord) => void;
  flush: () => number;
  pending: () => number;
};

/** Livraison en file : flush applique dans l’ordre, comme un canal temps réel qui se vide. */
export function connectDevices(phone: Device, tv: Device): SyncBus {
  const queue: { from: DeviceId; record: SyncRecord }[] = [];
  return {
    publish: (from, record) => {
      queue.push({ from, record: { ...record, fields: { ...record.fields } } });
    },
    pending: () => queue.length,
    flush: () => {
      const batch = queue.splice(0, queue.length);
      for (const message of batch) {
        const target = message.from === 'phone' ? tv : phone;
        target.apply(message.record);
      }
      return batch.length;
    },
  };
}

export function snapshotsMatch(left: SyncRecord[], right: SyncRecord[]): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function runDeviceSyncProof(): { name: string; ok: boolean }[] {
  const out: { name: string; ok: boolean }[] = [];
  const check = (name: string, ok: boolean) => out.push({ name, ok });
  const phone = createDevice('phone');
  const tv = createDevice('tv');
  const bus = connectDevices(phone, tv);
  const dinner = phone.upsert('ev_diner', { title: 'Dîner en famille', cityFuture: 'Genève' }, '2026-12-04T18:00:00.000Z');
  bus.publish('phone', dinner);
  check('avant livraison, la télé n’a pas encore le dîner', tv.read('ev_diner') === undefined && bus.pending() === 1);
  check('une livraison pose le même enregistrement sur la télé', bus.flush() === 1 && tv.read('ev_diner')?.fields.title === 'Dîner en famille' && tv.read('ev_diner')?.fields.cityFuture === 'Genève');
  const note = tv.upsert('ev_diner', { note: 'Sans écran' }, '2026-12-04T18:05:00.000Z');
  bus.publish('tv', note);
  bus.flush();
  const back = phone.read('ev_diner');
  check('le téléphone reçoit la note et garde le champ inconnu', back?.fields.note === 'Sans écran' && back?.fields.cityFuture === 'Genève' && back?.fields.title === 'Dîner en famille');
  const stale = { id: 'ev_diner', rev: 1, updatedAt: '2026-12-04T17:00:00.000Z', fields: { title: 'Effacé', cityFuture: null } };
  phone.apply(stale);
  check('une révision plus ancienne n’écrase pas le disque', phone.read('ev_diner')?.fields.title === 'Dîner en famille' && phone.read('ev_diner')?.fields.cityFuture === 'Genève');
  const walk = phone.upsert('ev_balade', { title: 'Balade' }, '2026-12-04T19:00:00.000Z');
  bus.publish('phone', walk);
  bus.flush();
  check('les deux appareils portent les mêmes enregistrements', snapshotsMatch(phone.snapshot(), tv.snapshot()));
  check('file vide après livraison', bus.pending() === 0);
  return out;
}
