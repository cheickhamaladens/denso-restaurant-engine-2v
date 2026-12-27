import { layout } from "./ui";
import { themeFromRestaurant, esc } from "./design";
import { Env, withDb } from "./db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MESSAGES: Record<string, string> = {
  ok: "Modification enregistrée.",
  name: "Le nom est obligatoire.",
  price: "Le prix doit être un nombre entier positif.",
  image: "L'adresse de la photo doit commencer par https://",
  category: "Catégorie inconnue.",
  missing: "Plat introuvable.",
};

const text = (f: FormData, key: string, max: number) => String(f.get(key) ?? "").trim().slice(0, max);

function makeSlug(name: string): string {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "plat";
}

// Toutes les requêtes passent par withDb : la RLS limite au restaurant vérifié par index.ts
export async function saveProduct(env: Env, restaurantId: string, f: FormData): Promise<string> {
  const action = text(f, "action", 10);
  const id = text(f, "id", 36);
  if (action !== "create" && !UUID_RE.test(id)) return "missing";

  return await withDb(env, restaurantId, async (c) => {
    if (action === "toggle" || action === "archive") {
      const sql = action === "toggle"
        ? "UPDATE products SET is_available = NOT is_available WHERE id=$1 AND is_archived=false RETURNING id"
        : "UPDATE products SET is_archived=true, is_available=false WHERE id=$1 RETURNING id";
      return (await c.query(sql, [id])).rows.length ? "ok" : "missing";
    }

    const name = text(f, "name", 120);
    const rawPrice = text(f, "price", 9);
    const image = text(f, "image", 500);
    const description = text(f, "description", 500) || null;
    const category = text(f, "category", 36) || null;
    if (!name) return "name";
    if (!/^[0-9]{1,8}$/.test(rawPrice)) return "price";
    if (image && !image.startsWith("https://")) return "image";
    // Une catégorie d'un autre restaurant est invisible ici, donc refusée
    if (category) {
      if (!UUID_RE.test(category)) return "category";
      if (!(await c.query("SELECT id FROM categories WHERE id=$1", [category])).rows.length) return "category";
    }
    const values = [name, Number(rawPrice), description, image || null, category];

    if (action === "update") {
      const r = await c.query(
        "UPDATE products SET name=$1, base_price=$2, description=$3, cover_image_url=$4, category_id=$5 WHERE id=$6 RETURNING id",
        [...values, id]
      );
      return r.rows.length ? "ok" : "missing";
    }

    let slug = makeSlug(name);
    if ((await c.query("SELECT id FROM products WHERE slug=$1", [slug])).rows.length) {
      slug += "-" + Date.now().toString(36);
    }
    await c.query(
      "INSERT INTO products (restaurant_id,name,base_price,description,cover_image_url,category_id,slug,is_available,is_archived) VALUES ($1,$2,$3,$4,$5,$6,$7,true,false)",
      [restaurantId, ...values, slug]
    );
    return "ok";
  });
}

export async function proMenuAdmin(env: Env, restaurantId: string, r: any, cfg: any, msg: string | null): Promise<string> {
  const data = await withDb(env, restaurantId, async (c) => ({
    categories: (await c.query("SELECT id,name FROM categories WHERE is_archived=false ORDER BY display_order")).rows,
    products: (await c.query(
      "SELECT id,category_id,name,base_price,description,cover_image_url,is_available FROM products WHERE is_archived=false ORDER BY display_order,name"
    )).rows,
  }));
  const s = esc(r.slug);
  const action = `/${s}/proprietaire/menu`;

  const fields = (p: any) => `
    <div class="form-group"><label>Nom *</label><input name="name" required maxlength="120" value="${esc(p.name || "")}"></div>
    <div class="form-group"><label>Prix (FCFA) *</label><input name="price" type="number" min="0" step="1" required value="${p.base_price != null ? Math.round(Number(p.base_price)) : ""}"></div>
    <div class="form-group"><label>Catégorie</label><select name="category"><option value="">Aucune</option>
      ${data.categories.map((c: any) => `<option value="${esc(c.id)}"${c.id === p.category_id ? " selected" : ""}>${esc(c.name)}</option>`).join("")}
    </select></div>
    <div class="form-group"><label>Description</label><textarea name="description" maxlength="500">${esc(p.description || "")}</textarea></div>
    <div class="form-group"><label>Photo (lien https)</label><input name="image" type="url" value="${esc(p.cover_image_url || "")}"></div>`;

  const button = (id: string, name: string, label: string) => `
    <form method="post" action="${action}" style="display:inline"${name === "archive" ? ` onsubmit="return confirm('Retirer ce plat du menu ?')"` : ""}>
      <input type="hidden" name="action" value="${name}"><input type="hidden" name="id" value="${esc(id)}">
      <button class="btn btn-sm btn-outline">${label}</button>
    </form>`;

  const list = data.products.map((p: any) => `
    <div class="card" style="margin-bottom:12px"><div class="card-body">
      <h3>${esc(p.name)}</h3>
      <p>${Number(p.base_price).toLocaleString("fr-FR")} FCFA · ${p.is_available ? "Visible" : "Masqué"}</p>
      <details style="margin:12px 0"><summary>Modifier</summary>
        <form method="post" action="${action}">
          <input type="hidden" name="action" value="update"><input type="hidden" name="id" value="${esc(p.id)}">
          ${fields(p)}
          <button class="btn btn-block">Enregistrer</button>
        </form>
      </details>
      ${button(p.id, "toggle", p.is_available ? "Masquer" : "Afficher")}
      ${button(p.id, "archive", "Retirer")}
    </div></div>`).join("");

  const body = `
    <section class="section"><div class="container" style="max-width:640px">
      <p><a href="/${s}/proprietaire">Tableau de bord</a> · <a href="/${s}/proprietaire/commandes">Commandes</a> · <a href="/${s}/cuisine">Cuisine</a></p>
      <h1>Mes plats</h1>
      ${msg && MESSAGES[msg] ? `<div class="alert ${msg === "ok" ? "alert-success" : "alert-error"}" style="margin:16px 0">${MESSAGES[msg]}</div>` : ""}
      <details class="card" style="margin:20px 0;padding:16px"><summary><strong>+ Ajouter un plat</strong></summary>
        <form method="post" action="${action}" style="margin-top:16px">
          <input type="hidden" name="action" value="create">
          ${fields({})}
          <button class="btn btn-block">Ajouter</button>
        </form>
      </details>
      ${list || "<p class=\"muted\">Aucun plat pour le moment.</p>"}
    </div></section>`;

  return layout({ title: "Mes plats · " + r.name, r, cfg, theme: themeFromRestaurant(r), slug: r.slug, body });
}
