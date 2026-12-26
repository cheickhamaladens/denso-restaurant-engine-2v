import { Env, bundle, featured, menu, product, allProducts, orders, order, stats } from "./db";
import {
  homePage, menuPage, productPage, cartPage, checkoutPage,
  trackingPage, contactPage, reservationPage, notFound,
} from "./pages-public";
import { dashboardPage, proMenuPage, proOrdersPage, kitchenPage, servicePage } from "./pages-pro";
import { densoAdminPage } from "./denso-admin";
import { json, health, rlsTest, createOrderApi, createResApi, updateOrderStatusApi } from "./api";

const H = (html: string, status = 200): Response =>
  new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    const m = req.method;

    try {
      // ---------- API ----------
      if (path === "/api/health") return await health(env);
      if (path === "/api/rls-test") return await rlsTest(env);
      if (path === "/api/orders" && m === "POST") return await createOrderApi(env, await req.json());
      if (path === "/api/orders/status" && m === "POST") return await updateOrderStatusApi(env, await req.json());
      if (path === "/api/reservations" && m === "POST") return await createResApi(env, await req.json());
      if (path.startsWith("/api/")) return json({ ok: false, error: "unknown_endpoint" }, 404);

      // ---------- Pages spéciales ----------
      if (path === "/denso") return H(densoAdminPage());
      if (path === "/" || path === "") return Response.redirect(url.origin + "/demo", 302);

      // ---------- Pages restaurant ----------
      const parts = path.split("/").filter(Boolean);
      if (!parts.length) return H(notFound(), 404);

      const slug = parts[0];
      const b = await bundle(env, slug);
      if (!b || !b.restaurant) return H(notFound(), 404);
      const { restaurant: r, config: cfg } = b;

      // /<slug>
      if (parts.length === 1) {
        return H(homePage(r, cfg, await featured(env, slug)));
      }

      // /<slug>/menu
      if (parts[1] === "menu" && parts.length === 2) {
        const d = await menu(env, slug);
        return H(menuPage(r, cfg, d.categories, d.products));
      }

      // /<slug>/menu/<productSlug>
      if (parts[1] === "menu" && parts[2]) {
        const d = await product(env, slug, parts[2]);
        if (!d.product) return H(notFound(), 404);
        return H(productPage(r, cfg, d.product, d.options, d.extras));
      }

      // /<slug>/panier
      if (parts[1] === "panier") return H(cartPage(r, cfg));

      // /<slug>/commande
      if (parts[1] === "commande") return H(checkoutPage(r, cfg));

      // /<slug>/suivi/<ref>
      if (parts[1] === "suivi" && parts[2]) {
        const o = await order(env, slug, parts[2]);
        return H(trackingPage(r, cfg, o));
      }

      // /<slug>/contact
      if (parts[1] === "contact") return H(contactPage(r, cfg));

      // /<slug>/reservation
      if (parts[1] === "reservation") return H(reservationPage(r, cfg));

      // /<slug>/proprietaire
      if (parts[1] === "proprietaire" && parts.length === 2) {
        return H(dashboardPage(r, cfg, await stats(env, slug)));
      }

      // /<slug>/proprietaire/menu
      if (parts[1] === "proprietaire" && parts[2] === "menu") {
        return H(proMenuPage(r, cfg, await allProducts(env, slug)));
      }

      // /<slug>/proprietaire/commandes
      if (parts[1] === "proprietaire" && parts[2] === "commandes") {
        return H(proOrdersPage(r, cfg, await orders(env, slug)));
      }

      // /<slug>/cuisine
      if (parts[1] === "cuisine") {
        return H(kitchenPage(r, cfg, await orders(env, slug)));
      }

      // /<slug>/service
      if (parts[1] === "service") {
        return H(servicePage(r, cfg, await orders(env, slug)));
      }

      return H(notFound(), 404);
    } catch (e: any) {
      return json({ ok: false, error: String(e.message || e) }, 500);
    }
  },
};
