import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';

// Body de POST /api/v1/auth/forgot-password. La respuesta es la misma
// exista o no la cuenta, para no filtrar qué correos están registrados.
export class ForgotPasswordDto {
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail({}, { message: 'El correo no tiene un formato válido' })
  public email!: string;
}
