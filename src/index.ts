import { Env, bundle, featured, menu, product, orders, order, stats, rid } from "./db";
import {
  homePage, menuPage, productPage, cartPage,
  trackingPage, contactPage, reservationPage, notFound,
} from "./pages-public";
import { dashboardPage, proOrdersPage, kitchenPage, servicePage } from "./pages-pro";
import { densoAdminPage } from "./denso-admin";
import { json, health, rlsTest, createOrderApi, createResApi, updateOrderStatusApi } from "./api";
import {
  getSessionUser, getAccess, loginUser, logoutSession,
  buildSessionCookie, clearSessionCookie, safeRedirect, parseCookies,
} from "./auth";
import { loginPage } from "./pages-login";
import {
  checkoutPage, proMenuAdmin, saveProduct, proReservations, saveReservation,
  proCatalog, saveCatalog, scanTable, tableFromCode, saveTable, proTables, qrPage,
} from "./features";

// Statuts que chaque métier a le droit de demander
const KITCHEN_STATUSES = ["accepted", "preparing", "ready"];
const SERVICE_STATUSES = ["served"];

// Noms courts affichés dans l'adresse ; les anciens redirigent vers eux
const SHORT = new Map([["proprietaire", "patron"], ["cuisine", "cuisinier"], ["service", "serveur"]]);
const LONG = new Map(Array.from(SHORT, ([long, short]) => [short, long]));

const H = (html: string, status = 200): Response =>
  new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });

function redirectTo(location: string, cookie?: string): Response {
  const headers: Record<string, string> = { location };
  if (cookie) headers["set-cookie"] = cookie;
  return new Response(null, { status: 302, headers });
}

function redirectToLogin(req: Request): Response {
  const u = new URL(req.url);
  const next = encodeURIComponent(u.pathname + u.search);
  return redirectTo(u.origin + "/login?next=" + next);
}

// Refuse les envois venant d'un autre site (protection CSRF)
function isCrossSite(req: Request): boolean {
  if (req.method === "GET" || req.method === "HEAD") return false;
  const origin = req.headers.get("origin");
  return origin !== null && origin !== new URL(req.url).origin;
}

function isPrivatePath(path: string): boolean {
  const parts = path.split("/").filter(Boolean);
  return (
    path === "/login" || path === "/logout" || path === "/denso" ||
    path.startsWith("/api/") ||
    ["proprietaire", "patron", "cuisine", "cuisinier", "service", "serveur", "suivi", "commande", "t"].includes(parts[1] || "")
  );
}

function secure(res: Response, path: string): Response {
  const out = new Response(res.body, res);
  out.headers.set("x-content-type-options", "nosniff");
  out.headers.set("x-frame-options", "DENY");
  out.headers.set("referrer-policy", "same-origin");
  out.headers.set("strict-transport-security", "max-age=31536000");
  if (isPrivatePath(path)) out.headers.set("cache-control", "no-store");
  return out;
}

async function handle(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname;
  const m = req.method;

  if (isCrossSite(req)) return json({ ok: false, error: "forbidden_origin" }, 403);

  // ---------- Auth ----------
  if (path === "/login" && m === "GET") {
    const next = safeRedirect(url.searchParams.get("next") || "/");
    return H(loginPage({ next }));
  }

  if (path === "/login" && m === "POST") {
    const form = await req.formData();
    const email = String(form.get("email") || "").trim().toLowerCase();
    const password = String(form.get("password") || "");
    const next = safeRedirect(String(form.get("next") || "/"));

    const result = await loginUser(req, env, email, password);
    if (!result.ok || !result.token) {
      return H(loginPage({ error: result.error, next, email }), 401);
    }
    return redirectTo(next, buildSessionCookie(result.token));
  }

  if (path === "/logout" && (m === "POST" || m === "GET")) {
    await logoutSession(req, env);
    return redirectTo("/login", clearSessionCookie());
  }

  // ---------- API publique ----------
  if (path === "/api/health") return await health(env);
  if (path === "/api/orders" && m === "POST") {
    const body: any = await req.json();
    // Le code de table vient uniquement du cookie
    body.qr_code = parseCookies(req)["denso_qr_" + String(body.restaurant_slug || "")] || "";
    return await createOrderApi(env, body);
  }
  if (path === "/api/reservations" && m === "POST") return await createResApi(env, await req.json());

  // ---------- Diagnostic : admin DENSO uniquement ----------
  if (path === "/api/rls-test") {
    const user = await getSessionUser(req, env);
    if (!user || !user.isDensoAdmin) return json({ ok: false, error: "unknown_endpoint" }, 404);
    return await rlsTest(env);
  }

  // ---------- API protégée : statut de commande ----------
  if (path === "/api/orders/status" && m === "POST") {
    const user = await getSessionUser(req, env);
    if (!user) return json({ ok: false, error: "unauthorized" }, 401);
    const body: any = await req.json();
    const slug = String(body.restaurant_slug || "");
    const restaurantId = await rid(env, slug);
    if (!restaurantId) return json({ ok: false, error: "restaurant_not_found" }, 404);

    const access = await getAccess(env, user.userId, restaurantId);
    const status = String(body.status || "");
    const allowed =
      access.isOwner || access.isDensoAdmin ||
      (access.isCook && KITCHEN_STATUSES.includes(status)) ||
      (access.isServer && SERVICE_STATUSES.includes(status));
    if (!allowed) return json({ ok: false, error: "forbidden" }, 403);

    return await updateOrderStatusApi(env, body);
  }

  if (path.startsWith("/api/")) return json({ ok: false, error: "unknown_endpoint" }, 404);

  // ---------- Pages spéciales ----------
  if (path === "/denso") {
    const user = await getSessionUser(req, env);
    if (!user) return redirectToLogin(req);
    if (!user.isDensoAdmin) return H(notFound(), 404);
    return H(densoAdminPage());
  }
  if (path === "/" || path === "") return Response.redirect(url.origin + "/demo", 302);

  // ---------- Pages restaurant ----------
  const parts = path.split("/").filter(Boolean);
  if (!parts.length) return H(notFound(), 404);

  const slug = parts[0];
  const short = SHORT.get(parts[1]);
  if (short && m === "GET") {
    return redirectTo("/" + [slug, short, ...parts.slice(2)].join("/") + url.search);
  }
  const long = LONG.get(parts[1]);
  if (long) parts[1] = long;
  const b = await bundle(env, slug);
  if (!b || !b.restaurant) return H(notFound(), 404);
  const { restaurant: r, config: cfg } = b;

  // Public
  if (parts.length === 1) return H(homePage(r, cfg, await featured(env, slug)));

  if (parts[1] === "menu" && parts.length === 2) {
    const d = await menu(env, slug);
    return H(menuPage(r, cfg, d.categories, d.products));
  }

  if (parts[1] === "menu" && parts[2]) {
    const d = await product(env, slug, parts[2]);
    if (!d.product) return H(notFound(), 404);
    return H(productPage(r, cfg, d.product, d.options, d.extras));
  }

  if (parts[1] === "panier") return H(cartPage(r, cfg));
  if (parts[1] === "commande") {
    const table = await tableFromCode(env, b.id, parseCookies(req)["denso_qr_" + r.slug] || "");
    return H(checkoutPage(r, cfg, table || ""));
  }

  // Scan d'un QR code de table
  if (parts[1] === "t" && parts[2]) {
    if (!(await scanTable(env, b.id, parts[2]))) return H(notFound(), 404);
    return redirectTo(`/${r.slug}/menu`, `denso_qr_${r.slug}=${parts[2]}; Path=/; Max-Age=10800; HttpOnly; Secure; SameSite=Lax`);
  }

  if (parts[1] === "suivi" && parts[2]) {
    const o = await order(env, slug, parts[2]);
    return H(trackingPage(r, cfg, o));
  }

  if (parts[1] === "contact") return H(contactPage(r, cfg));
  if (parts[1] === "reservation") return H(reservationPage(r, cfg));

  // Protégé : propriétaire
  if (parts[1] === "proprietaire") {
    const user = await getSessionUser(req, env);
    if (!user) return redirectToLogin(req);
    const access = await getAccess(env, user.userId, b.id);
    if (!access.isOwner && !access.isDensoAdmin) return H(notFound(), 404);
    if (parts.length === 2) return H(dashboardPage(r, cfg, await stats(env, slug)));
    if (parts[2] === "menu") {
      if (m === "POST") {
        const result = await saveProduct(env, b.id, await req.formData());
        return redirectTo(`/${r.slug}/proprietaire/menu?msg=${result}`);
      }
      return H(await proMenuAdmin(env, b.id, r, cfg, url.searchParams.get("msg")));
    }
    if (parts[2] === "reservations") {
      if (m === "POST") {
        const result = await saveReservation(env, b.id, await req.formData());
        return redirectTo(`/${r.slug}/proprietaire/reservations?msg=${result}`);
      }
      return H(await proReservations(env, b.id, r, cfg, url.searchParams.get("msg")));
    }
    if (parts[2] === "catalogue") {
      if (m === "POST") {
        const result = await saveCatalog(env, b.id, await req.formData());
        return redirectTo(`/${r.slug}/proprietaire/catalogue?msg=${result}`);
      }
      return H(await proCatalog(env, b.id, r, cfg, url.searchParams.get("msg")));
    }
    if (parts[2] === "tables") {
      if (parts[3] === "qr" && parts[4]) {
        const page = await qrPage(env, b.id, r, parts[4], url.origin);
        return page ? H(page) : H(notFound(), 404);
      }
      if (m === "POST") {
        const result = await saveTable(env, b.id, await req.formData());
        return redirectTo(`/${r.slug}/proprietaire/tables?msg=${result}`);
      }
      return H(await proTables(env, b.id, r, cfg, url.searchParams.get("msg")));
    }
    if (parts[2] === "commandes") return H(proOrdersPage(r, cfg, await orders(env, slug)));
    return H(notFound(), 404);
  }

  // Protégé : cuisine
  if (parts[1] === "cuisine") {
    const user = await getSessionUser(req, env);
    if (!user) return redirectToLogin(req);
    const access = await getAccess(env, user.userId, b.id);
    if (!access.isCook && !access.isOwner && !access.isDensoAdmin) return H(notFound(), 404);
    return H(kitchenPage(r, cfg, await orders(env, slug)));
  }

  // Protégé : service
  if (parts[1] === "service") {
    const user = await getSessionUser(req, env);
    if (!user) return redirectToLogin(req);
    const access = await getAccess(env, user.userId, b.id);
    if (!access.isServer && !access.isOwner && !access.isDensoAdmin) return H(notFound(), 404);
    return H(servicePage(r, cfg, await orders(env, slug)));
  }

  return H(notFound(), 404);
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const path = new URL(req.url).pathname;
    try {
      return secure(await handle(req, env), path);
    } catch (e: any) {
      console.error("request_failed", path, e?.message || e);
      return secure(json({ ok: false, error: "server_error" }, 500), path);
    }
  },
};
