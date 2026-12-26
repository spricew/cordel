import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Post } from '@nestjs/common';
import type { AccountProfile, UserSummary } from '@cordel/types';
import { AuthService, type RegisteredUser, type LoggedUser } from './auth.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { EmailVerificationService } from './email-verification.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { CurrentUser } from './current-user.decorator.js';
import { SessionToken } from './session-token.decorator.js';
import { Public } from './public.decorator.js';

// Traduce HTTP a llamadas al servicio. No sabe de base de
// datos ni de hashes; solo recibe el DTO (ya validado) y devuelve.
// Vive en POST /api/v1/auth/register (prefijo global + "auth").
@Controller('auth')
export class AuthController {
  public constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
    private readonly emailVerification: EmailVerificationService,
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
  public me(@CurrentUser() user: UserSummary): Promise<AccountProfile> {
    return this.auth.getProfile(user.id);
  }

  @Patch('me')
  public updateMe(
    @CurrentUser() user: UserSummary,
    @Body() dto: UpdateProfileDto,
  ): Promise<AccountProfile> {
    return this.auth.updateProfile(user.id, dto);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  public changePassword(
    @CurrentUser() user: UserSummary,
    @SessionToken() token: string,
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    return this.auth.changePassword(user.id, token, dto);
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

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  public verifyEmail(@Body() dto: VerifyEmailDto): Promise<void> {
    return this.emailVerification.verify(dto.token);
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.NO_CONTENT)
  public resendVerification(@CurrentUser() user: UserSummary): Promise<void> {
    return this.emailVerification.resend(user.id);
  }
}
