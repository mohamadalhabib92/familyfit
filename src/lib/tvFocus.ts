/**
 * Focus téléviseur : le crayon posé doit se lire à trois mètres.
 * Le verre reste hors focus. Ces jetons ne changent pas le thème téléphone.
 */

export const TV_FOCUS_CREAM = '#F4EBD9';
export const TV_FOCUS_INK = '#0E2A22';
export const TV_FOCUS_COPPER = '#C8875A';
export const TV_FOCUS_BORDER = 3;
export const TV_FOCUS_SCALE = 1.05;

export function tvFocusScale(focused: boolean, reduceMotion: boolean): number {
  if (!focused || reduceMotion) return 1;
  return TV_FOCUS_SCALE;
}

export function tvFocusBorderWidth(focused: boolean): number {
  return focused ? TV_FOCUS_BORDER : 2;
}

/** Une rangée sans élément ne doit pas poser de contrôle de hauteur nulle dans le guide tvOS. */
export function shouldMountFocusRail(count: number): boolean {
  return Number.isFinite(count) && count > 0;
}

export function focusRail<T>(items: readonly (T | null | undefined)[] | null | undefined): T[] {
  const kept = (items ?? []).filter((item): item is T => item != null);
  return shouldMountFocusRail(kept.length) ? kept : [];
}

export type SweepKey = 'left' | 'right' | 'up' | 'down';

export type SweepNode = {
  id: string;
  row: number;
  col: number;
  mount?: boolean;
  preferred?: boolean;
};

export function mountedFocusNodes(nodes: readonly SweepNode[]): SweepNode[] {
  return nodes.filter((node) => node.mount !== false && node.id.trim().length > 0);
}

export function initialTvFocus(nodes: readonly SweepNode[]): string | null {
  const live = mountedFocusNodes(nodes);
  return live.find((node) => node.preferred)?.id ?? live[0]?.id ?? null;
}

function stepCost(here: SweepNode, next: SweepNode, key: SweepKey): number {
  const dRow = next.row - here.row;
  const dCol = next.col - here.col;
  if (key === 'right' && dCol <= 0) return Number.POSITIVE_INFINITY;
  if (key === 'left' && dCol >= 0) return Number.POSITIVE_INFINITY;
  if (key === 'down' && dRow <= 0) return Number.POSITIVE_INFINITY;
  if (key === 'up' && dRow >= 0) return Number.POSITIVE_INFINITY;
  const primary = key === 'left' || key === 'right' ? Math.abs(dCol) : Math.abs(dRow);
  const cross = key === 'left' || key === 'right' ? Math.abs(dRow) : Math.abs(dCol);
  return primary + cross * 10;
}

export function stepTvFocus(nodes: readonly SweepNode[], currentId: string, key: SweepKey): string {
  const live = mountedFocusNodes(nodes);
  const here = live.find((node) => node.id === currentId);
  if (!here) return initialTvFocus(live) ?? currentId;
  let best: SweepNode | null = null;
  let bestCost = Number.POSITIVE_INFINITY;
  for (const node of live) {
    if (node.id === here.id) continue;
    const cost = stepCost(here, node, key);
    if (cost < bestCost) {
      bestCost = cost;
      best = node;
    }
  }
  return best?.id ?? here.id;
}

/** Balayage scripté. Un nœud `mount: false` n’est jamais le focus. */
export function sweepTvFocus(nodes: readonly SweepNode[], keys: readonly SweepKey[]): string[] {
  const start = initialTvFocus(nodes);
  if (!start) return [];
  const path = [start];
  let current = start;
  for (const key of keys) {
    current = stepTvFocus(nodes, current, key);
    path.push(current);
  }
  return path;
}

export function focusPlate(focused: boolean, reduceMotion: boolean): { background: string; ink: string; border: string; borderWidth: number; scale: number } {
  if (!focused) {
    return { background: 'verre', ink: 'theme', border: 'theme', borderWidth: tvFocusBorderWidth(false), scale: 1 };
  }
  return {
    background: TV_FOCUS_CREAM,
    ink: TV_FOCUS_INK,
    border: TV_FOCUS_COPPER,
    borderWidth: tvFocusBorderWidth(true),
    scale: tvFocusScale(true, reduceMotion),
  };
}
