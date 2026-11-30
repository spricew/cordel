import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export const TEAM_DESCRIPTION_MAX_LENGTH = 280;

export class CreateTeamDto {
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  public name!: string;

  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  // Formato de URL: minúsculas, números y guiones entre letras/números.
  // Sin guiones al inicio, al final ni seguidos (ver ADR 003).
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'El slug solo puede contener letras minúsculas, números y guiones intermedios',
  })
  public slug!: string;

  @Transform(({ value }: { value: unknown }): unknown => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  })
  @IsOptional()
  @IsString()
  @MaxLength(TEAM_DESCRIPTION_MAX_LENGTH)
  public description?: string;

  // Miembros de la organización que entran al equipo desde el inicio.
  // El creador siempre se agrega como OWNER, aunque no venga en la lista.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  public memberIds?: string[];
}
