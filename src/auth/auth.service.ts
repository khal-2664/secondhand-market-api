import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { IsNull, Repository } from 'typeorm';
import { AppError } from '../common/app-error';
import { isUniqueViolation } from '../common/utils/db-error.util';
import { sha256 } from '../common/utils/hash.util';
import { isStrongPassword } from '../common/utils/password.util';
import {
  normalizeEmail,
  toStringOrEmpty,
  toTrimmedString,
} from '../common/utils/string.util';
import { expiresInToMs } from '../common/utils/time.util';
import { RefreshToken } from '../entities/refresh-token.entity';
import { User } from '../entities/user.entity';
import {
  BCRYPT_COST,
  DUMMY_PASSWORD_HASH,
  REFRESH_TOKEN_BYTES,
} from './auth.constants';
import {
  emailTakenError,
  invalidCredentialsError,
  invalidRefreshTokenError,
  invalidTokenError,
  weakPasswordError,
} from './auth.errors';
import { toPublicUser } from './auth.mapper';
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
    if (!isStrongPassword(password)) {
      throw weakPasswordError();
    }

    if (await this.users.existsBy({ email })) {
      throw emailTakenError();
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    try {
      const user = await this.users.save(
        this.users.create({ name, email, passwordHash }),
      );
      return toPublicUser(user);
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw emailTakenError();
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
      throw invalidCredentialsError();
    }

    return this.issueTokens(user);
  }

  async refresh(refreshToken: unknown): Promise<AuthTokens> {
    const token = toStringOrEmpty(refreshToken);
    if (!token) throw invalidRefreshTokenError();

    const stored = await this.findActiveRefreshToken(token);
    if (!stored || !(await this.revokeActiveRefreshToken(stored.id))) {
      throw invalidRefreshTokenError();
    }

    const user = await this.users.findOneBy({ id: stored.userId });
    if (!user) throw invalidRefreshTokenError();
    return this.issueTokens(user);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) {
      throw invalidTokenError();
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
