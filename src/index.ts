import { connectDb, withTenantDb } from "./db";
import type { Env } from "./db";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

async function handleHealth(env: Env): Promise<Response> {
  const client = await connectDb(env);
  try {
    const r = await client.query(
      "SELECT now() AS now, current_user AS db_user"
    );
    return json({
      ok: true,
      environment: env.ENVIRONMENT,
      db: r.rows[0],
    });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  } finally {
    await client.end().catch(() => {});
  }
}

async function handleDemoRestaurant(env: Env): Promise<Response> {
  try {
    const data = await withTenantDb(
      env,
      env.DEMO_RESTAURANT_ID,
      async (client) => {
        const restaurant = await client.query(
          "SELECT id, slug, name, plan, status FROM restaurants WHERE id = current_restaurant_id()"
        );
        const config = await client.query(
          "SELECT description, phone, city, country, currency FROM restaurant_configs"
        );
        const products = await client.query(
          "SELECT id, name, slug, base_price FROM products ORDER BY display_order"
        );
        return {
          restaurant: restaurant.rows[0] ?? null,
          config: config.rows[0] ?? null,
          products: products.rows,
        };
      }
    );
    return json({ ok: true, ...data });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
}

async function handleRlsTest(env: Env): Promise<Response> {
  const client = await connectDb(env);
  try {
    const r = await client.query(
      "SELECT count(*)::int AS nb FROM products"
    );
    const u = await client.query("SELECT current_user");
    return json({
      ok: true,
      note: "Sans contexte restaurant, RLS doit renvoyer 0",
      products_visible: r.rows[0].nb,
      db_user: u.rows[0].current_user,
    });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  } finally {
    await client.end().catch(() => {});
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname;

    if (path === "/api/health") return handleHealth(env);
    if (path === "/api/restaurant/demo") return handleDemoRestaurant(env);
    if (path === "/api/rls-test") return handleRlsTest(env);

    return json({
      ok: true,
      service: "denso-restaurant-engine-2v",
      routes: [
        "/api/health",
        "/api/restaurant/demo",
        "/api/rls-test",
      ],
    });
  },
};
