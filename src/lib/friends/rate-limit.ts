import type { SupabaseClient } from "@supabase/supabase-js";

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export interface DurableRateLimitDecision extends RateLimitDecision {
  ok: boolean;
  remaining?: number;
}

export type FriendRateLimitActionBucket = "lookup" | "request";
export type DurableFriendRateLimitBucket = "username_lookup" | "friend_request";

export interface FriendsRateLimiter {
  consume: (
    userId: string,
    bucket: FriendRateLimitActionBucket,
    nowMs?: number,
  ) => RateLimitDecision;
}

export const DURABLE_RATE_LIMIT_MAP: Record<
  FriendRateLimitActionBucket,
  DurableFriendRateLimitBucket
> = {
  lookup: "username_lookup",
  request: "friend_request",
};

const DEFAULT_LIMITS: Record<FriendRateLimitActionBucket, { max: number; windowMs: number }> = {
  // Optional fast-fail in-process cushion; authoritative enforcement lives in Postgres.
  lookup: { max: 20, windowMs: 60_000 },
  request: { max: 15, windowMs: 60_000 },
};

interface DurableRateLimitRpcRow {
  allowed: boolean;
  remaining: number;
  retry_after_seconds: number;
}

/**
 * Authoritative shared Postgres-backed rate limiter via `consume_friend_rate_limit`.
 * Fails closed on RPC or malformed response errors so rate limiting cannot be bypassed.
 */
export async function consumeDurableFriendRateLimit(
  adminClient: Pick<SupabaseClient, "rpc">,
  userId: string,
  bucket: FriendRateLimitActionBucket,
): Promise<DurableRateLimitDecision> {
  const dbBucket = DURABLE_RATE_LIMIT_MAP[bucket];
  const { data, error } = await adminClient.rpc("consume_friend_rate_limit", {
    p_user_id: userId,
    p_bucket: dbBucket,
  });

  if (error) {
    return { ok: false, allowed: false, retryAfterSeconds: 0 };
  }

  const row = (Array.isArray(data) ? data[0] : data) as DurableRateLimitRpcRow | null | undefined;

  if (!row || typeof row.allowed !== "boolean") {
    return { ok: false, allowed: false, retryAfterSeconds: 0 };
  }

  if (!row.allowed) {
    const retryAfter =
      typeof row.retry_after_seconds === "number" && row.retry_after_seconds > 0
        ? row.retry_after_seconds
        : 60;
    return {
      ok: true,
      allowed: false,
      remaining: 0,
      retryAfterSeconds: retryAfter,
    };
  }

  return {
    ok: true,
    allowed: true,
    remaining: typeof row.remaining === "number" ? row.remaining : 0,
    retryAfterSeconds: 0,
  };
}

/**
 * Optional in-memory sliding-window rate limiter for single-worker defense-in-depth.
 * Never relied on as the security boundary across serverless instances.
 */
export function createFriendsRateLimiter(
  limits: Record<FriendRateLimitActionBucket, { max: number; windowMs: number }> = DEFAULT_LIMITS,
): FriendsRateLimiter {
  const hits = new Map<string, number[]>();

  return {
    consume(
      userId: string,
      bucket: FriendRateLimitActionBucket,
      nowMs = Date.now(),
    ): RateLimitDecision {
      const cfg = limits[bucket];
      const key = `${bucket}:${userId}`;
      const cutoff = nowMs - cfg.windowMs;
      const recent = (hits.get(key) ?? []).filter((ts) => ts > cutoff);

      if (recent.length >= cfg.max) {
        const oldest = recent[0] ?? nowMs;
        const retryAfterSeconds = Math.max(1, Math.ceil((oldest + cfg.windowMs - nowMs) / 1000));
        hits.set(key, recent);
        return { allowed: false, retryAfterSeconds };
      }

      recent.push(nowMs);
      hits.set(key, recent);

      // Bound map growth on long-lived workers
      if (hits.size > 500) {
        for (const [entryKey, timestamps] of hits.entries()) {
          const active = timestamps.filter((ts) => ts > cutoff);
          if (active.length === 0) {
            hits.delete(entryKey);
          }
        }
      }

      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
}

export const defaultFriendsRateLimiter = createFriendsRateLimiter();
