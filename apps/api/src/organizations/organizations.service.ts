import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../audit/audit.service.js';
import { AttachmentsService } from '../attachments/attachments.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Organization, OrganizationOverview, MembershipWithUser } from '@cordel/types';
import type { CreateOrganizationDto } from './dto/create-organization.dto.js';
import type { UpdateOrganizationDto } from './dto/update-organization.dto.js';
import type { UpdateOrganizationMemberRoleDto } from './dto/organization-member.dto.js';

export interface CreatedOrganization {
  id: string;
  name: string;
  slug: string;
}

interface OrganizationRow {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MembershipRow {
  userId: string;
  organizationId: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  createdAt: Date;
  updatedAt: Date;
  user: { id: string; email: string; name: string };
}

// Crea la organización y deja al creador como OWNER en la misma
// operación (escritura anidada: o salen ambas filas o no sale ninguna).
// El dueño sale del token, nunca del body. Respeta el límite free.
@Injectable()
export class OrganizationsService {
  public constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly attachments: AttachmentsService,
  ) {}

  private toOrganization(organization: OrganizationRow): Organization {
    return {
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      ownerId: organization.ownerId,
      createdAt: organization.createdAt.toISOString(),
      updatedAt: organization.updatedAt.toISOString(),
    };
  }

  private toMembership(membership: MembershipRow): MembershipWithUser {
    return {
      userId: membership.userId,
      organizationId: membership.organizationId,
      role: membership.role,
      createdAt: membership.createdAt.toISOString(),
      updatedAt: membership.updatedAt.toISOString(),
      user: {
        id: membership.user.id,
        email: membership.user.email,
        name: membership.user.name,
      },
    };
  }

  // Igual que los demás services: org inexistente y org ajena comparten
  // el mismo 404 para no filtrar qué slugs existen.
  private async requireMembership(
    slug: string,
    userId: string,
  ): Promise<{
    organization: OrganizationRow;
    membership: { role: 'OWNER' | 'ADMIN' | 'MEMBER' };
  }> {
    const membership = await this.prisma.membership.findFirst({
      where: { userId, organization: { slug } },
      include: { organization: true },
    });
    if (membership === null) {
      throw new NotFoundException('Organización no encontrada');
    }
    return { organization: membership.organization, membership: { role: membership.role } };
  }

  public async create(dto: CreateOrganizationDto, ownerId: string): Promise<CreatedOrganization> {
    const slugTaken = await this.prisma.organization.findUnique({
      where: { slug: dto.slug },
    });
    if (slugTaken !== null) {
      throw new ConflictException('Slug ya registrado');
    }

    const limit = this.config.getOrThrow<number>('FREE_MAX_ORGANIZATIONS_PER_USER');
    const mine = await this.prisma.membership.count({
      where: { userId: ownerId },
    });
    if (mine >= limit) {
      throw new ForbiddenException('Límite de organizaciones alcanzado');
    }

    const organization = await this.prisma.organization.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        ownerId,
        members: { create: { userId: ownerId, role: 'OWNER' } },
      },
    });
    // Bitácora: nacimiento del tenant. Fire-and-forget a prueba de
    // fallos (AuditService no rompe la operación).
    void this.audit.record({
      action: 'ORG_CREATED',
      actorId: ownerId,
      organizationId: organization.id,
      entityType: 'Organization',
      entityId: organization.id,
      metadata: { name: organization.name, slug: organization.slug },
    });
    return {
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
    };
  }

  public async listMine(userId: string): Promise<OrganizationOverview[]> {
    // El filtro es la membership, no un id que venga del cliente: solo
    // aparecen las organizaciones a las que el usuario pertenece.
    const memberships = await this.prisma.membership.findMany({
      where: { userId },
      include: {
        organization: {
          include: {
            _count: { select: { members: true, teams: true } },
          },
        },
      },
      orderBy: { organization: { name: 'asc' } },
    });

    return memberships.map(({ role, organization }) => ({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      ownerId: organization.ownerId,
      createdAt: organization.createdAt.toISOString(),
      updatedAt: organization.updatedAt.toISOString(),
      role,
      memberCount: organization._count.members,
      teamCount: organization._count.teams,
    }));
  }

  public async findBySlug(slug: string, userId: string): Promise<Organization> {
    // Si no existe la org O no soy miembro, el resultado es el mismo
    // (null → 404). Así no se filtra qué slugs existen.
    const { organization } = await this.requireMembership(slug, userId);
    return this.toOrganization(organization);
  }

  public async findMembersBySlug(slug: string, userId: string): Promise<MembershipWithUser[]> {
    const { organization } = await this.requireMembership(slug, userId);

    const memberships = await this.prisma.membership.findMany({
      where: { organizationId: organization.id },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    });

    return memberships.map((m) => this.toMembership(m));
  }

  public async update(
    slug: string,
    dto: UpdateOrganizationDto,
    actorId: string,
  ): Promise<Organization> {
    const { organization } = await this.requireMembership(slug, actorId);

    if (dto.name === undefined && dto.slug === undefined) {
      throw new BadRequestException('No hay cambios para aplicar');
    }

    if (dto.slug !== undefined && dto.slug !== organization.slug) {
      const taken = await this.prisma.organization.findFirst({
        where: { slug: dto.slug, id: { not: organization.id } },
      });
      if (taken !== null) {
        throw new ConflictException('Slug ya registrado');
      }
    }

    const updated = await this.prisma.organization.update({
      where: { id: organization.id },
      data: {
        name: dto.name ?? organization.name,
        slug: dto.slug ?? organization.slug,
      },
    });

    void this.audit.record({
      action: 'ORG_UPDATED',
      actorId,
      organizationId: organization.id,
      entityType: 'Organization',
      entityId: organization.id,
      metadata: {
        name: updated.name,
        slug: updated.slug,
        previousName: organization.name,
        previousSlug: organization.slug,
      },
    });

    return this.toOrganization(updated);
  }

  /* Borrado en cascada: la organización se lleva equipos, tareas,
   * subtareas, comentarios, adjuntos, invitaciones y notificaciones.
   * El esquema no declara cascadas en esas FK, así que se borra de abajo
   * hacia arriba; los archivos del almacén se eliminan después. */
  public async remove(slug: string, actorId: string): Promise<void> {
    const { organization } = await this.requireMembership(slug, actorId);

    const attachments = await this.prisma.attachment.findMany({
      where: { organizationId: organization.id },
      select: { storageKey: true },
    });

    // La bitácora cae con el tenant (AuditLog tiene onDelete: Cascade):
    // se registra el intento, pero no sobrevive al borrado por diseño.
    void this.audit.record({
      action: 'ORG_DELETED',
      actorId,
      organizationId: organization.id,
      entityType: 'Organization',
      entityId: organization.id,
      metadata: { name: organization.name, slug: organization.slug },
    });

    await this.prisma.$transaction([
      this.prisma.subtaskDependency.deleteMany({
        where: { subtask: { task: { organizationId: organization.id } } },
      }),
      this.prisma.comment.deleteMany({ where: { organizationId: organization.id } }),
      this.prisma.attachment.deleteMany({ where: { organizationId: organization.id } }),
      this.prisma.notification.deleteMany({ where: { organizationId: organization.id } }),
      this.prisma.subtask.deleteMany({
        where: { task: { organizationId: organization.id } },
      }),
      this.prisma.task.deleteMany({ where: { organizationId: organization.id } }),
      this.prisma.teamMember.deleteMany({
        where: { team: { organizationId: organization.id } },
      }),
      this.prisma.team.deleteMany({ where: { organizationId: organization.id } }),
      this.prisma.membership.deleteMany({ where: { organizationId: organization.id } }),
      this.prisma.invitation.deleteMany({ where: { organizationId: organization.id } }),
      this.prisma.organization.delete({ where: { id: organization.id } }),
    ]);

    await this.attachments.removeStoredFiles(
      attachments.map((attachment) => attachment.storageKey),
    );
  }

  public async updateMemberRole(
    slug: string,
    memberUserId: string,
    dto: UpdateOrganizationMemberRoleDto,
    actorId: string,
  ): Promise<MembershipWithUser> {
    const { organization } = await this.requireMembership(slug, actorId);

    if (memberUserId === actorId) {
      throw new BadRequestException('No puedes cambiar tu propio rol');
    }

    const member = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: memberUserId, organizationId: organization.id },
      },
      include: { user: true },
    });
    if (member === null) {
      throw new NotFoundException('Miembro no encontrado');
    }
    if (member.role === 'OWNER') {
      throw new ConflictException(
        'Transfiere la propiedad antes de cambiar el rol del propietario',
      );
    }

    if (member.role === dto.role) {
      return this.toMembership(member);
    }

    const updated = await this.prisma.membership.update({
      where: {
        userId_organizationId: { userId: memberUserId, organizationId: organization.id },
      },
      data: { role: dto.role },
      include: { user: true },
    });

    void this.audit.record({
      action: 'MEMBER_ROLE_CHANGED',
      actorId,
      organizationId: organization.id,
      entityType: 'Membership',
      entityId: memberUserId,
      metadata: { email: member.user.email, from: member.role, to: dto.role },
    });

    return this.toMembership(updated);
  }

  public async removeMember(slug: string, memberUserId: string, actorId: string): Promise<void> {
    const { organization } = await this.requireMembership(slug, actorId);

    if (memberUserId === actorId) {
      throw new BadRequestException('No puedes quitarte a ti mismo de la organización');
    }

    const member = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: memberUserId, organizationId: organization.id },
      },
      include: { user: true },
    });
    if (member === null) {
      throw new NotFoundException('Miembro no encontrado');
    }
    if (member.role === 'OWNER') {
      throw new ConflictException('Transfiere la propiedad antes de quitar al propietario');
    }

    // La persona sale de todos los equipos de la organización y sus
    // tareas quedan sin responsable: la asignación exige pertenencia.
    // Sus notificaciones de este tenant también se van: sin membership
    // no podría abrir ninguna de ellas.
    await this.prisma.$transaction([
      this.prisma.task.updateMany({
        where: { organizationId: organization.id, assigneeId: memberUserId },
        data: { assigneeId: null },
      }),
      this.prisma.notification.deleteMany({
        where: { organizationId: organization.id, userId: memberUserId },
      }),
      this.prisma.teamMember.deleteMany({
        where: { userId: memberUserId, team: { organizationId: organization.id } },
      }),
      this.prisma.membership.delete({
        where: {
          userId_organizationId: { userId: memberUserId, organizationId: organization.id },
        },
      }),
    ]);

    void this.audit.record({
      action: 'MEMBER_REMOVED',
      actorId,
      organizationId: organization.id,
      entityType: 'Membership',
      entityId: memberUserId,
      metadata: { email: member.user.email, role: member.role },
    });
  }

  /* Transferencia de propiedad: solo el OWNER actual. El nuevo dueño
   * pasa a OWNER en la organización y en todos los equipos donde ya
   * participa; el anterior baja a ADMIN en ambos niveles. */
  public async transferOwnership(
    slug: string,
    newOwnerId: string,
    actorId: string,
  ): Promise<Organization> {
    const { organization } = await this.requireMembership(slug, actorId);

    if (organization.ownerId !== actorId) {
      throw new ForbiddenException('Solo el propietario puede transferir la organización');
    }
    if (newOwnerId === actorId) {
      throw new BadRequestException('La organización ya te pertenece');
    }

    const target = await this.prisma.membership.findUnique({
      where: {
        userId_organizationId: { userId: newOwnerId, organizationId: organization.id },
      },
      include: { user: true },
    });
    if (target === null) {
      throw new NotFoundException('La persona no pertenece a la organización');
    }

    // El nuevo dueño manda en TODOS los equipos del tenant, aunque no
    // participara en ellos: se crea su TeamMember como OWNER donde falte.
    const teams = await this.prisma.team.findMany({
      where: { organizationId: organization.id },
      select: { id: true },
    });

    const [updated] = await this.prisma.$transaction([
      this.prisma.organization.update({
        where: { id: organization.id },
        data: { ownerId: newOwnerId },
      }),
      this.prisma.membership.update({
        where: {
          userId_organizationId: { userId: newOwnerId, organizationId: organization.id },
        },
        data: { role: 'OWNER' },
      }),
      this.prisma.membership.update({
        where: {
          userId_organizationId: { userId: actorId, organizationId: organization.id },
        },
        data: { role: 'ADMIN' },
      }),
      this.prisma.teamMember.updateMany({
        where: { userId: actorId, team: { organizationId: organization.id } },
        data: { role: 'ADMIN' },
      }),
      ...teams.map((team) =>
        this.prisma.teamMember.upsert({
          where: { teamId_userId: { teamId: team.id, userId: newOwnerId } },
          update: { role: 'OWNER' },
          create: { teamId: team.id, userId: newOwnerId, role: 'OWNER' },
        }),
      ),
    ]);

    void this.audit.record({
      action: 'OWNERSHIP_TRANSFERRED',
      actorId,
      organizationId: organization.id,
      entityType: 'Organization',
      entityId: organization.id,
      metadata: { newOwnerId, newOwnerEmail: target.user.email },
    });

    return this.toOrganization(updated);
  }
}
