import { Transform } from 'class-transformer';
import { IsEnum, IsString, MinLength } from 'class-validator';
import type { Role } from '@cordel/types';

// OWNER no se asigna con un PATCH: la propiedad se transfiere con
// POST /organizations/:slug/transfer-ownership y reglas propias.
export const ORGANIZATION_MEMBER_ROLES = ['ADMIN', 'MEMBER'] as const satisfies readonly Role[];

export class UpdateOrganizationMemberRoleDto {
  @IsEnum(ORGANIZATION_MEMBER_ROLES, { message: 'El rol debe ser ADMIN o MEMBER' })
  public role!: (typeof ORGANIZATION_MEMBER_ROLES)[number];
}

export class TransferOwnershipDto {
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El usuario es obligatorio' })
  @MinLength(1, { message: 'El usuario es obligatorio' })
  public userId!: string;
}
