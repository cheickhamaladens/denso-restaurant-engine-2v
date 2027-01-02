import { Client } from "pg";
import { Env, withDb, rid, createOrder, createRes } from "./db";

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

// Les codes prévus sont montrés au client, les erreurs internes restent dans les logs
function failure(e: any): Response {
  const message = String(e?.message || e);
  if (/^[a-z_]+$/.test(message)) return json({ ok: false, error: message }, 400);
  console.error("api_failed", message);
  return json({ ok: false, error: "server_error" }, 500);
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
  } catch (e) {
    return failure(e);
  }
}

export async function createResApi(env: Env, b: any): Promise<Response> {
  try {
    const r = await createRes(env, b.restaurant_slug, b);
    return json({ ok: true, reservation: r });
  } catch (e) {
    return failure(e);
  }
}

// Depuis chaque statut, les seuls statuts suivants autorisés (jamais de retour en arrière)
const NEXT: Record<string, string[]> = {
  received: ["accepted", "preparing", "ready", "cancelled"],
  accepted: ["preparing", "ready", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served", "completed", "cancelled"],
  served: ["completed"],
  completed: [],
  cancelled: [],
};

export async function updateOrderStatusApi(env: Env, b: any): Promise<Response> {
  try {
    const slug = String(b.restaurant_slug || "");
    const ref = String(b.reference || "");
    const status = String(b.status || "");
    if (!slug || !ref || !Object.prototype.hasOwnProperty.call(NEXT, status)) {
      return json({ ok: false, error: "invalid_params" }, 400);
    }
    const id = await rid(env, slug);
    if (!id) return json({ ok: false, error: "restaurant_not_found" }, 404);

    await withDb(env, id, async (c) => {
      // FOR UPDATE : deux employés ne peuvent pas changer la commande en même temps
      const o = await c.query("SELECT id,status FROM orders WHERE reference=$1 LIMIT 1 FOR UPDATE", [ref]);
      if (!o.rows.length) throw new Error("order_not_found");
      const { id: orderId, status: current } = o.rows[0];
      if (current === status) return; // double appui : rien à refaire
      if (!(NEXT[current] || []).includes(status)) throw new Error("invalid_transition");

      await c.query(
        `UPDATE orders SET
          status=$1,
          accepted_at=CASE WHEN $3::boolean AND accepted_at IS NULL THEN now() ELSE accepted_at END,
          ready_at=CASE WHEN $4::boolean AND ready_at IS NULL THEN now() ELSE ready_at END,
          completed_at=CASE WHEN $5::boolean AND completed_at IS NULL THEN now() ELSE completed_at END,
          cancelled_at=CASE WHEN $6::boolean AND cancelled_at IS NULL THEN now() ELSE cancelled_at END
        WHERE id=$2`,
        [
          status,
          orderId,
          status === "accepted",
          status === "ready",
          status === "served" || status === "completed",
          status === "cancelled",
        ]
      );
      await c.query(
        "INSERT INTO order_status_history (restaurant_id,order_id,status) VALUES ($1,$2,$3)",
        [id, orderId, status]
      );
    });
    return json({ ok: true, reference: ref, status });
  } catch (e) {
    return failure(e);
  }
}
