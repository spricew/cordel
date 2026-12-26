import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

// Body de POST /api/v1/auth/verify-email: el token que llegó por email.
export class VerifyEmailDto {
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'El token debe ser texto' })
  @MinLength(1, { message: 'El token es obligatorio' })
  @MaxLength(256, { message: 'El token no es válido' })
  public token!: string;
}
