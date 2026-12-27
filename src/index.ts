import { Env, bundle, featured, menu, product, allProducts, orders, order, stats, rid } from "./db";
import {
  homePage, menuPage, productPage, cartPage, checkoutPage,
  trackingPage, contactPage, reservationPage, notFound,
} from "./pages-public";
import { dashboardPage, proMenuPage, proOrdersPage, kitchenPage, servicePage } from "./pages-pro";
import { densoAdminPage } from "./denso-admin";
import { json, health, rlsTest, createOrderApi, createResApi, updateOrderStatusApi } from "./api";
import {
  getSessionUser, getAccess, loginUser, logoutSession,
  buildSessionCookie, clearSessionCookie, safeRedirect,
} from "./auth";
import { loginPage } from "./pages-login";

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

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    const m = req.method;

    try {
      // ---------- Auth routes ----------
      if (path === "/login" && m === "GET") {
        const next = url.searchParams.get("next") || "/";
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

      // ---------- API public ----------
      if (path === "/api/health") return await health(env);
      if (path === "/api/rls-test") return await rlsTest(env);
      if (path === "/api/orders" && m === "POST") return await createOrderApi(env, await req.json());
      if (path === "/api/reservations" && m === "POST") return await createResApi(env, await req.json());

      // ---------- API protégée : changement de statut ----------
      if (path === "/api/orders/status" && m === "POST") {
        const user = await getSessionUser(req, env);
        if (!user) return json({ ok: false, error: "unauthorized" }, 401);
        const body = await req.json();
        const slug = String(body.restaurant_slug || "");
        const restaurantId = await rid(env, slug);
        if (!restaurantId) return json({ ok: false, error: "restaurant_not_found" }, 404);
        const access = await getAccess(env, user.userId, restaurantId);
        if (!access.isOwner && !access.isCook && !access.isServer && !access.isDensoAdmin) {
          return json({ ok: false, error: "forbidden" }, 403);
        }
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
      if (parts[1] === "commande") return H(checkoutPage(r, cfg));

      if (parts[1] === "suivi" && parts[2]) {
        const o = await order(env, slug, parts[2]);
        return H(trackingPage(r, cfg, o));
      }

      if (parts[1] === "contact") return H(contactPage(r, cfg));
      if (parts[1] === "reservation") return H(reservationPage(r, cfg));

      // Protected: proprietaire/*
      if (parts[1] === "proprietaire") {
        const user = await getSessionUser(req, env);
        if (!user) return redirectToLogin(req);
        const access = await getAccess(env, user.userId, b.id);
        if (!access.isOwner && !access.isDensoAdmin) return H(notFound(), 404);
        if (parts.length === 2) return H(dashboardPage(r, cfg, await stats(env, slug)));
        if (parts[2] === "menu") return H(proMenuPage(r, cfg, await allProducts(env, slug)));
        if (parts[2] === "commandes") return H(proOrdersPage(r, cfg, await orders(env, slug)));
        return H(notFound(), 404);
      }

      // Protected: cuisine
      if (parts[1] === "cuisine") {
        const user = await getSessionUser(req, env);
        if (!user) return redirectToLogin(req);
        const access = await getAccess(env, user.userId, b.id);
        if (!access.isCook && !access.isOwner && !access.isDensoAdmin) return H(notFound(), 404);
        return H(kitchenPage(r, cfg, await orders(env, slug)));
      }

      // Protected: service
      if (parts[1] === "service") {
        const user = await getSessionUser(req, env);
        if (!user) return redirectToLogin(req);
        const access = await getAccess(env, user.userId, b.id);
        if (!access.isServer && !access.isCook && !access.isOwner && !access.isDensoAdmin) return H(notFound(), 404);
        return H(servicePage(r, cfg, await orders(env, slug)));
      }

      return H(notFound(), 404);
    } catch (e: any) {
      return json({ ok: false, error: String(e.message || e) }, 500);
    }
  },
};
