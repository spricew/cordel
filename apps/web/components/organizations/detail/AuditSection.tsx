'use client';

import { IconActivity, IconArrowUpRight, IconFilterOff } from '@tabler/icons-react';
import type { AuditLog } from '@cordel/types';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { Button } from '@components/ui/Button';

import { formatDateTime } from '@/lib/organizations/presentation';

import {
  AUDIT_EVENT_META,
  formatAuditDetail,
  getAuditLink,
  type AuditCategory,
} from './audit-meta';

type AuditFilter = 'all' | AuditCategory;

const AUDIT_FILTERS: readonly { id: AuditFilter; label: string }[] = [
  { id: 'all', label: 'Toda la actividad' },
  { id: 'organization', label: 'Organización y equipos' },
  { id: 'members', label: 'Miembros e invitaciones' },
  { id: 'tasks', label: 'Tareas y subtareas' },
  { id: 'collaboration', label: 'Comentarios y adjuntos' },
];

export function AuditSection({
  organizationSlug,
  auditLogs,
}: {
  organizationSlug: string;
  auditLogs: AuditLog[];
}) {
  const [filter, setFilter] = useState<AuditFilter>('all');

  const filteredLogs = useMemo(() => {
    if (filter === 'all') return auditLogs;

    return auditLogs.filter((entry) => AUDIT_EVENT_META[entry.action].category === filter);
  }, [auditLogs, filter]);

  const activeFilterLabel = AUDIT_FILTERS.find((item) => item.id === filter)?.label ?? '';

  if (auditLogs.length === 0) {
    return (
      <div className="rise-in mt-8 flex flex-1 flex-col items-center justify-center rounded-lg border border-border-subtle bg-surface-container-low/40 px-6 py-12 text-center">
        <span className="grid size-14 place-items-center rounded-md border border-border-strong bg-panel text-muted">
          <IconActivity aria-hidden="true" className="size-7" stroke={1.5} />
        </span>
        <div role="status" className="mt-4 flex max-w-md flex-col gap-1.5">
          <h2 className="text-headline-md text-primary">Aún no hay actividad registrada</h2>
          <p className="text-body-md text-muted">
            Las acciones sobre la organización, equipos, tareas, comentarios y adjuntos quedarán
            registradas aquí.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar eventos">
          {AUDIT_FILTERS.map((item) => {
            const isActive = filter === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                aria-pressed={isActive}
                className={[
                  'inline-flex cursor-pointer select-none items-center rounded-full border px-3 py-1.5 text-label-md transition-colors',
                  isActive
                    ? 'border-secondary-fixed-dim bg-secondary-container text-on-secondary-fixed-variant'
                    : 'border-border bg-panel text-muted hover:bg-hover-muted hover:text-primary',
                ].join(' ')}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <p aria-live="polite" className="text-data-sm text-muted">
          {filteredLogs.length} {filteredLogs.length === 1 ? 'evento' : 'eventos'}
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-panel">
        {filteredLogs.length > 0 ? (
          <ol className="divide-y divide-border-subtle">
            {filteredLogs.map((entry) => {
              const meta = AUDIT_EVENT_META[entry.action];
              const Icon = meta.icon;
              const detail = formatAuditDetail(entry);
              const link = getAuditLink(entry, organizationSlug);

              return (
                <li
                  key={entry.id}
                  className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
                    <span
                      aria-hidden="true"
                      className={`grid size-9 shrink-0 place-items-center rounded-full ${meta.tone}`}
                    >
                      <Icon className="size-4.5" stroke={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-body-md text-primary">
                        <span className="font-medium">{entry.actor.name}</span> · {meta.label}
                      </p>
                      <p className="truncate text-data-sm text-muted">
                        {link !== null ? (
                          <Link
                            href={link.href}
                            className="inline-flex max-w-full items-center gap-1 rounded-sm transition-colors hover:text-primary"
                          >
                            <span className="truncate">{detail ?? link.label}</span>
                            <IconArrowUpRight
                              aria-hidden="true"
                              className="size-3.5 shrink-0"
                              stroke={1.75}
                            />
                            <span className="sr-only"> ({link.label})</span>
                          </Link>
                        ) : (
                          (detail ?? entry.actor.email)
                        )}
                      </p>
                    </div>
                  </div>

                  <time
                    dateTime={entry.createdAt}
                    className="shrink-0 pl-12.5 text-data-sm tabular-nums text-text-subtle sm:pl-0"
                  >
                    {formatDateTime(entry.createdAt)}
                  </time>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="rise-in flex flex-col items-center px-6 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-md border border-border-strong bg-panel text-muted">
              <IconFilterOff aria-hidden="true" className="size-6" stroke={1.5} />
            </span>
            <div role="status" className="mt-4 flex max-w-sm flex-col gap-1.5">
              <h3 className="text-balance text-headline-sm text-primary">
                Sin actividad en “{activeFilterLabel}”
              </h3>
              <p className="text-pretty text-body-sm text-muted">
                Todavía no hay eventos de este tipo. Cambia el filtro para revisar el resto del
                historial.
              </p>
            </div>
            <Button variant="secondary" onClick={() => setFilter('all')} className="mt-5">
              Ver toda la actividad
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
