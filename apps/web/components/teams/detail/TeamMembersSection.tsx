'use client';

import { IconSearchOff, IconUserPlus, IconUsersGroup } from '@tabler/icons-react';
import type { Role, TeamMemberWithUser } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, useTransition } from 'react';

import { Button } from '@components/ui/Button';
import { Chip } from '@components/ui/Chip';
import { SearchField } from '@components/ui/SearchField';

import {
  AVATAR_TONES,
  ROLE_LABELS,
  accentFor,
  formatShortDate,
  getInitials,
} from '@/lib/organizations/presentation';

import { removeTeamMemberAction, updateTeamMemberRoleAction } from '@/actions/teamMemberActions';

type ManagedRole = Extract<Role, 'ADMIN' | 'MEMBER'>;

type TeamMembersSectionProps = {
  orgSlug: string;
  teamSlug: string;
  members: TeamMemberWithUser[];
  currentUserId: string;
  canManageMembers: boolean;
  onOpenAddMember: () => void;
};

export function TeamMembersSection({
  orgSlug,
  teamSlug,
  members,
  currentUserId,
  canManageMembers,
  onOpenAddMember,
}: TeamMembersSectionProps) {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [confirmingRemoveId, setConfirmingRemoveId] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const filteredMembers = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (normalizedQuery === '') return members;

    return members.filter((member) =>
      [member.user.name, member.user.email].some((field) =>
        field.toLowerCase().includes(normalizedQuery),
      ),
    );
  }, [members, query]);

  function handleRoleChange(member: TeamMemberWithUser, role: ManagedRole) {
    if (role === member.role) return;

    setError(undefined);
    setPendingUserId(member.userId);

    startTransition(async () => {
      const result = await updateTeamMemberRoleAction({
        orgSlug,
        teamSlug,
        userId: member.userId,
        role,
      });

      setPendingUserId(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos actualizar el rol.');
        return;
      }

      router.refresh();
    });
  }

  function handleRemove(member: TeamMemberWithUser) {
    setError(undefined);
    setPendingUserId(member.userId);

    startTransition(async () => {
      const result = await removeTeamMemberAction({
        orgSlug,
        teamSlug,
        userId: member.userId,
      });

      setPendingUserId(null);
      setConfirmingRemoveId(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos quitar al miembro.');
        return;
      }

      router.refresh();
    });
  }

  if (members.length === 0) {
    return (
      <div className="rise-in mt-8 flex flex-1 flex-col items-center justify-center rounded-lg border border-border-subtle bg-surface-container-low/40 px-6 py-12 text-center">
        <span className="grid size-14 place-items-center rounded-md border border-secondary-fixed-dim bg-panel text-secondary">
          <IconUsersGroup aria-hidden="true" className="size-7" stroke={1.5} />
        </span>
        <h2 className="mt-4 text-headline-md text-primary">El equipo no tiene miembros</h2>
        <p className="mt-1.5 max-w-md text-body-md text-muted">
          Agrega personas de la organización para que puedan colaborar en las tareas del equipo.
        </p>
        {canManageMembers ? (
          <Button className="mt-6" onClick={onOpenAddMember}>
            <IconUserPlus aria-hidden="true" className="size-[1.15em]" stroke={2} />
            Agregar miembro
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="rise-in mt-8 flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          ref={searchRef}
          aria-label="Buscar miembros del equipo"
          placeholder="Buscar por nombre o correo…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full sm:max-w-xs"
        />
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <p aria-live="polite" className="text-data-sm text-muted">
            {filteredMembers.length} de {members.length} miembros
          </p>
          {canManageMembers ? (
            <Button variant="secondary" onClick={onOpenAddMember}>
              <IconUserPlus aria-hidden="true" className="size-4" stroke={2} />
              Agregar
            </Button>
          ) : null}
        </div>
      </div>

      {error !== undefined ? (
        <p
          role="alert"
          className="rounded-md border border-error/20 bg-error-container/60 px-3 py-2 text-body-sm text-on-error-container"
        >
          {error}
        </p>
      ) : null}

      {filteredMembers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-border-subtle bg-surface-container-low/40 px-6 py-10 text-center">
          <span className="grid size-12 place-items-center rounded-md border border-border-strong bg-panel text-muted">
            <IconSearchOff aria-hidden="true" className="size-6" stroke={1.5} />
          </span>
          <h3 className="mt-3 text-headline-sm text-primary">Sin resultados</h3>
          <p className="mt-1 max-w-sm text-body-sm text-muted">
            No encontramos a nadie con “{query.trim()}” dentro del equipo.
          </p>
          <Button
            variant="secondary"
            className="mt-5"
            onClick={() => {
              setQuery('');
              searchRef.current?.focus();
            }}
          >
            Borrar búsqueda
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-border-subtle rounded-lg border border-border bg-panel">
          {filteredMembers.map((member) => {
            const accent = accentFor(member.userId);
            const isOwner = member.role === 'OWNER';
            const isSelf = member.userId === currentUserId;
            const isRowPending = isPending && pendingUserId === member.userId;
            const isConfirmingRemove = confirmingRemoveId === member.userId;
            const canEdit = canManageMembers && !isOwner;

            return (
              <li
                key={member.userId}
                className="flex flex-col gap-3 p-space-md sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`grid size-10 shrink-0 place-items-center rounded-full text-label-md ${AVATAR_TONES[accent]}`}
                  >
                    {getInitials(member.user.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-body-md text-primary">
                      <span className="truncate">{member.user.name}</span>
                      {isSelf ? (
                        <Chip tone="neutral" className="px-2 py-0.5 text-label-sm">
                          Tú
                        </Chip>
                      ) : null}
                    </p>
                    <p className="truncate text-data-sm text-muted">{member.user.email}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span className="text-data-sm text-muted">
                    Desde {formatShortDate(member.createdAt)}
                  </span>

                  {canEdit ? (
                    <>
                      <label htmlFor={`member-role-${member.userId}`} className="sr-only">
                        Rol de {member.user.name}
                      </label>
                      <select
                        id={`member-role-${member.userId}`}
                        value={member.role}
                        disabled={isRowPending}
                        onChange={(event) =>
                          handleRoleChange(member, event.target.value as ManagedRole)
                        }
                        className="cursor-pointer rounded-full border border-input-border bg-panel px-3 py-1.5 text-label-md text-on-surface outline-none transition-colors focus-visible:border-action/70 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <option value="MEMBER">{ROLE_LABELS.MEMBER}</option>
                        <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
                      </select>

                      {isConfirmingRemove ? (
                        <>
                          <Button
                            variant="secondary"
                            size="md"
                            className="min-h-8 px-2.5 text-label-sm"
                            onClick={() => setConfirmingRemoveId(null)}
                            disabled={isRowPending}
                          >
                            Cancelar
                          </Button>
                          <Button
                            size="md"
                            className="min-h-8 px-2.5 text-label-sm"
                            onClick={() => handleRemove(member)}
                            loading={isRowPending}
                          >
                            Quitar
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          size="md"
                          className="min-h-8 px-2.5 text-label-sm text-muted hover:text-error"
                          onClick={() => setConfirmingRemoveId(member.userId)}
                        >
                          Quitar
                        </Button>
                      )}
                    </>
                  ) : (
                    <Chip tone="neutral">{ROLE_LABELS[member.role]}</Chip>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
