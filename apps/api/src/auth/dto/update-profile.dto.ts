import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

// Body de PATCH /api/v1/auth/me. Solo el nombre es editable.
export class UpdateProfileDto {
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El nombre debe ser texto' })
  @MinLength(1, { message: 'El nombre es obligatorio' })
  @MaxLength(100, { message: 'El nombre no puede superar los 100 caracteres' })
  public name!: string;
}
