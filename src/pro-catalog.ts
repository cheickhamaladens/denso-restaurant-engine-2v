import { layout } from "./ui";
import { themeFromRestaurant, esc } from "./design";
import { Env, withDb } from "./db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MESSAGES: Record<string, string> = {
  ok: "Modification enregistrée.",
  name: "Le nom est obligatoire.",
  price: "Le prix doit être un nombre entier positif.",
  missing: "Élément introuvable.",
};

function makeSlug(name: string): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "categorie";
}

export async function saveCatalog(env: Env, restaurantId: string, f: FormData): Promise<string> {
  const action = String(f.get("action") ?? "");
  const id = String(f.get("id") ?? "");
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  if (action !== "add-category" && !UUID_RE.test(id)) return "missing";

  return await withDb(env, restaurantId, async (c) => {
    const done = async (sql: string, p: any[]) => ((await c.query(sql + " RETURNING id", p)).rows.length ? "ok" : "missing");

    if (action === "add-category") {
      if (!name) return "name";
      let slug = makeSlug(name);
      if ((await c.query("SELECT id FROM categories WHERE slug=$1", [slug])).rows.length) slug += "-" + Date.now().toString(36);
      return done(
        "INSERT INTO categories (id,restaurant_id,name,slug,display_order,is_visible,is_archived,created_at,updated_at) VALUES (gen_random_uuid(),$1,$2,$3,(SELECT COALESCE(MAX(display_order),0)+1 FROM categories),true,false,now(),now())",
        [restaurantId, name, slug]
      );
    }
    if (action === "rename-category") {
      if (!name) return "name";
      return done("UPDATE categories SET name=$1, updated_at=now() WHERE id=$2", [name, id]);
    }
    if (action === "toggle-category") return done("UPDATE categories SET is_visible=NOT is_visible, updated_at=now() WHERE id=$1", [id]);
    if (action === "archive-category") {
      // Les plats restent, sans catégorie
      await c.query("UPDATE products SET category_id=NULL WHERE category_id=$1", [id]);
      return done("UPDATE categories SET is_archived=true, is_visible=false, updated_at=now() WHERE id=$1", [id]);
    }
    if (action === "add-extra") {
      const price = String(f.get("price") ?? "");
      if (!name) return "name";
      if (!/^[0-9]{1,7}$/.test(price)) return "price";
      // Le plat doit être visible pour ce restaurant (RLS)
      if (!(await c.query("SELECT id FROM products WHERE id=$1", [id])).rows.length) return "missing";
      return done(
        "INSERT INTO product_extras (id,restaurant_id,product_id,name,price,is_available,max_quantity,display_order) VALUES (gen_random_uuid(),$1,$2,$3,$4,true,1,0)",
        [restaurantId, id, name, Number(price)]
      );
    }
    if (action === "toggle-extra") return done("UPDATE product_extras SET is_available=NOT is_available WHERE id=$1", [id]);
    return "missing";
  });
}

export async function proCatalog(env: Env, restaurantId: string, r: any, cfg: any, msg: string | null): Promise<string> {
  const d = await withDb(env, restaurantId, async (c) => ({
    categories: (await c.query("SELECT id,name,is_visible FROM categories WHERE is_archived=false ORDER BY display_order")).rows,
    products: (await c.query("SELECT id,name FROM products WHERE is_archived=false ORDER BY display_order,name")).rows,
    extras: (await c.query("SELECT id,product_id,name,price,is_available FROM product_extras ORDER BY display_order,name")).rows,
  }));
  const s = esc(r.slug);
  const form = (action: string, id: string, inner: string, style = "display:inline") => `
    <form method="post" action="/${s}/proprietaire/catalogue" style="${style}">
      <input type="hidden" name="action" value="${action}"><input type="hidden" name="id" value="${esc(id)}">${inner}
    </form>`;
  const btn = (label: string) => `<button class="btn btn-sm btn-outline">${label}</button>`;

  const categories = d.categories.map((x: any) => `
    <div class="card" style="margin-bottom:12px"><div class="card-body">
      ${form("rename-category", x.id, `<div class="form-group"><input name="name" required maxlength="80" value="${esc(x.name)}"></div>${btn("Renommer")}`)}
      ${form("toggle-category", x.id, btn(x.is_visible ? "Masquer" : "Afficher"))}
      ${form("archive-category", x.id, btn("Retirer"))}
    </div></div>`).join("");

  const extras = d.products.map((p: any) => `
    <details class="card" style="margin-bottom:12px;padding:16px"><summary><strong>${esc(p.name)}</strong></summary>
      ${d.extras.filter((e: any) => e.product_id === p.id).map((e: any) => `
        <p style="margin-top:12px">${esc(e.name)} · ${Number(e.price).toLocaleString("fr-FR")} FCFA
        ${form("toggle-extra", e.id, btn(e.is_available ? "Masquer" : "Afficher"))}</p>`).join("")}
      ${form("add-extra", p.id, `
        <div class="form-group"><label>Nouveau supplément</label><input name="name" required maxlength="80"></div>
        <div class="form-group"><label>Prix (FCFA)</label><input name="price" type="number" min="0" step="1" required></div>
        ${btn("Ajouter")}`, "display:block;margin-top:16px")}
    </details>`).join("");

  const body = `
    <section class="section"><div class="container" style="max-width:640px">
      <p><a href="/${s}/proprietaire">Tableau de bord</a> · <a href="/${s}/proprietaire/menu">Plats</a> · <a href="/${s}/proprietaire/reservations">Réservations</a></p>
      <h1>Catégories et suppléments</h1>
      ${msg && MESSAGES[msg] ? `<div class="alert ${msg === "ok" ? "alert-success" : "alert-error"}" style="margin:16px 0">${MESSAGES[msg]}</div>` : ""}
      <h2 style="margin:24px 0 12px">Catégories</h2>
      ${categories}
      ${form("add-category", "", `<div class="form-group"><label>Nouvelle catégorie</label><input name="name" required maxlength="80"></div>${btn("Ajouter")}`, "display:block")}
      <h2 style="margin:32px 0 12px">Suppléments par plat</h2>
      ${extras}
    </div></section>`;

  return layout({ title: "Catalogue · " + r.name, r, cfg, theme: themeFromRestaurant(r), slug: r.slug, body });
}
