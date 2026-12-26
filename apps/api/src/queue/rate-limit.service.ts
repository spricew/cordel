import { HttpException, Inject, Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';
import { REDIS_CONNECTION } from './queue.tokens.js';

/* Rate limiting contra Redis (ventana fija con INCR + EXPIRE):
 * - Login: 5 fallos por email en 15 minutos → 429.
 * - Aceptar invitación: 10 fallos por usuario en 15 minutos → 429
 *   para impedir fuerza bruta o sondeo de tokens.
 * - Pedir recuperación de contraseña: 5 solicitudes por email en 15
 *   minutos → 429, para no convertir el formulario en un cañón de correos.
 * - Reenviar verificación de correo: 5 solicitudes por usuario en 15
 *   minutos → 429, por la misma razón. */
const LOGIN_MAX_FAILURES = 5;
const INVITE_ACCEPT_MAX_FAILURES = 10;
const PASSWORD_RESET_MAX_REQUESTS = 5;
const EMAIL_VERIFICATION_MAX_REQUESTS = 5;
const WINDOW_SECONDS = 15 * 60;

@Injectable()
export class RateLimitService {
  public constructor(@Inject(REDIS_CONNECTION) private readonly redis: Redis) {}

  private loginKey(email: string): string {
    return `rl:login:${email.toLowerCase()}`;
  }

  private inviteAcceptKey(userId: string): string {
    return `rl:invite-accept:${userId}`;
  }

  private passwordResetKey(email: string): string {
    return `rl:password-reset:${email.toLowerCase()}`;
  }

  private emailVerificationKey(userId: string): string {
    return `rl:email-verification:${userId}`;
  }

  private async assertBelowLimit(
    key: string,
    maxFailures: number,
    message = 'Demasiados intentos fallidos. Espera unos minutos e intenta de nuevo.',
  ): Promise<void> {
    const fails = await this.redis.get(key);
    if (fails !== null && Number(fails) >= maxFailures) {
      throw new HttpException(message, 429);
    }
  }

  private async incrementCounter(key: string): Promise<void> {
    const fails = await this.redis.incr(key);
    if (fails === 1) {
      await this.redis.expire(key, WINDOW_SECONDS);
    }
  }

  // Se llama ANTES de verificar credenciales: si el email ya quemó sus
  // intentos, ni siquiera se mira la contraseña.
  public async allowLoginAttempt(email: string): Promise<void> {
    await this.assertBelowLimit(this.loginKey(email), LOGIN_MAX_FAILURES);
  }

  public async registerLoginFailure(email: string): Promise<void> {
    await this.incrementCounter(this.loginKey(email));
  }

  public async registerLoginSuccess(email: string): Promise<void> {
    await this.redis.del(this.loginKey(email));
  }

  public async allowInviteAcceptAttempt(userId: string): Promise<void> {
    await this.assertBelowLimit(this.inviteAcceptKey(userId), INVITE_ACCEPT_MAX_FAILURES);
  }

  public async registerInviteAcceptFailure(userId: string): Promise<void> {
    await this.incrementCounter(this.inviteAcceptKey(userId));
  }

  public async registerInviteAcceptSuccess(userId: string): Promise<void> {
    await this.redis.del(this.inviteAcceptKey(userId));
  }

  public async allowPasswordResetRequest(email: string): Promise<void> {
    await this.assertBelowLimit(
      this.passwordResetKey(email),
      PASSWORD_RESET_MAX_REQUESTS,
      'Demasiadas solicitudes. Espera unos minutos e intenta de nuevo.',
    );
  }

  public async registerPasswordResetRequest(email: string): Promise<void> {
    await this.incrementCounter(this.passwordResetKey(email));
  }

  public async allowEmailVerificationRequest(userId: string): Promise<void> {
    await this.assertBelowLimit(
      this.emailVerificationKey(userId),
      EMAIL_VERIFICATION_MAX_REQUESTS,
      'Demasiadas solicitudes. Espera unos minutos e intenta de nuevo.',
    );
  }

  public async registerEmailVerificationRequest(userId: string): Promise<void> {
    await this.incrementCounter(this.emailVerificationKey(userId));
  }
}
