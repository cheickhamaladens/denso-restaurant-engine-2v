import { Client } from "pg";
import { Env, withDb, rid, createOrder, createRes } from "./db";

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

async function conn(env: Env): Promise<Client> {
  const c = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  await c.connect();
  return c;
}

export async function health(env: Env): Promise<Response> {
  const c = await conn(env);
  try {
    const r = await c.query("SELECT now() AS now, current_user AS db_user");
    return json({ ok: true, environment: env.ENVIRONMENT, db: r.rows[0] });
  } finally {
    await c.end().catch(() => {});
  }
}

export async function rlsTest(env: Env): Promise<Response> {
  const c = await conn(env);
  try {
    const r = await c.query("SELECT count(*)::int AS nb FROM products");
    return json({ ok: true, products_visible_without_context: r.rows[0].nb });
  } finally {
    await c.end().catch(() => {});
  }
}

export async function createOrderApi(env: Env, b: any): Promise<Response> {
  try {
    const o = await createOrder(env, b.restaurant_slug, b);
    return json({ ok: true, reference: o.reference, total: o.total });
  } catch (e: any) {
    return json({ ok: false, error: String(e.message || e) }, 400);
  }
}

export async function createResApi(env: Env, b: any): Promise<Response> {
  try {
    const r = await createRes(env, b.restaurant_slug, b);
    return json({ ok: true, reservation: r });
  } catch (e: any) {
    return json({ ok: false, error: String(e.message || e) }, 400);
  }
}

export async function updateOrderStatusApi(env: Env, b: any): Promise<Response> {
  try {
    const slug = String(b.restaurant_slug || "");
    const ref = String(b.reference || "");
    const status = String(b.status || "");
    const allowed = ["received", "accepted", "preparing", "ready", "served", "completed", "cancelled"];
    if (!slug || !ref || !allowed.includes(status)) {
      return json({ ok: false, error: "invalid_params" }, 400);
    }
    const id = await rid(env, slug);
    if (!id) return json({ ok: false, error: "restaurant_not_found" }, 404);

    const result = await withDb(env, id, async (c) => {
      const o = await c.query("SELECT id FROM orders WHERE reference=$1 LIMIT 1", [ref]);
      if (!o.rows.length) throw new Error("order_not_found");
      const orderId = o.rows[0].id;
      const now = new Date().toISOString();
      await c.query(
        `UPDATE orders SET
          status=$1,
          accepted_at=CASE WHEN $1='accepted' AND accepted_at IS NULL THEN $2::timestamptz ELSE accepted_at END,
          ready_at=CASE WHEN $1='ready' AND ready_at IS NULL THEN $2::timestamptz ELSE ready_at END,
          completed_at=CASE WHEN $1 IN ('served','completed') AND completed_at IS NULL THEN $2::timestamptz ELSE completed_at END,
          cancelled_at=CASE WHEN $1='cancelled' AND cancelled_at IS NULL THEN $2::timestamptz ELSE cancelled_at END
        WHERE id=$3`,
        [status, now, orderId]
      );
      await c.query(
        "INSERT INTO order_status_history (restaurant_id,order_id,status) VALUES ($1,$2,$3)",
        [id, orderId, status]
      );
      return { reference: ref, status };
    });
    return json({ ok: true, ...result });
  } catch (e: any) {
    return json({ ok: false, error: String(e.message || e) }, 400);
  }
}
