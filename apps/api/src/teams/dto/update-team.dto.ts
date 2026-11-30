import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { TEAM_DESCRIPTION_MAX_LENGTH } from './create-team.dto.js';

export class UpdateTeamDto {
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  public name?: string;

  // Cadena vacía borra la descripción (queda en null).
  @Transform(({ value }: { value: unknown }): unknown => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @IsOptional()
  @IsString()
  @MaxLength(TEAM_DESCRIPTION_MAX_LENGTH)
  public description?: string | null;
}
