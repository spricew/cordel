import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AuthService, type RegisteredUser, type LoggedUser } from './auth.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { CurrentUser } from './current-user.decorator.js';
import { SessionToken } from './session-token.decorator.js';
import type { UserSummary } from '@cordel/types';
import { Public } from './public.decorator.js';

// Traduce HTTP a llamadas al servicio. No sabe de base de
// datos ni de hashes; solo recibe el DTO (ya validado) y devuelve.
// Vive en POST /api/v1/auth/register (prefijo global + "auth").
@Controller('auth')
export class AuthController {
  public constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
  ) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  public register(@Body() dto: RegisterDto): Promise<RegisteredUser> {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  public login(@Body() dto: LoginDto): Promise<LoggedUser> {
    return this.auth.login(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  public logout(@SessionToken() token: string): Promise<void> {
    return this.auth.logout(token);
  }

  @Get('me')
  public me(@CurrentUser() user: UserSummary): UserSummary {
    return user;
  }

  // Respuesta idéntica exista o no la cuenta: el formulario no sirve
  // para descubrir correos registrados.
  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  public async forgotPassword(@Body() dto: ForgotPasswordDto): Promise<{ message: string }> {
    await this.passwordReset.request(dto.email);
    return { message: 'Si el correo está registrado, enviamos un enlace de recuperación.' };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  public resetPassword(@Body() dto: ResetPasswordDto): Promise<void> {
    return this.passwordReset.reset(dto.token, dto.password);
  }
}
