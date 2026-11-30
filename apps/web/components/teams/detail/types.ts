import { IconChecklist, IconLayoutGrid, IconUsers } from '@tabler/icons-react';
import type { Icon } from '@tabler/icons-react';

export type TeamSection = 'overview' | 'tasks' | 'members';

export interface TeamNavItem {
  id: TeamSection;
  label: string;
  icon: Icon;
}

export const TEAM_NAV_ITEMS: readonly TeamNavItem[] = [
  { id: 'overview', label: 'Resumen', icon: IconLayoutGrid },
  { id: 'tasks', label: 'Tareas', icon: IconChecklist },
  { id: 'members', label: 'Miembros', icon: IconUsers },
];

export function isValidTeamSection(value: string | undefined): value is TeamSection {
  if (value === undefined) return false;
  return TEAM_NAV_ITEMS.some((item) => item.id === value);
}
