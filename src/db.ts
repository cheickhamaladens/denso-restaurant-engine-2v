import { Client } from "pg";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  ENVIRONMENT: string;
}

async function conn(env: Env): Promise<Client> {
  const c = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  await c.connect();
  return c;
}

export async function withDb<T>(
  env: Env,
  restaurantId: string,
  fn: (c: Client) => Promise<T>
): Promise<T> {
  const c = await conn(env);
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.restaurant_id',$1,true)", [restaurantId]);
    const r = await fn(c);
    await c.query("COMMIT");
    return r;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    await c.end().catch(() => {});
  }
}

export async function rid(env: Env, slug: string): Promise<string | null> {
  const c = await conn(env);
  try {
    const r = await c.query("SELECT resolve_restaurant_id($1) AS id", [slug]);
    return (r.rows[0] && r.rows[0].id) || null;
  } finally {
    await c.end().catch(() => {});
  }
}

export async function bundle(env: Env, slug: string) {
  const id = await rid(env, slug);
  if (!id) return null;
  return await withDb(env, id, async (c) => {
    const r = await c.query("SELECT * FROM restaurants WHERE id=current_restaurant_id()");
    const cfg = await c.query("SELECT * FROM restaurant_configs");
    return { id, restaurant: r.rows[0] || null, config: cfg.rows[0] || {} };
  });
}

export async function featured(env: Env, slug: string) {
  const id = await rid(env, slug);
  if (!id) return [];
  return await withDb(env, id, async (c) =>
    (await c.query(
      "SELECT id,name,slug,description,base_price,cover_image_url FROM products WHERE is_available=true AND is_archived=false ORDER BY is_featured DESC, display_order LIMIT 6"
    )).rows
  );
}

export async function menu(env: Env, slug: string) {
  const id = await rid(env, slug);
  if (!id) return { categories: [], products: [] };
  return await withDb(env, id, async (c) => ({
    categories: (await c.query(
      "SELECT id,name,display_order FROM categories WHERE is_visible=true AND is_archived=false ORDER BY display_order"
    )).rows,
    products: (await c.query(
      "SELECT id,category_id,name,slug,description,base_price,cover_image_url FROM products WHERE is_available=true AND is_archived=false ORDER BY display_order"
    )).rows,
  }));
}

export async function product(env: Env, slug: string, ps: string) {
  const id = await rid(env, slug);
  if (!id) return { product: null, options: [], extras: [] };
  return await withDb(env, id, async (c) => {
    const p = await c.query("SELECT * FROM products WHERE slug=$1 LIMIT 1", [ps]);
    if (!p.rows.length) return { product: null, options: [], extras: [] };
    const prod = p.rows[0];
    const opts = await c.query(
      "SELECT po.id,po.name,po.is_required,po.min_select,po.max_select,COALESCE(json_agg(json_build_object('id',pov.id,'label',pov.label,'price_delta',pov.price_delta) ORDER BY pov.display_order) FILTER (WHERE pov.id IS NOT NULL),'[]') AS values FROM product_options po LEFT JOIN product_option_values pov ON pov.option_id=po.id WHERE po.product_id=$1 GROUP BY po.id ORDER BY po.display_order",
      [prod.id]
    );
    const extras = await c.query(
      "SELECT id,name,price,max_quantity FROM product_extras WHERE product_id=$1 ORDER BY display_order",
      [prod.id]
    );
    return { product: prod, options: opts.rows, extras: extras.rows };
  });
}

export async function allProducts(env: Env, slug: string) {
  const id = await rid(env, slug);
  if (!id) return [];
  return await withDb(env, id, async (c) =>
    (await c.query("SELECT id,name,slug,base_price,is_available FROM products ORDER BY display_order")).rows
  );
}

export async function orders(env: Env, slug: string) {
  const id = await rid(env, slug);
  if (!id) return [];
  return await withDb(env, id, async (c) =>
    (await c.query(
      `SELECT o.id, o.reference, o.customer_name, o.customer_phone, o.order_type,
              o.status, o.total, o.created_at, o.customer_note,
        COALESCE(
          (SELECT json_agg(json_build_object(
            'name', oi.product_name,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price,
            'special_instructions', oi.special_instructions
          ) ORDER BY oi.id)
          FROM order_items oi WHERE oi.order_id = o.id),
          '[]'::json
        ) AS items
      FROM orders o
      ORDER BY o.created_at DESC
      LIMIT 50`
    )).rows
  );
}

export async function order(env: Env, slug: string, ref: string) {
  const id = await rid(env, slug);
  if (!id) return null;
  return await withDb(env, id, async (c) =>
    (await c.query("SELECT * FROM orders WHERE reference=$1 LIMIT 1", [ref])).rows[0] || null
  );
}

export async function stats(env: Env, slug: string) {
  const id = await rid(env, slug);
  if (!id) return {};
  return await withDb(env, id, async (c) =>
    (await c.query(
      "SELECT (SELECT count(*) FROM orders) AS orders_total,(SELECT COALESCE(SUM(total),0) FROM orders WHERE status<>'cancelled') AS revenue_total,(SELECT count(*) FROM reservations) AS reservations_total,(SELECT count(*) FROM products WHERE is_archived=false) AS products_total"
    )).rows[0] || {}
  );
}

export async function createOrder(env: Env, slug: string, b: any) {
  const id = await rid(env, slug);
  if (!id) throw new Error("restaurant_not_found");
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) throw new Error("empty_order");

  const ref = "CMD-" + Date.now().toString(36).toUpperCase();

  return await withDb(env, id, async (c) => {
    const productIds: string[] = items.map((i: any) => i.product_id || i.id).filter(Boolean);
    let official: any[] = [];
    if (productIds.length) {
      const q = await c.query(
        "SELECT id,name,base_price FROM products WHERE id = ANY($1::uuid[]) AND is_available=true AND is_archived=false",
        [productIds]
      );
      official = q.rows;
    }

    let subtotal = 0;
    const finalized: any[] = [];
    for (const it of items) {
      const pid = it.product_id || it.id;
      const found = official.find((o) => o.id === pid);
      if (!found) continue;
      const qty = Math.max(1, Math.min(99, Number(it.qty) || 1));
      const unit = Number(found.base_price);
      subtotal += unit * qty;
      finalized.push({
        product_id: found.id,
        product_name: found.name,
        base_price: unit,
        unit_price: unit,
        quantity: qty,
        line_total: unit * qty,
      });
    }
    if (!finalized.length) throw new Error("no_valid_items");

    const o = await c.query(
      "INSERT INTO orders (restaurant_id,reference,customer_name,customer_phone,order_type,delivery_address,customer_note,status,subtotal,total) VALUES ($1,$2,$3,$4,$5,$6,$7,'received',$8,$8) RETURNING id,reference,total",
      [
        id,
        ref,
        String(b.customer_name || "").slice(0, 120),
        String(b.customer_phone || "").slice(0, 40),
        ["dine_in", "takeaway", "delivery"].includes(b.order_type) ? b.order_type : "dine_in",
        b.delivery_address ? String(b.delivery_address).slice(0, 400) : null,
        b.customer_note ? String(b.customer_note).slice(0, 400) : null,
        subtotal,
      ]
    );
    const oid = o.rows[0].id;
    for (const f of finalized) {
      await c.query(
        "INSERT INTO order_items (restaurant_id,order_id,product_id,product_name,base_price,quantity,unit_price,line_total) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
        [id, oid, f.product_id, f.product_name, f.base_price, f.quantity, f.unit_price, f.line_total]
      );
    }
    return o.rows[0];
  });
}

export async function createRes(env: Env, slug: string, b: any) {
  const id = await rid(env, slug);
  if (!id) throw new Error("restaurant_not_found");
  const ps = Number(b.party_size);
  if (!ps || ps < 1 || ps > 50) throw new Error("invalid_party_size");
  if (!b.reservation_date || !b.reservation_time) throw new Error("missing_datetime");
  return await withDb(env, id, async (c) =>
    (await c.query(
      "INSERT INTO reservations (restaurant_id,customer_name,customer_phone,party_size,reservation_date,reservation_time,customer_note,status) VALUES ($1,$2,$3,$4,$5,$6,$7,'pending') RETURNING id",
      [
        id,
        String(b.customer_name || "").slice(0, 120),
        String(b.customer_phone || "").slice(0, 40),
        ps,
        b.reservation_date,
        b.reservation_time,
        b.customer_note ? String(b.customer_note).slice(0, 400) : null,
      ]
    )).rows[0]
  );
}
