/* * Contrato compartido entre la API y el frontend. */

/* # Marca de tiempo serializada por la API (ISO 8601). */
export type ISODateString = string;

/* # Rol dentro de una organización o de un equipo. */
/* * Nunca es una propiedad de `User`: el rol es una relación entre el usuario y
 * la organización (Membership) o el equipo (TeamMember).*/
export type Role = 'OWNER' | 'ADMIN' | 'MEMBER';

/* # Plan de la cuenta. Determina los límites y las funciones de IA. */
export type Plan = 'FREE' | 'PREMIUM';

/* # Estado de una tarea o subtarea. */
/* * `BLOCKED` representa el estado "no disponible": hay un bloqueo, pero no
 * impide el seguimiento del resto del trabajo.*/
export type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'BLOCKED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

/* # Usuario. Identidad global de la cuenta. */
/* * No lleva rol: una misma persona puede ser OWNER en una organización
 * y MEMBER en otra. El rol vive en `Membership` y `TeamMember`. */
export interface User {
  id: string;
  email: string;
  name: string;
  plan: Plan;
  emailVerifiedAt: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* # Vista reducida de un usuario para incrustar en respuestas. */
/* * Evita arrastrar el objeto completo cuando solo se necesita mostrar
 * quién es quién (listas de miembros, autores de comentarios). */
export interface UserSummary {
  id: string;
  email: string;
  name: string;
}

/* # Perfil de la cuenta autenticada. */
/* * Extiende la vista reducida con el estado de verificación del correo,
 * que la UI usa para mostrar el aviso y el estado en ajustes. */
export interface AccountProfile extends UserSummary {
  emailVerifiedAt: ISODateString | null;
}

/* # Organización. El tenant: unidad de aislamiento y facturación. */
export interface Organization {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* # Organización vista por el usuario autenticado: su rol y los totales
 * del espacio. Es la forma que devuelve `GET /organizations`. */
export interface OrganizationOverview extends Organization {
  role: Role;
  memberCount: number;
  teamCount: number;
}

/* # Membresía. Relación usuario ↔ organización, y donde vive el rol
 * a nivel organización. */
export interface Membership {
  userId: string;
  organizationId: string;
  role: Role;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* # Membresía con su usuario resumido, lista para mostrar en UI. */
export interface MembershipWithUser extends Membership {
  user: UserSummary;
}

/* # Equipo. Grupo de trabajo dentro de exactamente una organización. */
export interface Team {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  slug: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* # Pertenencia a equipo. Relación usuario ↔ equipo, y donde vive el rol
 * a nivel equipo. Tiene precedencia sobre `Membership.role`. */
export interface TeamMember {
  teamId: string;
  userId: string;
  role: Role;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* # Pertenencia a equipo con su usuario resumido. */
export interface TeamMemberWithUser extends TeamMember {
  user: UserSummary;
}

/* # Tarea. Objetivo de trabajo dentro de un equipo. */
/* * Lleva `organizationId` Y `teamId` aunque parezca redundante: es lo que
 * permite el aislamiento estricto y la FK compuesta contra `Team`. */
export interface Task {
  id: string;
  organizationId: string;
  teamId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  assigneeId: string | null;
  dueDate: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* # Subtarea. Paso definido por el responsable de la tarea. */
/* * `blockedReason` + `blockedAt` se informan cuando `status` es `BLOCKED`.
 * `position` ordena los pasos dentro de la tarea. */
export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueDate: ISODateString | null;
  blockedReason: string | null;
  blockedAt: ISODateString | null;
  position: number;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* # Dependencia entre subtareas. `subtaskId` no puede empezar hasta que
 * `dependsOnSubtaskId` esté completa. */
export interface SubtaskDependency {
  subtaskId: string;
  dependsOnSubtaskId: string;
}

/* # Tipos de notificación del sistema. */
export type NotificationType =
  'TASK_ASSIGNED' | 'TASK_DUE_SOON' | 'SUBTASK_BLOCKED' | 'SUBTASK_UNBLOCKED' | 'MEMBER_ADDED';

/* # Comentario sobre una tarea O una subtarea, nunca ambas. */
/* * Uno de `taskId` / `subtaskId` es string y el otro null. */
export interface Comment {
  id: string;
  organizationId: string;
  teamId: string;
  taskId: string | null;
  subtaskId: string | null;
  authorId: string;
  body: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/* # Archivo adjunto a una tarea O una subtarea, nunca ambas. */
/* * `storageKey` es la referencia interna al almacenamiento; `fileName`
 * es el nombre original para mostrar. */
export interface Attachment {
  id: string;
  organizationId: string;
  teamId: string;
  taskId: string | null;
  subtaskId: string | null;
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  uploadedById: string;
  createdAt: ISODateString;
}

/* # Notificación para un usuario. */
/* * `teamId` es null en avisos de nivel organización (p. ej. `MEMBER_ADDED`).
 * `readAt` null significa no leída. */
export interface Notification {
  id: string;
  organizationId: string;
  teamId: string | null;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  taskId: string | null;
  subtaskId: string | null;
  readAt: ISODateString | null;
  createdAt: ISODateString;
}

/* # Invitación por email a una organización. */
/* * El token en claro solo viaja en la respuesta de creación o reenvío;
 * en la base se guarda su hash. `acceptedAt` y `revokedAt` en null =
 * sigue pendiente. `sentAt` es la última vez que se envió el correo. */
export interface Invitation {
  id: string;
  organizationId: string;
  email: string;
  role: Role;
  invitedById: string;
  acceptedAt: ISODateString | null;
  revokedAt: ISODateString | null;
  expiresAt: ISODateString;
  sentAt: ISODateString;
  createdAt: ISODateString;
}

/* # Invitación recién creada o reenviada: incluye el token en claro una
 * sola vez para que quien invita pueda compartirlo si el correo falla. */
export interface CreatedInvitation extends Invitation {
  token: string;
}

/* # Respuesta al aceptar una invitación: membresía creada más los datos
 * mínimos de la organización para redirigir sin exponerla antes. */
export interface AcceptedInvitation extends Membership {
  organization: Pick<Organization, 'id' | 'name' | 'slug'>;
}

/* # Auditoría: registro inmutable de acciones sensibles. */
/* * Una fila por acción de estructura/permisos. `entityType` +
 * `entityId` apuntan al objetivo (Organization, Team, Invitation...).
 * `metadata` es libre por acción (email, rol, etc.). Solo la leen
 * OWNER/ADMIN de la organización (`audit:read`). */
export type AuditAction =
  | 'ORG_CREATED'
  | 'ORG_UPDATED'
  | 'ORG_DELETED'
  | 'TEAM_CREATED'
  | 'TEAM_UPDATED'
  | 'TEAM_DELETED'
  | 'TEAM_MEMBER_ADDED'
  | 'TEAM_MEMBER_REMOVED'
  | 'TEAM_MEMBER_ROLE_CHANGED'
  | 'INVITATION_CREATED'
  | 'INVITATION_RESENT'
  | 'INVITATION_REVOKED'
  | 'MEMBER_JOINED'
  | 'MEMBER_ROLE_CHANGED'
  | 'MEMBER_REMOVED'
  | 'OWNERSHIP_TRANSFERRED'
  | 'TASK_CREATED'
  | 'TASK_UPDATED'
  | 'TASK_DELETED'
  | 'TASK_ASSIGNED'
  | 'SUBTASK_CREATED'
  | 'SUBTASK_UPDATED'
  | 'SUBTASK_DELETED'
  | 'SUBTASK_BLOCKED'
  | 'SUBTASK_UNBLOCKED'
  | 'COMMENT_CREATED'
  | 'COMMENT_DELETED'
  | 'ATTACHMENT_CREATED'
  | 'ATTACHMENT_DELETED';

export interface AuditLog {
  id: string;
  organizationId: string;
  actor: UserSummary;
  action: AuditAction;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  createdAt: ISODateString;
}

/* # Acciones autorizables. Espeja la matriz de ADR 002: añadir un permiso
 * es añadir una fila aquí y en el `PermissionService`, sin condicionales. */
export type Permission =
  | 'organization:update'
  | 'organization:delete'
  | 'member:invite'
  | 'member:remove'
  | 'member:update_role'
  | 'team:create'
  | 'team:update'
  | 'team:manage_members'
  | 'team:delete'
  | 'task:create'
  | 'task:assign'
  | 'task:update'
  | 'task:delete'
  | 'subtask:create'
  | 'subtask:update'
  | 'audit:read';

/* # Contexto con el que se evalúa una autorización: quién actúa y dónde. */
/* * `teamId` null = acción a nivel organización (p. ej. crear un equipo). */
export interface AuthorizationContext {
  userId: string;
  organizationId: string;
  teamId: string | null;
}

/* # Resultado de resolver qué puede hacer alguien en un contexto. */
/* * `effectiveRole` es `teamRole ?? organizationRole` (ADR 002). */
export interface EffectivePermissions {
  organizationRole: Role;
  teamRole: Role | null;
  effectiveRole: Role;
  permissions: Permission[];
}

/* # Límites del plan gratuito. Los valores (3 y 10) vienen de variables
 * de entorno, no van fijados aquí. */
export interface FreePlanLimits {
  maxOrganizationsPerUser: number;
  maxMembersPerOrganization: number;
}
