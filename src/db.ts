import { Client } from "pg";

export interface Env {
  HYPERDRIVE: Hyperdrive;
  ENVIRONMENT: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    const p = await c.query(
      "SELECT * FROM products WHERE slug=$1 AND is_available=true AND is_archived=false LIMIT 1",
      [ps]
    );
    if (!p.rows.length) return { product: null, options: [], extras: [] };
    const prod = p.rows[0];
    const opts = await c.query(
      "SELECT po.id,po.name,po.is_required,po.min_select,po.max_select,COALESCE(json_agg(json_build_object('id',pov.id,'label',pov.label,'price_delta',pov.price_delta) ORDER BY pov.display_order) FILTER (WHERE pov.id IS NOT NULL),'[]') AS values FROM product_options po LEFT JOIN product_option_values pov ON pov.option_id=po.id AND pov.is_available=true WHERE po.product_id=$1 GROUP BY po.id HAVING count(pov.id) > 0 ORDER BY po.display_order",
      [prod.id]
    );
    const extras = await c.query(
      "SELECT id,name,price,max_quantity FROM product_extras WHERE product_id=$1 AND is_available=true ORDER BY display_order",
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

// Référence impossible à deviner (la page de suivi est publique)
function newReference(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return "CMD-" + Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
}

const clean = (v: unknown, max: number): string => String(v ?? "").trim().slice(0, max);

// Un format d'options inconnu est refusé, jamais ignoré en silence
function readChoices(raw: unknown): string[] {
  if (raw == null) return [];
  if (!Array.isArray(raw) || raw.length > 40) throw new Error("invalid_option");
  const ids = raw.map((x) => (typeof x === "string" ? x.toLowerCase() : ""));
  if (ids.some((x) => !UUID_RE.test(x)) || new Set(ids).size !== ids.length) throw new Error("invalid_option");
  return ids;
}

// La RLS limite la recherche au restaurant courant
export async function findTable(c: Client, code: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(code)) return null;
  const r = await c.query(
    "SELECT t.table_number FROM table_qr_codes q JOIN restaurant_tables t ON t.id=q.table_id WHERE q.code=$1 AND q.is_active=true AND t.is_active=true LIMIT 1",
    [code]
  );
  return r.rows[0]?.table_number ?? null;
}

export async function createOrder(env: Env, slug: string, b: any) {
  const id = await rid(env, slug);
  if (!id) throw new Error("restaurant_not_found");
  const items: any[] = Array.isArray(b.items) ? b.items : [];
  if (!items.length) throw new Error("empty_order");
  if (items.length > 50) throw new Error("too_many_items");

  // À table : le code vient du cookie posé au scan, jamais d'un numéro envoyé par le navigateur
  const atTable = b.at_table === true;
  const qrCode = atTable ? String(b.qr_code ?? "") : "";
  if (atTable && !qrCode) throw new Error("table_expired");
  const type = !atTable && ["dine_in", "takeaway", "delivery"].includes(b.order_type) ? b.order_type : "dine_in";
  const name = clean(b.customer_name, 120);
  const phone = clean(b.customer_phone, 40);
  const address = clean(b.delivery_address, 400);
  if (type !== "dine_in" && (!name || !phone)) throw new Error("missing_contact");
  if (type === "delivery" && !address) throw new Error("missing_address");

  const lines = items.map((i) => ({
    pid: String(i?.product_id || i?.id || "").toLowerCase(),
    qty: Math.max(1, Math.min(99, Math.floor(Number(i?.qty ?? i?.quantity) || 1))),
    chosen: readChoices(i?.options),
    note: clean(i?.note, 300),
  }));
  if (lines.some((l) => !UUID_RE.test(l.pid))) throw new Error("invalid_item");

  return await withDb(env, id, async (c) => {
    const official = (await c.query(
      "SELECT id,name,base_price FROM products WHERE id = ANY($1::uuid[]) AND is_available=true AND is_archived=false",
      [lines.map((l) => l.pid)]
    )).rows;

    // Prix des options et suppléments : lus dans la base, jamais dans le navigateur
    const ids = [lines.map((l) => l.pid)];
    const values = (await c.query(
      "SELECT v.id,v.label AS name,v.price_delta AS price,po.id AS option_id,po.product_id FROM product_option_values v JOIN product_options po ON po.id=v.option_id WHERE v.is_available=true AND po.product_id = ANY($1::uuid[])",
      ids
    )).rows;
    const groups = (await c.query(
      "SELECT id,product_id,is_required,min_select,max_select FROM product_options WHERE product_id = ANY($1::uuid[])",
      ids
    )).rows;
    const extras = (await c.query(
      "SELECT id,name,price,product_id FROM product_extras WHERE is_available=true AND product_id = ANY($1::uuid[])",
      ids
    )).rows;

    let customer = name;
    if (atTable) {
      const table = await findTable(c, qrCode);
      if (!table) throw new Error("invalid_table");
      customer = "Table " + table;
    }

    let subtotal = 0;
    const finalized = lines.map((l) => {
      const found = official.find((o) => o.id === l.pid);
      // On refuse toute la commande au lieu d'oublier un plat en silence
      if (!found) throw new Error("item_unavailable");

      const picks = new Map<string, number>();
      const labels: string[] = [];
      let unit = Number(found.base_price);
      for (const choice of l.chosen) {
        const value = values.find((v) => v.id === choice && v.product_id === found.id);
        const extra = extras.find((e) => e.id === choice && e.product_id === found.id);
        const picked = value || extra;
        if (!picked) throw new Error("invalid_option");
        if (value) {
          picks.set(value.option_id, (picks.get(value.option_id) || 0) + 1);
        }
        unit += Number(picked.price) || 0;
        labels.push(picked.name);
      }
      // Minimum et maximum de chaque groupe ayant au moins un choix disponible
      for (const g of groups) {
        if (g.product_id !== found.id || !values.some((v) => v.option_id === g.id)) continue;
        const count = picks.get(g.id) || 0;
        const min = g.is_required ? Math.max(1, Number(g.min_select) || 0) : count ? Number(g.min_select) || 0 : 0;
        if (count < min) throw new Error("missing_required_option");
        if (count > Math.max(1, Number(g.max_select) || 0)) throw new Error("invalid_option");
      }

      subtotal += unit * l.qty;
      // La cuisine lit ce champ
      const details = [labels.join(", "), l.note].filter(Boolean).join(" | ").slice(0, 400) || null;
      return { pid: found.id, name: found.name, base: Number(found.base_price), unit, qty: l.qty, details };
    });

    const o = await c.query(
      "INSERT INTO orders (restaurant_id,reference,customer_name,customer_phone,order_type,delivery_address,customer_note,status,subtotal,total) VALUES ($1,$2,$3,$4,$5,$6,$7,'received',$8,$8) RETURNING id,reference,total",
      [
        id,
        newReference(),
        customer,
        phone,
        type,
        type === "delivery" ? address : null,
        clean(b.customer_note, 400) || null,
        subtotal,
      ]
    );
    const oid = o.rows[0].id;
    for (const f of finalized) {
      await c.query(
        "INSERT INTO order_items (restaurant_id,order_id,product_id,product_name,base_price,quantity,unit_price,line_total,special_instructions) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [id, oid, f.pid, f.name, f.base, f.qty, f.unit, f.unit * f.qty, f.details]
      );
    }
    return o.rows[0];
  });
}

export async function createRes(env: Env, slug: string, b: any) {
  const id = await rid(env, slug);
  if (!id) throw new Error("restaurant_not_found");
  const ps = Number(b.party_size);
  if (!Number.isInteger(ps) || ps < 1 || ps > 50) throw new Error("invalid_party_size");

  const date = clean(b.reservation_date, 10);
  const time = clean(b.reservation_time, 8);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)) {
    throw new Error("missing_datetime");
  }
  // Bamako est à l'heure UTC
  if (date < new Date().toISOString().slice(0, 10)) throw new Error("date_in_past");

  const name = clean(b.customer_name, 120);
  const phone = clean(b.customer_phone, 40);
  if (!name || !phone) throw new Error("missing_contact");

  return await withDb(env, id, async (c) =>
    (await c.query(
      "INSERT INTO reservations (restaurant_id,customer_name,customer_phone,party_size,reservation_date,reservation_time,customer_note,status) VALUES ($1,$2,$3,$4,$5,$6,$7,'pending') RETURNING id",
      [id, name, phone, ps, date, time, clean(b.customer_note, 400) || null]
    )).rows[0]
  );
}
