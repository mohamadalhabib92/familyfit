/**
 * Libellé honnête de Santé / HealthKit.
 * Un statut enregistré « granted » ne s’affiche que si le module est vraiment là.
 */
export type HealthUiStatus = 'unknown' | 'granted' | 'denied' | 'unavailable';

export function honestHealthStatus(stored: HealthUiStatus, available: boolean): HealthUiStatus {
  if (!available) return 'unavailable';
  return stored;
}

export function healthStatusCopyKey(status: HealthUiStatus): 'train.healthGranted' | 'train.healthDenied' | 'train.healthUnavailable' | 'train.healthLead' | 'train.healthNotWired' {
  if (status === 'granted') return 'train.healthGranted';
  if (status === 'denied') return 'train.healthDenied';
  if (status === 'unavailable') return 'train.healthUnavailable';
  return 'train.healthNotWired';
}
