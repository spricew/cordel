import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

// Body de POST /api/v1/auth/reset-password: el token que llegó por email
// y la contraseña nueva. Los límites coinciden con el registro.
export class ResetPasswordDto {
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El token debe ser texto' })
  @MinLength(1, { message: 'El token es obligatorio' })
  @MaxLength(256, { message: 'El token no es válido' })
  public token!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  public password!: string;
}
