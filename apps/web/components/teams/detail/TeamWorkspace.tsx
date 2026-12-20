'use client';

import {
  IconArrowLeft,
  IconCalendar,
  IconPlus,
  IconSettings,
  IconUserPlus,
  IconUsers,
} from '@tabler/icons-react';
import Link from 'next/link';
import { useCallback, useState } from 'react';

import { Button } from '@components/ui/Button';
import { Chip } from '@components/ui/Chip';

import {
  AVATAR_TONES,
  ROLE_LABELS,
  accentFor,
  formatShortDate,
  getInitials,
} from '@/lib/organizations/presentation';
import type { TeamDetailData } from '@/lib/teams/get-team-detail';

import { AddTeamMemberModal } from './AddTeamMemberModal';
import { CreateTaskModal } from './CreateTaskModal';
import { DeleteTeamModal } from './DeleteTeamModal';
import { EditTeamModal } from './EditTeamModal';
import { TeamMembersSection } from './TeamMembersSection';
import { TeamOverviewSection } from './TeamOverviewSection';
import { TeamTasksSection } from './TeamTasksSection';
import { TEAM_NAV_ITEMS, type TeamSection } from './types';

type TeamWorkspaceProps = {
  data: TeamDetailData;
  initialSection: TeamSection;
};

export function TeamWorkspace({ data, initialSection }: TeamWorkspaceProps) {
  const {
    organization,
    team,
    currentUserId,
    teamRole,
    effectiveRole,
    canUpdateTeam,
    canDeleteTeam,
    canManageMembers,
    canCreateTask,
    canUpdateTask,
    canDeleteTask,
    canCreateSubtask,
    canUpdateSubtask,
    members,
    organizationMembers,
    tasks,
    tasksAccess,
    subtasks,
  } = data;

  const [activeSection, setActiveSection] = useState<TeamSection>(initialSection);
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [isEditTeamOpen, setIsEditTeamOpen] = useState(false);
  const [isDeleteTeamOpen, setIsDeleteTeamOpen] = useState(false);

  const closeCreateTask = useCallback(() => setIsCreateTaskOpen(false), []);
  const closeAddMember = useCallback(() => setIsAddMemberOpen(false), []);
  const closeEditTeam = useCallback(() => setIsEditTeamOpen(false), []);
  const closeDeleteTeam = useCallback(() => setIsDeleteTeamOpen(false), []);

  const accent = accentFor(team.slug);
  const taskCount = tasks?.length ?? 0;
  const availableMembers = organizationMembers.filter(
    (member) => !members.some((teamMember) => teamMember.userId === member.userId),
  );

  function handleSectionChange(section: TeamSection) {
    setActiveSection(section);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (section === 'overview') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', section);
      }
      window.history.replaceState(null, '', url.toString());
    }
  }

  const counts: Record<TeamSection, number | null> = {
    overview: null,
    tasks: tasksAccess === 'member' ? taskCount : null,
    members: members.length,
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col p-space-sm pt-0 lg:pl-0">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-panel">
          <div className="flex-1 overflow-y-auto scrollbar-calm">
            <div className="flex min-h-full w-full flex-col px-6 py-8 lg:px-14 lg:py-12">
              <nav
                aria-label="Ruta de navegación"
                className="mb-5 flex flex-wrap items-center gap-2 text-data-sm text-muted"
              >
                <Link
                  href="/organizations"
                  className="inline-flex items-center gap-1.5 rounded-sm transition-colors hover:text-primary"
                >
                  <IconArrowLeft aria-hidden="true" className="size-3.5" stroke={2} />
                  Organizaciones
                </Link>
                <span aria-hidden="true" className="text-outline-variant">
                  /
                </span>
                <Link
                  href={`/organizations/${encodeURIComponent(organization.slug)}`}
                  className="truncate rounded-sm transition-colors hover:text-primary"
                >
                  {organization.name}
                </Link>
                <span aria-hidden="true" className="text-outline-variant">
                  /
                </span>
                <span className="truncate font-medium text-primary">{team.name}</span>
              </nav>

              <header className="flex flex-col gap-5 border-b border-border-subtle pb-7 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                  <span
                    aria-hidden="true"
                    className={`grid size-14 shrink-0 place-items-center rounded-md text-headline-sm ${AVATAR_TONES[accent]}`}
                  >
                    {getInitials(team.name)}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="truncate text-display-lg text-primary">{team.name}</h1>
                      <Chip tone="neutral">
                        {teamRole !== null
                          ? `${ROLE_LABELS[teamRole]} del equipo`
                          : `${ROLE_LABELS[effectiveRole]} de la organización`}
                      </Chip>
                    </div>
                    <p className="max-w-2xl text-body-md text-muted">
                      {team.description?.trim()
                        ? team.description
                        : 'Este equipo todavía no tiene una descripción.'}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-data-sm text-muted">
                      <span className="font-mono">
                        /{organization.slug}/{team.slug}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <IconUsers aria-hidden="true" className="size-3.5" stroke={1.5} />
                        {members.length} {members.length === 1 ? 'miembro' : 'miembros'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <IconCalendar aria-hidden="true" className="size-3.5" stroke={1.5} />
                        Creado el {formatShortDate(team.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                  {canUpdateTeam ? (
                    <Button variant="ghost" onClick={() => setIsEditTeamOpen(true)}>
                      <IconSettings aria-hidden="true" className="size-4" stroke={1.75} />
                      Editar
                    </Button>
                  ) : null}
                  {canManageMembers ? (
                    <Button variant="secondary" onClick={() => setIsAddMemberOpen(true)}>
                      <IconUserPlus aria-hidden="true" className="size-4" stroke={1.75} />
                      Agregar miembro
                    </Button>
                  ) : null}
                  {canCreateTask ? (
                    <Button onClick={() => setIsCreateTaskOpen(true)}>
                      <IconPlus aria-hidden="true" className="size-[1.15em]" stroke={2.75} />
                      Nueva tarea
                    </Button>
                  ) : null}
                </div>
              </header>

              <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
                {TEAM_NAV_ITEMS.map((item) => {
                  const isActive = activeSection === item.id;
                  const Icon = item.icon;
                  const count = counts[item.id];

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSectionChange(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={[
                        'inline-flex shrink-0 cursor-pointer select-none items-center gap-2 rounded-full border px-3 py-1.5 text-sidebar transition-colors duration-150 ease-out',
                        isActive
                          ? 'border-secondary-fixed-dim bg-secondary-container text-on-secondary-fixed-variant'
                          : 'border-border bg-panel text-on-surface hover:bg-hover-muted',
                      ].join(' ')}
                    >
                      <Icon
                        aria-hidden="true"
                        className={[
                          'size-4.5',
                          isActive ? 'text-secondary' : 'text-on-surface',
                        ].join(' ')}
                        stroke={2}
                      />
                      {item.label}
                      {count !== null ? (
                        <span className="text-data-sm opacity-70">{count}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {activeSection === 'overview' ? (
                <TeamOverviewSection
                  team={team}
                  organizationSlug={organization.slug}
                  organizationName={organization.name}
                  effectiveRole={effectiveRole}
                  teamRole={teamRole}
                  tasks={tasks}
                  tasksAccess={tasksAccess}
                  members={members}
                  canCreateTask={canCreateTask}
                  canDeleteTeam={canDeleteTeam}
                  onOpenTasks={() => handleSectionChange('tasks')}
                  onOpenMembers={() => handleSectionChange('members')}
                  onOpenCreateTask={() => setIsCreateTaskOpen(true)}
                  onOpenDeleteTeam={() => setIsDeleteTeamOpen(true)}
                />
              ) : null}

              {activeSection === 'tasks' ? (
                <TeamTasksSection
                  orgSlug={organization.slug}
                  teamSlug={team.slug}
                  tasks={tasks}
                  tasksAccess={tasksAccess}
                  members={members}
                  currentUserId={currentUserId}
                  canCreateTask={canCreateTask}
                  canUpdateTask={canUpdateTask}
                  canDeleteTask={canDeleteTask}
                  canCreateSubtask={canCreateSubtask}
                  canUpdateSubtask={canUpdateSubtask}
                  subtasks={subtasks}
                  onOpenCreateTask={() => setIsCreateTaskOpen(true)}
                />
              ) : null}

              {activeSection === 'members' ? (
                <TeamMembersSection
                  orgSlug={organization.slug}
                  teamSlug={team.slug}
                  members={members}
                  currentUserId={currentUserId}
                  canManageMembers={canManageMembers}
                  onOpenAddMember={() => setIsAddMemberOpen(true)}
                />
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {isCreateTaskOpen ? (
        <CreateTaskModal
          orgSlug={organization.slug}
          teamSlug={team.slug}
          teamName={team.name}
          members={members}
          onClose={closeCreateTask}
        />
      ) : null}

      {isAddMemberOpen ? (
        <AddTeamMemberModal
          orgSlug={organization.slug}
          teamSlug={team.slug}
          teamName={team.name}
          availableMembers={availableMembers}
          onClose={closeAddMember}
        />
      ) : null}

      {isEditTeamOpen ? (
        <EditTeamModal orgSlug={organization.slug} team={team} onClose={closeEditTeam} />
      ) : null}

      {isDeleteTeamOpen ? (
        <DeleteTeamModal
          orgSlug={organization.slug}
          team={team}
          onClose={closeDeleteTeam}
        />
      ) : null}
    </div>
  );
}
