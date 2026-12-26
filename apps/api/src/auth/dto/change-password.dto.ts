import { IsString, MaxLength, MinLength } from 'class-validator';

// Body de POST /api/v1/auth/change-password: exige la contraseña actual
// para confirmar que quien cambia la clave controla la sesión.
export class ChangePasswordDto {
  @IsString({ message: 'La contraseña actual debe ser texto' })
  @MinLength(1, { message: 'La contraseña actual es obligatoria' })
  @MaxLength(72, { message: 'La contraseña actual no es válida' })
  public currentPassword!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  public newPassword!: string;
}
