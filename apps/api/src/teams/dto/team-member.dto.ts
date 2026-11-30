import { Transform } from 'class-transformer';
import { IsEnum, IsString, MinLength } from 'class-validator';
import type { Role } from '@cordel/types';

// OWNER queda reservado al creador del equipo; el resto se gestiona
// como ADMIN o MEMBER desde la página del equipo.
export const TEAM_MEMBER_ROLES = ['ADMIN', 'MEMBER'] as const satisfies readonly Role[];

export class AddTeamMemberDto {
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El usuario es obligatorio' })
  @MinLength(1, { message: 'El usuario es obligatorio' })
  public userId!: string;

  @IsEnum(TEAM_MEMBER_ROLES, { message: 'El rol debe ser ADMIN o MEMBER' })
  public role!: (typeof TEAM_MEMBER_ROLES)[number];
}

export class UpdateTeamMemberRoleDto {
  @IsEnum(TEAM_MEMBER_ROLES, { message: 'El rol debe ser ADMIN o MEMBER' })
  public role!: (typeof TEAM_MEMBER_ROLES)[number];
}
