import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { EffectivePermissions, Role, Team, TeamMemberWithUser } from '@cordel/types';
import { AttachmentsService } from '../attachments/attachments.service.js';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RolesService } from '../roles/roles.service.js';
import type { CreateTeamDto } from './dto/create-team.dto.js';
import type { UpdateTeamDto } from './dto/update-team.dto.js';
import type { AddTeamMemberDto, UpdateTeamMemberRoleDto } from './dto/team-member.dto.js';

interface TeamRow {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface TeamMemberRow {
  teamId: string;
  userId: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
  user: { id: string; email: string; name: string };
}

@Injectable()
export class TeamsService {
  public constructor(
    private readonly prisma: PrismaService,
    private readonly roles: RolesService,
    private readonly audit: AuditService,
    private readonly attachments: AttachmentsService,
  ) {}

  private async requireMembership(
    orgSlug: string,
    userId: string,
  ): Promise<{ organizationId: string; organizationName: string }> {
    const membership = await this.prisma.membership.findFirst({
      where: { userId, organization: { slug: orgSlug } },
      include: { organization: true },
    });
    if (membership === null) {
      throw new NotFoundException('Organización no encontrada');
    }
    return {
      organizationId: membership.organizationId,
      organizationName: membership.organization.name,
    };
  }

  private async requireTeam(organizationId: string, teamSlug: string): Promise<TeamRow> {
    const team = await this.prisma.team.findFirst({
      where: { organizationId, slug: teamSlug },
    });
    if (team === null) {
      throw new NotFoundException('Equipo no encontrado');
    }
    return team;
  }

  private toTeam(team: TeamRow): Team {
    return {
      id: team.id,
      organizationId: team.organizationId,
      name: team.name,
      slug: team.slug,
      description: team.description,
      createdAt: team.createdAt.toISOString(),
      updatedAt: team.updatedAt.toISOString(),
    };
  }

  private toTeamMember(member: TeamMemberRow): TeamMemberWithUser {
    return {
      teamId: member.teamId,
      userId: member.userId,
      role: member.role,
      createdAt: member.createdAt.toISOString(),
      updatedAt: member.updatedAt.toISOString(),
      user: {
        id: member.user.id,
        email: member.user.email,
        name: member.user.name,
      },
    };
  }

  private async listTeamMembers(teamId: string): Promise<TeamMemberWithUser[]> {
    const members = await this.prisma.teamMember.findMany({
      where: { teamId },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    });
    return members.map((member) => this.toTeamMember(member));
  }

  public async create(orgSlug: string, dto: CreateTeamDto, userId: string): Promise<Team> {
    const { organizationId } = await this.requireMembership(orgSlug, userId);

    // El chequeo de rol (403) vive en el PermissionGuard vía
    // @RequirePermission('team:create'); el service solo valida datos.
    const slugTaken = await this.prisma.team.findFirst({
      where: { organizationId, slug: dto.slug },
    });
    if (slugTaken !== null) {
      throw new ConflictException('Slug ya registrado');
    }

    const memberIds = [...new Set(dto.memberIds ?? [])].filter((id) => id !== userId);
    if (memberIds.length > 0) {
      const memberships = await this.prisma.membership.count({
        where: { organizationId, userId: { in: memberIds } },
      });
      if (memberships !== memberIds.length) {
        throw new BadRequestException('Uno o más usuarios no pertenecen a la organización');
      }
    }

    // El organizationId viene de la membership, no del body ni del cliente.
    const team = await this.prisma.team.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        description: dto.description ?? null,
        organizationId,
        members: {
          create: [
            { userId, role: 'OWNER' },
            ...memberIds.map((memberId) => ({ userId: memberId, role: 'MEMBER' as const })),
          ],
        },
      },
    });
    void this.audit.record({
      action: 'TEAM_CREATED',
      actorId: userId,
      organizationId,
      entityType: 'Team',
      entityId: team.id,
      metadata: { name: team.name, slug: team.slug, memberCount: memberIds.length + 1 },
    });
    return this.toTeam(team);
  }

  public async list(orgSlug: string, userId: string): Promise<Team[]> {
    const { organizationId } = await this.requireMembership(orgSlug, userId);

    const teams = await this.prisma.team.findMany({
      where: { organizationId },
      orderBy: { slug: 'asc' },
    });

    return teams.map((team) => this.toTeam(team));
  }

  public async findBySlug(orgSlug: string, teamSlug: string, userId: string): Promise<Team> {
    const { organizationId } = await this.requireMembership(orgSlug, userId);
    const team = await this.requireTeam(organizationId, teamSlug);
    return this.toTeam(team);
  }

  public async update(
    orgSlug: string,
    teamSlug: string,
    dto: UpdateTeamDto,
    userId: string,
  ): Promise<Team> {
    const { organizationId } = await this.requireMembership(orgSlug, userId);
    const team = await this.requireTeam(organizationId, teamSlug);

    const data: { name?: string; description?: string | null } = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;

    const updated = await this.prisma.team.update({
      where: { id: team.id },
      data,
    });
    void this.audit.record({
      action: 'TEAM_UPDATED',
      actorId: userId,
      organizationId,
      entityType: 'Team',
      entityId: team.id,
      metadata: {
        name: updated.name,
        slug: updated.slug,
        previousName: team.name,
        previousDescription: team.description,
      },
    });
    return this.toTeam(updated);
  }

  /* Borrado en cascada del equipo: se lleva tareas, subtareas,
   * dependencias, comentarios, adjuntos, notificaciones del equipo y
   * sus membresías. La organización y el resto de equipos quedan
   * intactos. Los archivos del almacén se eliminan después. */
  public async remove(orgSlug: string, teamSlug: string, actorId: string): Promise<void> {
    const { organizationId } = await this.requireMembership(orgSlug, actorId);
    const team = await this.requireTeam(organizationId, teamSlug);

    const attachments = await this.prisma.attachment.findMany({
      where: { organizationId, teamId: team.id },
      select: { storageKey: true },
    });

    const taskCount = await this.prisma.task.count({
      where: { organizationId, teamId: team.id },
    });

    await this.prisma.$transaction([
      this.prisma.subtaskDependency.deleteMany({
        where: {
          OR: [
            { subtask: { task: { organizationId, teamId: team.id } } },
            { dependsOn: { task: { organizationId, teamId: team.id } } },
          ],
        },
      }),
      this.prisma.notification.deleteMany({
        where: {
          organizationId,
          OR: [
            { teamId: team.id },
            { task: { teamId: team.id } },
            { subtask: { task: { teamId: team.id } } },
          ],
        },
      }),
      this.prisma.comment.deleteMany({ where: { organizationId, teamId: team.id } }),
      this.prisma.attachment.deleteMany({ where: { organizationId, teamId: team.id } }),
      this.prisma.subtask.deleteMany({
        where: { task: { organizationId, teamId: team.id } },
      }),
      this.prisma.task.deleteMany({ where: { organizationId, teamId: team.id } }),
      this.prisma.teamMember.deleteMany({ where: { teamId: team.id } }),
      this.prisma.team.delete({ where: { id: team.id } }),
    ]);

    await this.attachments.removeStoredFiles(
      attachments.map((attachment) => attachment.storageKey),
    );

    void this.audit.record({
      action: 'TEAM_DELETED',
      actorId,
      organizationId,
      entityType: 'Team',
      entityId: team.id,
      metadata: { name: team.name, slug: team.slug, taskCount },
    });
  }

  public async findMembers(
    orgSlug: string,
    teamSlug: string,
    userId: string,
  ): Promise<TeamMemberWithUser[]> {
    const { organizationId } = await this.requireMembership(orgSlug, userId);
    const team = await this.requireTeam(organizationId, teamSlug);
    return this.listTeamMembers(team.id);
  }

  public async addMember(
    orgSlug: string,
    teamSlug: string,
    dto: AddTeamMemberDto,
    actorId: string,
  ): Promise<TeamMemberWithUser> {
    const { organizationId } = await this.requireMembership(orgSlug, actorId);
    const team = await this.requireTeam(organizationId, teamSlug);

    const membership = await this.prisma.membership.findFirst({
      where: { organizationId, userId: dto.userId },
    });
    if (membership === null) {
      throw new BadRequestException('El usuario no pertenece a la organización');
    }

    const existing = await this.prisma.teamMember.findFirst({
      where: { teamId: team.id, userId: dto.userId },
    });
    if (existing !== null) {
      throw new ConflictException('El usuario ya pertenece al equipo');
    }

    const created = await this.prisma.teamMember.create({
      data: { teamId: team.id, userId: dto.userId, role: dto.role },
      include: { user: true },
    });
    void this.audit.record({
      action: 'TEAM_MEMBER_ADDED',
      actorId,
      organizationId,
      entityType: 'TeamMember',
      entityId: `${team.id}:${created.userId}`,
      metadata: {
        name: team.name,
        slug: team.slug,
        memberName: created.user.name,
        email: created.user.email,
        role: created.role,
      },
    });
    return this.toTeamMember(created);
  }

  public async updateMemberRole(
    orgSlug: string,
    teamSlug: string,
    memberUserId: string,
    dto: UpdateTeamMemberRoleDto,
    actorId: string,
  ): Promise<TeamMemberWithUser> {
    const { organizationId } = await this.requireMembership(orgSlug, actorId);
    const team = await this.requireTeam(organizationId, teamSlug);

    const member = await this.prisma.teamMember.findFirst({
      where: { teamId: team.id, userId: memberUserId },
      include: { user: true },
    });
    if (member === null) {
      throw new NotFoundException('Miembro del equipo no encontrado');
    }
    if (member.role === 'OWNER') {
      throw new ConflictException('No puedes cambiar el rol del propietario del equipo');
    }
    if (member.role === dto.role) {
      return this.toTeamMember(member);
    }

    const updated = await this.prisma.teamMember.update({
      where: { teamId_userId: { teamId: team.id, userId: memberUserId } },
      data: { role: dto.role },
      include: { user: true },
    });
    void this.audit.record({
      action: 'TEAM_MEMBER_ROLE_CHANGED',
      actorId,
      organizationId,
      entityType: 'TeamMember',
      entityId: `${team.id}:${memberUserId}`,
      metadata: {
        name: team.name,
        slug: team.slug,
        email: member.user.email,
        from: member.role,
        to: dto.role,
      },
    });
    return this.toTeamMember(updated);
  }

  public async removeMember(
    orgSlug: string,
    teamSlug: string,
    memberUserId: string,
    actorId: string,
  ): Promise<void> {
    const { organizationId } = await this.requireMembership(orgSlug, actorId);
    const team = await this.requireTeam(organizationId, teamSlug);

    const member = await this.prisma.teamMember.findFirst({
      where: { teamId: team.id, userId: memberUserId },
      include: { user: true },
    });
    if (member === null) {
      throw new NotFoundException('Miembro del equipo no encontrado');
    }
    if (member.role === 'OWNER') {
      throw new ConflictException('No puedes quitar al propietario del equipo');
    }

    // Al salir del equipo, sus tareas quedan sin responsable: la
    // asignación exige ser TeamMember y no debe sobrevivir al vínculo.
    await this.prisma.$transaction([
      this.prisma.task.updateMany({
        where: { teamId: team.id, assigneeId: memberUserId },
        data: { assigneeId: null },
      }),
      this.prisma.teamMember.delete({
        where: { teamId_userId: { teamId: team.id, userId: memberUserId } },
      }),
    ]);

    void this.audit.record({
      action: 'TEAM_MEMBER_REMOVED',
      actorId,
      organizationId,
      entityType: 'TeamMember',
      entityId: `${team.id}:${memberUserId}`,
      metadata: {
        name: team.name,
        slug: team.slug,
        email: member.user.email,
        role: member.role,
      },
    });
  }

  public async myEffectivePermissions(
    orgSlug: string,
    teamSlug: string,
    userId: string,
  ): Promise<EffectivePermissions> {
    const team = await this.findBySlug(orgSlug, teamSlug, userId);
    const resolved = await this.roles.resolve(userId, team.organizationId, team.id);
    if (resolved === null) {
      throw new NotFoundException('Organización no encontrada');
    }
    return resolved;
  }
}
