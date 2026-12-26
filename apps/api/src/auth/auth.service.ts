import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import type { AccountProfile } from '@cordel/types';
import { PrismaService } from '../prisma/prisma.service.js';
import { RateLimitService } from '../queue/rate-limit.service.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import { EmailVerificationService } from './email-verification.service.js';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../prisma/generated/client.js';

export interface RegisteredUser {
  id: string;
  email: string;
  name: string;
}

export interface LoggedUser extends RegisteredUser {
  token: string;
  expiresAt: Date;
}

interface ProfileRow {
  id: string;
  email: string;
  name: string;
  emailVerifiedAt: Date | null;
}

function toAccountProfile(user: ProfileRow): AccountProfile {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
  };
}

// La lógica del registro. Recibe datos ya validados (el DTO pasó el
// ValidationPipe) y devuelve al usuario SIN el hash: el hash jamás sale.
@Injectable()
export class AuthService {
  public constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
    private readonly emailVerification: EmailVerificationService,
  ) {}

  public async register(dto: RegisterDto): Promise<RegisteredUser> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing !== null) {
      throw new ConflictException('Correo ya registrado');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { email: dto.email, name: dto.name, passwordHash },
    });

    // El aviso de verificación no bloquea el registro: si falla el envío,
    // la cuenta igual queda creada y se puede reenviar desde ajustes.
    await this.emailVerification.sendOnRegister(user);

    return { id: user.id, email: user.email, name: user.name };
  }

  public async login(dto: LoginDto): Promise<LoggedUser> {
    // Bruteforce: antes de mirar la contraseña, ¿este email ya quemó
    // sus intentos? (5 fallos en 15 min → 429, ver RateLimitService).
    await this.rateLimit.allowLoginAttempt(dto.email);

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      // Registrar el fallo AUNQUE el email no exista: el contador por
      // email es el que desanima el diccionario, no el usuario.
      await this.rateLimit.registerLoginFailure(dto.email);
      throw new UnauthorizedException('Credenciales inválidas');
    }

    await this.rateLimit.registerLoginSuccess(dto.email);

    const session = await this.prisma.session.create({
      data: {
        userId: user.id,
        token: randomUUID(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 días
      },
    });

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      token: session.token,
      expiresAt: session.expiresAt,
    };
  }

  public async logout(token: string): Promise<void> {
    try {
      await this.prisma.session.delete({ where: { token } });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('Sesión no encontrada');
      }
      throw error;
    }
  }

  public async getProfile(userId: string): Promise<AccountProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, emailVerifiedAt: true },
    });
    if (user === null) {
      throw new NotFoundException('Usuario no encontrado');
    }
    return toAccountProfile(user);
  }

  public async updateProfile(userId: string, dto: UpdateProfileDto): Promise<AccountProfile> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (existing === null) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { name: dto.name },
      select: { id: true, email: true, name: true, emailVerifiedAt: true },
    });
    return toAccountProfile(user);
  }

  public async changePassword(
    userId: string,
    sessionToken: string,
    dto: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
    if (user === null) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const matches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!matches) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash },
      });
      // Se conserva la sesión actual y se cierran las demás.
      await tx.session.deleteMany({
        where: { userId, token: { not: sessionToken } },
      });
    });
  }
}
