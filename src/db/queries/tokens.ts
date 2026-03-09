import { db } from "../index.js";
import { NewRefreshToken, refresh_tokens } from "../schema.js";
import { eq, and, gt, isNull } from "drizzle-orm";

export async function createRefreshToken(refreshToken: NewRefreshToken) {
  const [result] = await db
    .insert(refresh_tokens)
    .values(refreshToken)
    .returning();
  return result;
}

export async function getUserFromRefreshToken(token: string) {
  const [result] = await db
    .select()
    .from(refresh_tokens)
    .where(
      and(
        eq(refresh_tokens.token, token),
        isNull(refresh_tokens.revoked_at),
        gt(refresh_tokens.expires_at, new Date())
      )
    );
  return result;
}

export async function revokeRefreshToken(token: string) {
  await db
    .update(refresh_tokens)
    .set({
      revoked_at: new Date(),
      updated_at: new Date(),
    })
    .where(eq(refresh_tokens.token, token));
}