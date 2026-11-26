import { and, eq, gt, isNull } from "@webradio/database";
import type { Database } from "@webradio/database";
import { refreshTokens, users } from "@webradio/database";
import type { LoginInput, RegisterInput } from "@webradio/shared";
import type { AppConfig } from "../config/env.js";
import { signAccessToken, type AuthUser } from "../utils/auth-guard.js";
import {
  generateOpaqueToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "../utils/password.js";

export interface AuthTokensResult {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export class AuthService {
  constructor(
    private readonly db: Database,
    private readonly config: AppConfig
  ) {}

  async register(input: RegisterInput): Promise<AuthTokensResult> {
    const existing = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);

    if (existing.length > 0) {
      const err = new Error("Cette adresse email est déjà utilisée.");
      (err as Error & { statusCode?: number }).statusCode = 409;
      throw err;
    }

    const [created] = await this.db
      .insert(users)
      .values({
        email: input.email,
        displayName: input.displayName,
        passwordHash: hashPassword(input.password),
        globalRole: "user",
      })
      .returning();

    const authUser: AuthUser = {
      id: created.id,
      email: created.email,
      displayName: created.displayName,
      globalRole: created.globalRole,
    };

    return this.issueSession(authUser);
  }

  async login(input: LoginInput): Promise<AuthTokensResult> {
    const [found] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);

    if (!found || !verifyPassword(input.password, found.passwordHash)) {
      const err = new Error("Email ou mot de passe incorrect.");
      (err as Error & { statusCode?: number }).statusCode = 401;
      throw err;
    }

    if (found.status === "suspended") {
      const err = new Error("Ce compte a été suspendu par la modération.");
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    const authUser: AuthUser = {
      id: found.id,
      email: found.email,
      displayName: found.displayName,
      globalRole: found.globalRole,
    };

    return this.issueSession(authUser);
  }

  async refresh(rawRefreshToken: string): Promise<AuthTokensResult> {
    const tokenHash = sha256Hex(rawRefreshToken);
    const now = new Date();

    const [record] = await this.db
      .select()
      .from(refreshTokens)
      .where(
        and(
          eq(refreshTokens.tokenHash, tokenHash),
          isNull(refreshTokens.revokedAt),
          gt(refreshTokens.expiresAt, now)
        )
      )
      .limit(1);

    if (!record) {
      const err = new Error("Session expirée ou invalide.");
      (err as Error & { statusCode?: number }).statusCode = 401;
      throw err;
    }

    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, record.userId))
      .limit(1);

    if (!user || user.status === "suspended") {
      const err = new Error("Utilisateur introuvable ou suspendu.");
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    // Rotate refresh token atomically
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: now })
      .where(eq(refreshTokens.id, record.id));

    return this.issueSession({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      globalRole: user.globalRole,
    });
  }

  async revokeRefreshToken(rawRefreshToken: string): Promise<void> {
    const tokenHash = sha256Hex(rawRefreshToken);
    await this.db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(eq(refreshTokens.tokenHash, tokenHash));
  }

  async getUserProfile(userId: string) {
    const [user] = await this.db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        globalRole: users.globalRole,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return user ?? null;
  }

  private async issueSession(user: AuthUser): Promise<AuthTokensResult> {
    const accessToken = signAccessToken(user, this.config);
    const refreshToken = generateOpaqueToken(32);
    const expiresAt = new Date(
      Date.now() + this.config.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000
    );

    await this.db.insert(refreshTokens).values({
      userId: user.id,
      tokenHash: sha256Hex(refreshToken),
      expiresAt,
    });

    return { user, accessToken, refreshToken };
  }
}
