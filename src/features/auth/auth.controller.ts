import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  Logger,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import type { Response } from 'express';
import {
  AuthenticatedRequest,
  AuthenticatedUser,
} from '../../domain/auth/authenticated-user';
import { STATUS } from '../../domain/users/enum/status';
import { Users } from '../../domain/users/users';
import { SessionAuthGuard } from '../../infrastructure/auth/session-auth.guard';
import {
  SESSION_COOKIE_NAME,
  SessionTokenService,
} from '../../infrastructure/auth/session-token.service';
import { isUniqueConstraintError } from '../../infrastructure/database/database-error.util';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_LENGTH = 128;
const MAX_FIELD_LENGTH = 255;

interface RegisterBody {
  email?: string;
  password?: string;
  firstName?: string;
  lastName?: string;
}

interface LoginBody {
  email?: string;
  password?: string;
}

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly em: EntityManager,
    private readonly tokenService: SessionTokenService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() body: RegisterBody,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: AuthenticatedUser; accessToken: string }> {
    const email = body?.email?.trim().toLowerCase();
    const password = body?.password;
    const firstName = body?.firstName?.trim();
    const lastName = body?.lastName?.trim();

    if (!email || email.length > MAX_FIELD_LENGTH || !EMAIL_REGEX.test(email)) {
      throw new BadRequestException('A valid email is required');
    }
    if (
      typeof password !== 'string' ||
      password.length < MIN_PASSWORD_LENGTH ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      throw new BadRequestException(
        `password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters`,
      );
    }
    if (!firstName || firstName.length > MAX_FIELD_LENGTH) {
      throw new BadRequestException(
        `firstName is required and must be at most ${MAX_FIELD_LENGTH} characters`,
      );
    }
    if (lastName && lastName.length > MAX_FIELD_LENGTH) {
      throw new BadRequestException(
        `lastName must be at most ${MAX_FIELD_LENGTH} characters`,
      );
    }

    const existing = await this.em.findOne(Users, { email });
    if (existing) {
      throw new ConflictException('A user with this email already exists');
    }

    const user = new Users();
    user.email = email;
    user.firstName = firstName;
    if (lastName) {
      user.lastName = lastName;
    }
    user.passwordHash = await this.tokenService.hashPassword(password);
    user.status = STATUS.ACTIVE;

    this.em.persist(user);
    try {
      await this.em.flush();
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('A user with this email already exists');
      }
      throw error;
    }

    return this.issueSession(user, res);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: LoginBody,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: AuthenticatedUser; accessToken: string }> {
    const email = body?.email?.trim().toLowerCase();
    const password = body?.password;

    if (!email || typeof password !== 'string' || password.length === 0) {
      throw new BadRequestException('email and password are required');
    }

    const user = await this.em.findOne(Users, { email });
    const passwordValid = user
      ? await this.tokenService.verifyPassword(password, user.passwordHash)
      : false;

    if (!user || user.status !== STATUS.ACTIVE || !passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.issueSession(user, res);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response): { ok: true } {
    res.clearCookie(SESSION_COOKIE_NAME, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  me(@Req() req: AuthenticatedRequest): AuthenticatedUser {
    return req.user;
  }

  private issueSession(
    user: Users,
    res: Response,
  ): { user: AuthenticatedUser; accessToken: string } {
    const authUser: AuthenticatedUser = {
      id: user.id,
      uuid: user.uuid,
      email: user.email,
    };

    let accessToken: string;
    try {
      accessToken = this.tokenService.signToken(authUser);
    } catch (error) {
      this.logger.error('Failed to sign session token', error);
      throw new InternalServerErrorException('Authentication misconfigured');
    }

    res.cookie(SESSION_COOKIE_NAME, accessToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return { user: authUser, accessToken };
  }
}
