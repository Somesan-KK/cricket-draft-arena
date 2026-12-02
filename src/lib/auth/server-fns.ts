import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { AuthState, UserProfile } from "./types";

const profileUpdateSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]{3,24}$/, "Username must be 3–24 characters (letters, numbers, or _)."),
  display_name: z
    .string()
    .trim()
    .min(1, "Display name is required.")
    .max(50, "Display name must be 50 characters or fewer."),
  avatar_url: z
    .string()
    .trim()
    .max(500, "Avatar URL is too long.")
    .refine(
      (val) => val === "" || /^https?:\/\/.+/i.test(val),
      "Avatar URL must start with http:// or https://.",
    )
    .optional(),
});

export type UpdateProfileInput = z.infer<typeof profileUpdateSchema>;

export const getAuthStateFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<AuthState> => {
    const supabase = getSupabaseServerClient();
    if (!supabase) {
      return { configured: false, user: null, profile: null };
    }

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { configured: true, user: null, profile: null };
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url, created_at, updated_at")
      .eq("id", user.id)
      .maybeSingle<UserProfile>();

    const provider =
      typeof user.app_metadata?.["provider"] === "string"
        ? user.app_metadata["provider"]
        : "email";

    return {
      configured: true,
      user: {
        id: user.id,
        email: user.email ?? null,
        provider,
      },
      profile: profile ?? null,
    };
  },
);

export const signOutFn = createServerFn({ method: "POST" }).handler(async () => {
  const supabase = getSupabaseServerClient();
  if (!supabase) return { ok: true };
  await supabase.auth.signOut();
  return { ok: true };
});

export const updateProfileFn = createServerFn({ method: "POST" })
  .validator((data: unknown) => data)
  .handler(async ({ data }): Promise<{ ok: true; profile: UserProfile } | { ok: false; error: string }> => {
    const parsed = profileUpdateSchema.safeParse(data);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Please check your profile fields and try again.",
      };
    }

    const supabase = getSupabaseServerClient();
    if (!supabase) {
      return { ok: false, error: "Supabase is not configured in this environment." };
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { ok: false, error: "You must be signed in to update your profile." };
    }

    const valid = parsed.data;
    const avatarValue = valid.avatar_url && valid.avatar_url.length > 0 ? valid.avatar_url : null;

    const { data: updated, error: updateError } = await supabase
      .from("profiles")
      .update({
        username: valid.username,
        display_name: valid.display_name,
        avatar_url: avatarValue,
      })
      .eq("id", user.id)
      .select("id, username, display_name, avatar_url, created_at, updated_at")
      .single<UserProfile>();

    if (updateError) {
      if (updateError.code === "23505") {
        return { ok: false, error: "That username is already taken. Please choose another." };
      }
      return { ok: false, error: updateError.message || "Failed to update profile." };
    }

    return { ok: true, profile: updated };
  });
