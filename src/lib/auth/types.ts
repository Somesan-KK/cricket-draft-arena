export interface AuthUserSummary {
  id: string;
  email: string | null;
  provider: string;
}

export interface UserProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuthState {
  configured: boolean;
  user: AuthUserSummary | null;
  profile: UserProfile | null;
}
