import type { Lang } from '@/i18n/types';
import { UNIVERSITIES, getUniversity, type University } from './universities';
import { getWorldUniversity, locationLabel, type WorldUniversity } from './worldUniversities';

/**
 * The student's target university is either one of the Kazakh universities with UNT grant
 * data (plain id, e.g. "satbayev") or any university from the UniPage dataset ("w:<id>").
 */

const WORLD_PREFIX = 'w:';

export const worldTargetId = (u: WorldUniversity) => `${WORLD_PREFIX}${u.id}`;

export interface Target {
  id: string;
  /** Label for tight spots (HUD pill, profile subtitle). */
  short: string;
  name: string;
  location: string;
  local?: University;
  world?: WorldUniversity;
}

export function resolveTarget(id: string, lang: Lang): Target {
  if (id.startsWith(WORLD_PREFIX)) {
    const world = getWorldUniversity(id.slice(WORLD_PREFIX.length));
    if (world) return { id, short: world.name, name: world.name, location: locationLabel(world, lang), world };
  }
  const local = UNIVERSITIES.some((u) => u.id === id) ? getUniversity(id) : getUniversity('satbayev');
  return { id: local.id, short: local.short[lang], name: local.name[lang], location: local.city[lang], local };
}
