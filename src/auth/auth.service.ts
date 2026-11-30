import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { IsNull, QueryFailedError, Repository } from 'typeorm';
import { AppError } from '../common/app-error';
import { expiresInToMs } from '../common/constants/auth';
import { PG_UNIQUE_VIOLATION } from '../common/constants/postgres-error-codes';
import { toStringOrEmpty, toTrimmedString } from '../common/utils/string.util';
import { RefreshToken } from '../entities/refresh-token.entity';
import { User } from '../entities/user.entity';
import {
  BCRYPT_COST,
  DUMMY_PASSWORD_HASH,
  REFRESH_TOKEN_BYTES,
} from './auth.constants';
import type { AuthTokens, JwtPayload, PublicUser } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokens: Repository<RefreshToken>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<PublicUser> {
    const name = toTrimmedString(dto?.name);
    const email = normalizeEmail(dto?.email);
    const password = toStringOrEmpty(dto?.password);
    if (!name || !email || !password) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Cần nhập đủ tên, email và mật khẩu',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (await this.users.existsBy({ email })) {
      throw emailTaken();
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    try {
      const user = await this.users.save(
        this.users.create({ name, email, passwordHash }),
      );
      return toPublicUser(user);
    } catch (err) {
      if (
        err instanceof QueryFailedError &&
        (err.driverError as { code?: string })?.code === PG_UNIQUE_VIOLATION
      ) {
        throw emailTaken();
      }
      throw err;
    }
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const email = normalizeEmail(dto?.email);
    const password = toStringOrEmpty(dto?.password);
    const user = email ? await this.findUserWithPasswordByEmail(email) : null;
    const ok = await bcrypt.compare(
      password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || !ok) {
      throw new AppError(
        'INVALID_CREDENTIALS',
        'Email hoặc mật khẩu không đúng',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return this.issueTokens(user);
  }

  async refresh(refreshToken: unknown): Promise<AuthTokens> {
    const invalid = new AppError(
      'INVALID_REFRESH_TOKEN',
      'Refresh token không hợp lệ, đã hết hạn hoặc đã bị thu hồi',
      HttpStatus.UNAUTHORIZED,
    );
    const token = toStringOrEmpty(refreshToken);
    if (!token) throw invalid;

    const stored = await this.findActiveRefreshToken(token);
    if (!stored || !(await this.revokeActiveRefreshToken(stored.id))) {
      throw invalid;
    }

    const user = await this.users.findOneBy({ id: stored.userId });
    if (!user) throw invalid;
    return this.issueTokens(user);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) {
      throw new AppError(
        'INVALID_TOKEN',
        'Token không hợp lệ hoặc đã hết hạn',
        HttpStatus.UNAUTHORIZED,
      );
    }
    return toPublicUser(user);
  }

  private async issueTokens(user: User): Promise<AuthTokens> {
    const payload: JwtPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };
    const accessToken = await this.jwt.signAsync(payload);
    const refreshToken = await this.createRefreshToken(user.id);
    return { accessToken, refreshToken };
  }

  private async createRefreshToken(userId: string): Promise<string> {
    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const ttlMs = expiresInToMs(
      this.config.getOrThrow<string>('JWT_REFRESH_EXPIRES_IN'),
    );
    await this.refreshTokens.save(
      this.refreshTokens.create({
        userId,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + ttlMs),
        revokedAt: null,
      }),
    );
    return refreshToken;
  }

  private findUserWithPasswordByEmail(email: string): Promise<User | null> {
    return this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  private async findActiveRefreshToken(
    token: string,
  ): Promise<RefreshToken | null> {
    const stored = await this.refreshTokens.findOneBy({
      tokenHash: sha256(token),
    });
    if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
      return null;
    }
    return stored;
  }

  private async revokeActiveRefreshToken(id: string): Promise<boolean> {
    const result = await this.refreshTokens.update(
      { id, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
    return Boolean(result.affected);
  }
}

export function toPublicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function emailTaken(): AppError {
  return new AppError(
    'EMAIL_TAKEN',
    'Email đã được sử dụng',
    HttpStatus.CONFLICT,
  );
}
