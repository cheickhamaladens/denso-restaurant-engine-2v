import { Client } from "pg";
import type { Env } from "./db";

export const SESSION_COOKIE = "denso_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 jours

export interface SessionUser {
  userId: string;
  isDensoAdmin: boolean;
  expiresAt: string;
  tokenHash: string;
}

export interface Access {
  isOwner: boolean;
  isCook: boolean;
  isServer: boolean;
  isDensoAdmin: boolean;
}

async function conn(env: Env): Promise<Client> {
  const c = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  await c.connect();
  return c;
}

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return toHex(new Uint8Array(hash));
}

export function generateSessionToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.get("cookie") || "";
  const out: Record<string, string> = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (!k) continue;
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

export function buildSessionCookie(token: string): string {
  return (
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; ` +
    `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SECONDS}`
  );
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`;
}

function getClientIp(req: Request): string | null {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf && /^[0-9a-fA-F:.]+$/.test(cf)) return cf;
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0].trim();
    if (/^[0-9a-fA-F:.]+$/.test(first)) return first;
  }
  return null;
}

export async function getSessionUser(req: Request, env: Env): Promise<SessionUser | null> {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token || token.length < 32) return null;

  const tokenHash = await sha256Hex(token);
  const c = await conn(env);
  try {
    const r = await c.query(
      "SELECT user_id, is_denso_admin, expires_at FROM auth_validate_session($1)",
      [tokenHash]
    );
    if (!r.rows.length) return null;
    const row = r.rows[0];
    return {
      userId: row.user_id,
      isDensoAdmin: Boolean(row.is_denso_admin),
      expiresAt: row.expires_at,
      tokenHash,
    };
  } finally {
    await c.end().catch(() => {});
  }
}

export interface LoginResult {
  ok: boolean;
  error?: string;
  token?: string;
  user?: {
    userId: string;
    isDensoAdmin: boolean;
    restaurantId: string | null;
    roleId: string | null;
  };
}

export async function loginUser(
  req: Request,
  env: Env,
  email: string,
  password: string
): Promise<LoginResult> {
  const token = generateSessionToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  const ip = getClientIp(req);
  const ua = (req.headers.get("user-agent") || "").slice(0, 300);

  const c = await conn(env);
  try {
    const r = await c.query(
      "SELECT user_id, is_denso_admin, restaurant_id, role_id, error FROM auth_login($1,$2,$3,$4::inet,$5,$6::timestamptz)",
      [email, password, tokenHash, ip, ua, expiresAt]
    );
    const row = r.rows[0];
    if (!row || row.error) {
      return { ok: false, error: row?.error || "login_failed" };
    }
    return {
      ok: true,
      token,
      user: {
        userId: row.user_id,
        isDensoAdmin: Boolean(row.is_denso_admin),
        restaurantId: row.restaurant_id,
        roleId: row.role_id,
      },
    };
  } finally {
    await c.end().catch(() => {});
  }
}

export async function logoutSession(req: Request, env: Env): Promise<void> {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return;

  const tokenHash = await sha256Hex(token);
  const c = await conn(env);
  try {
    await c.query("SELECT auth_logout($1)", [tokenHash]);
  } finally {
    await c.end().catch(() => {});
  }
}

export async function getAccess(
  env: Env,
  userId: string,
  restaurantId: string
): Promise<Access> {
  const c = await conn(env);
  try {
    const r = await c.query(
      "SELECT is_owner, is_cook, is_server, is_denso_admin FROM auth_get_access($1::uuid,$2::uuid)",
      [userId, restaurantId]
    );
    const row = r.rows[0];
    return {
      isOwner: Boolean(row?.is_owner),
      isCook: Boolean(row?.is_cook),
      isServer: Boolean(row?.is_server),
      isDensoAdmin: Boolean(row?.is_denso_admin),
    };
  } finally {
    await c.end().catch(() => {});
  }
}

export function safeRedirect(target: string | null | undefined): string {
  if (!target) return "/";
  if (!target.startsWith("/")) return "/";
  if (target.startsWith("//")) return "/";
  if (target.includes("\\")) return "/";
  return target;
}
