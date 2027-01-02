// DENSO : commande à table, plats, réservations, catalogue
import { layout } from "./ui";
import { themeFromRestaurant, esc } from "./design";
import { Env, withDb, findTable } from "./db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const J = (v: any) => JSON.stringify(v).replace(/</g, "\\u003c");

// ===== page-checkout =====
export function checkoutPage(r: any, cfg: any, tableCookie?: string): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const table = String(tableCookie || "").slice(0, 20);

  // Avec un QR code : ni nom, ni téléphone, ni adresse
  const fields = table
    ? `<p style="margin-bottom:20px"><strong>Table ${esc(table)}</strong></p>`
    : `
          <div class="form-group"><label>Type de commande</label>
            <select name="t">
              <option value="dine_in">Sur place</option>
              <option value="takeaway">À emporter</option>
              <option value="delivery">Livraison</option>
            </select>
          </div>
          <div class="form-group" id="g-name"><label id="l-name">Nom (facultatif)</label><input name="n" autocomplete="name"></div>
          <div class="form-group" id="g-phone"><label>Téléphone *</label><input name="p" type="tel" autocomplete="tel"></div>
          <div class="form-group" id="g-address"><label>Adresse de livraison *</label><textarea name="a"></textarea></div>`;

  const body = `
    <section class="section">
      <div class="container" style="max-width:620px">
        <a href="/${esc(s)}/panier" class="back-link">← Retour au panier</a>
        <h1>Finaliser la commande</h1>
        <div id="order-summary" style="margin:24px 0;padding:20px;background:var(--paper);border:1px solid var(--border);border-radius:12px"></div>
        <form id="checkout-form">
          ${fields}
          <div class="form-group"><label>Note pour le restaurant</label><textarea name="no"></textarea></div>
          <button type="submit" class="btn btn-block" id="submit-btn">Confirmer la commande</button>
        </form>
      </div>
    </section>`;

  const script = `(function(){
    var atTable=${table ? "true" : "false"};
    var cart=[];
    try{cart=JSON.parse(localStorage.getItem('denso_cart')||'[]');}catch(e){}
    var sum=document.getElementById('order-summary');
    var form=document.getElementById('checkout-form');
    var btn=document.getElementById('submit-btn');

    function line(left,right){
      var row=document.createElement('div');
      row.style.cssText='display:flex;justify-content:space-between;gap:12px;padding:4px 0';
      var a=document.createElement('span'),b=document.createElement('span');
      a.textContent=left;b.textContent=right;
      row.appendChild(a);row.appendChild(b);sum.appendChild(row);
    }
    function money(n){return Number(n).toLocaleString('fr-FR')+' FCFA';}

    if(!cart.length){
      sum.textContent='Votre panier est vide. ';
      var link=document.createElement('a');
      link.href=${J("/" + s + "/menu")};link.textContent='Voir le menu';
      sum.appendChild(link);
      form.style.display='none';
      return;
    }
    var total=0;
    cart.forEach(function(it){total+=it.price*it.qty;line(it.name+' × '+it.qty,money(it.price*it.qty));});
    line('Total',money(total));

    var f=form.elements;
    function adapt(){
      var type=f.t.value,away=type!=='dine_in';
      document.getElementById('g-phone').style.display=away?'':'none';
      document.getElementById('g-address').style.display=type==='delivery'?'':'none';
      document.getElementById('l-name').textContent=away?'Nom *':'Nom (facultatif)';
      f.n.required=away;f.p.required=away;f.a.required=type==='delivery';
    }
    if(!atTable){f.t.addEventListener('change',adapt);adapt();}

    function value(name){return f[name]?f[name].value:'';}
    function retry(message){alert(message);btn.disabled=false;btn.textContent='Confirmer la commande';}

    form.addEventListener('submit',async function(e){
      e.preventDefault();
      btn.disabled=true;btn.textContent='Envoi...';
      var payload={
        restaurant_slug:${J(s)},
        at_table:atTable,
        order_type:atTable?'dine_in':value('t'),
        customer_name:value('n'),
        customer_phone:value('p'),
        delivery_address:value('a'),
        customer_note:value('no'),
        items:cart.map(function(it){return {product_id:it.id,qty:it.qty,options:it.options||[],note:it.note||''};})
      };
      try{
        var res=await fetch('/api/orders',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
        var d=await res.json();
        if(d.ok){localStorage.removeItem('denso_cart');location.href=${J("/" + s + "/suivi/")}+d.reference;}
        else{retry('Erreur : '+(d.error||'inconnue'));}
      }catch(err){retry('Erreur réseau');}
    });
  })();`;

  return layout({ title: "Commande · " + r.name, r, cfg, theme: t, slug: s, body, script });
}

// ===== pro-menu =====
const MENU_MESSAGES: Record<string, string> = {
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
      ${msg && MENU_MESSAGES[msg] ? `<div class="alert ${msg === "ok" ? "alert-success" : "alert-error"}" style="margin:16px 0">${MENU_MESSAGES[msg]}</div>` : ""}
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

// ===== pro-reservations =====
const LABELS: Record<string, string> = { pending: "En attente", confirmed: "Confirmée", cancelled: "Annulée" };

export async function saveReservation(env: Env, restaurantId: string, f: FormData): Promise<string> {
  const id = String(f.get("id") ?? "");
  const status = String(f.get("status") ?? "");
  if (!UUID_RE.test(id) || (status !== "confirmed" && status !== "cancelled")) return "error";
  return await withDb(env, restaurantId, async (c) =>
    (await c.query("UPDATE reservations SET status=$1 WHERE id=$2 RETURNING id", [status, id])).rows.length ? "ok" : "error"
  );
}

export async function proReservations(env: Env, restaurantId: string, r: any, cfg: any, msg: string | null): Promise<string> {
  const rows = await withDb(env, restaurantId, async (c) =>
    (await c.query(
      "SELECT id,customer_name,customer_phone,party_size,to_char(reservation_date,'DD/MM/YYYY') AS day,to_char(reservation_time,'HH24:MI') AS hour,customer_note,status FROM reservations WHERE reservation_date >= CURRENT_DATE ORDER BY reservation_date,reservation_time LIMIT 100"
    )).rows
  );
  const s = esc(r.slug);

  const button = (id: string, status: string, label: string) => `
    <form method="post" action="/${s}/proprietaire/reservations" style="display:inline">
      <input type="hidden" name="id" value="${esc(id)}"><input type="hidden" name="status" value="${status}">
      <button class="btn btn-sm btn-outline">${label}</button>
    </form>`;

  const list = rows.map((x: any) => `
    <div class="card" style="margin-bottom:12px"><div class="card-body">
      <h3>${esc(x.day)} à ${esc(x.hour)} · ${Number(x.party_size)} pers.</h3>
      <p>${esc(x.customer_name)} · <a href="tel:${esc(x.customer_phone)}">${esc(x.customer_phone)}</a></p>
      ${x.customer_note ? `<p class="muted">${esc(x.customer_note)}</p>` : ""}
      <p><strong>${esc(LABELS[x.status] || x.status)}</strong></p>
      ${x.status !== "confirmed" ? button(x.id, "confirmed", "Confirmer") : ""}
      ${x.status !== "cancelled" ? button(x.id, "cancelled", "Annuler") : ""}
    </div></div>`).join("");

  const body = `
    <section class="section"><div class="container" style="max-width:640px">
      <p><a href="/${s}/proprietaire">Tableau de bord</a> · <a href="/${s}/proprietaire/menu">Plats</a> · <a href="/${s}/proprietaire/commandes">Commandes</a></p>
      <h1>Réservations à venir</h1>
      ${msg === "ok" ? `<div class="alert alert-success" style="margin:16px 0">Réservation mise à jour.</div>` : ""}
      ${msg === "error" ? `<div class="alert alert-error" style="margin:16px 0">Réservation introuvable.</div>` : ""}
      ${list || "<p class=\"muted\">Aucune réservation à venir.</p>"}
    </div></section>`;

  return layout({ title: "Réservations · " + r.name, r, cfg, theme: themeFromRestaurant(r), slug: r.slug, body });
}

// ===== pro-catalog =====
const CATALOG_MESSAGES: Record<string, string> = {
  ok: "Modification enregistrée.",
  name: "Le nom est obligatoire.",
  price: "Le prix doit être un nombre entier positif.",
  missing: "Élément introuvable.",
};

function categorySlug(name: string): string {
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
      let slug = categorySlug(name);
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
    if (action === "add-option") {
      if (!name) return "name";
      if (!(await c.query("SELECT id FROM products WHERE id=$1", [id])).rows.length) return "missing";
      const required = f.get("required") === "1";
      return done(
        "INSERT INTO product_options (id,restaurant_id,product_id,name,is_required,min_select,max_select,display_order) VALUES (gen_random_uuid(),$1,$2,$3,$4,$5,1,(SELECT COALESCE(MAX(display_order),0)+1 FROM product_options))",
        [restaurantId, id, name, required, required ? 1 : 0]
      );
    }
    if (action === "add-value") {
      const price = String(f.get("price") ?? "");
      if (!name) return "name";
      if (!/^[0-9]{1,7}$/.test(price)) return "price";
      if (!(await c.query("SELECT id FROM product_options WHERE id=$1", [id])).rows.length) return "missing";
      return done(
        "INSERT INTO product_option_values (id,restaurant_id,option_id,label,price_delta,is_default,is_available,display_order) VALUES (gen_random_uuid(),$1,$2,$3,$4,false,true,(SELECT COALESCE(MAX(display_order),0)+1 FROM product_option_values))",
        [restaurantId, id, name, Number(price)]
      );
    }
    if (action === "toggle-value") return done("UPDATE product_option_values SET is_available=NOT is_available WHERE id=$1", [id]);
    if (action === "toggle-extra") return done("UPDATE product_extras SET is_available=NOT is_available WHERE id=$1", [id]);
    return "missing";
  });
}

export async function proCatalog(env: Env, restaurantId: string, r: any, cfg: any, msg: string | null): Promise<string> {
  const d = await withDb(env, restaurantId, async (c) => ({
    categories: (await c.query("SELECT id,name,is_visible FROM categories WHERE is_archived=false ORDER BY display_order")).rows,
    products: (await c.query("SELECT id,name FROM products WHERE is_archived=false ORDER BY display_order,name")).rows,
    extras: (await c.query("SELECT id,product_id,name,price,is_available FROM product_extras ORDER BY display_order,name")).rows,
    groups: (await c.query("SELECT id,product_id,name,is_required FROM product_options ORDER BY display_order")).rows,
    values: (await c.query("SELECT id,option_id,label,price_delta,is_available FROM product_option_values ORDER BY display_order")).rows,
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

  const options = d.products.map((p: any) => `
    <details class="card" style="margin-bottom:12px;padding:16px"><summary><strong>${esc(p.name)}</strong></summary>
      ${d.groups.filter((g: any) => g.product_id === p.id).map((g: any) => `
        <h3 style="margin-top:16px">${esc(g.name)}${g.is_required ? " (obligatoire)" : ""}</h3>
        ${d.values.filter((v: any) => v.option_id === g.id).map((v: any) => `
          <p style="margin-top:8px">${esc(v.label)} · +${Number(v.price_delta).toLocaleString("fr-FR")} FCFA
          ${form("toggle-value", v.id, btn(v.is_available ? "Masquer" : "Afficher"))}</p>`).join("")}
        ${form("add-value", g.id, `
          <div class="form-group"><label>Nouveau choix</label><input name="name" required maxlength="80" placeholder="Grande"></div>
          <div class="form-group"><label>Prix en plus (FCFA)</label><input name="price" type="number" min="0" step="1" value="0" required></div>
          ${btn("Ajouter le choix")}`, "display:block;margin-top:8px")}`).join("")}
      ${form("add-option", p.id, `
        <div class="form-group"><label>Nouveau groupe</label><input name="name" required maxlength="80" placeholder="Taille"></div>
        <p><label><input type="checkbox" name="required" value="1"> Choix obligatoire</label></p>
        ${btn("Créer le groupe")}`, "display:block;margin-top:20px")}
    </details>`).join("");

  const body = `
    <section class="section"><div class="container" style="max-width:640px">
      <p><a href="/${s}/proprietaire">Tableau de bord</a> · <a href="/${s}/proprietaire/menu">Plats</a> · <a href="/${s}/proprietaire/reservations">Réservations</a></p>
      <h1>Catégories et suppléments</h1>
      ${msg && CATALOG_MESSAGES[msg] ? `<div class="alert ${msg === "ok" ? "alert-success" : "alert-error"}" style="margin:16px 0">${CATALOG_MESSAGES[msg]}</div>` : ""}
      <h2 style="margin:24px 0 12px">Catégories</h2>
      ${categories}
      ${form("add-category", "", `<div class="form-group"><label>Nouvelle catégorie</label><input name="name" required maxlength="80"></div>${btn("Ajouter")}`, "display:block")}
      <h2 style="margin:32px 0 12px">Options (taille, cuisson…)</h2>
      ${options}
      <h2 style="margin:32px 0 12px">Suppléments par plat</h2>
      ${extras}
    </div></section>`;

  return layout({ title: "Catalogue · " + r.name, r, cfg, theme: themeFromRestaurant(r), slug: r.slug, body });
}

// ===== tables et QR codes =====
export async function scanTable(env: Env, restaurantId: string, code: string): Promise<string | null> {
  return await withDb(env, restaurantId, async (c) => {
    const table = await findTable(c, code);
    if (table) await c.query("UPDATE table_qr_codes SET scan_count=scan_count+1 WHERE code=$1", [code]);
    return table;
  });
}

export async function tableFromCode(env: Env, restaurantId: string, code: string): Promise<string | null> {
  if (!code) return null;
  return await withDb(env, restaurantId, (c) => findTable(c, code));
}

const TABLE_MESSAGES: Record<string, string> = {
  ok: "Modification enregistrée.",
  number: "Le numéro de table doit contenir 1 à 3 chiffres.",
  duplicate: "Cette table existe déjà.",
  name: "Le nom de la zone est obligatoire.",
  missing: "Élément introuvable.",
};

function newCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
}

export async function saveTable(env: Env, restaurantId: string, f: FormData): Promise<string> {
  const action = String(f.get("action") ?? "");
  const id = String(f.get("id") ?? "");
  const name = String(f.get("name") ?? "").trim().slice(0, 60);
  const zone = String(f.get("zone") ?? "");

  return await withDb(env, restaurantId, async (c) => {
    const insertCode = (tableId: string) => c.query(
      "INSERT INTO table_qr_codes (restaurant_id,table_id,code) VALUES ($1,$2,$3)",
      [restaurantId, tableId, newCode()]
    );
    if (action === "add-zone") {
      if (!name) return "name";
      await c.query("INSERT INTO restaurant_zones (restaurant_id,name) VALUES ($1,$2)", [restaurantId, name]);
      return "ok";
    }
    if (action === "add-table") {
      const number = String(f.get("number") ?? "").trim();
      const capacity = Math.max(1, Math.min(50, Math.floor(Number(f.get("capacity")) || 4)));
      if (!/^[0-9]{1,3}$/.test(number)) return "number";
      if ((await c.query("SELECT id FROM restaurant_tables WHERE table_number=$1", [number])).rows.length) return "duplicate";
      if (zone && (!UUID_RE.test(zone) || !(await c.query("SELECT id FROM restaurant_zones WHERE id=$1", [zone])).rows.length)) return "missing";
      const t = await c.query(
        "INSERT INTO restaurant_tables (restaurant_id,zone_id,table_number,capacity) VALUES ($1,$2,$3,$4) RETURNING id",
        [restaurantId, zone || null, number, capacity]
      );
      await insertCode(t.rows[0].id);
      return "ok";
    }
    if (!UUID_RE.test(id)) return "missing";
    if (!(await c.query("SELECT id FROM restaurant_tables WHERE id=$1", [id])).rows.length) return "missing";
    if (action === "toggle-table") {
      await c.query("UPDATE restaurant_tables SET is_active=NOT is_active WHERE id=$1", [id]);
      return "ok";
    }
    if (action === "new-code") {
      await c.query("UPDATE table_qr_codes SET is_active=false WHERE table_id=$1", [id]);
      await insertCode(id);
      return "ok";
    }
    return "missing";
  });
}

export async function proTables(env: Env, restaurantId: string, r: any, cfg: any, msg: string | null): Promise<string> {
  const d = await withDb(env, restaurantId, async (c) => ({
    zones: (await c.query("SELECT id,name FROM restaurant_zones ORDER BY display_order,name")).rows,
    tables: (await c.query(
      "SELECT t.id,t.table_number,t.capacity,t.is_active,z.name AS zone,EXISTS(SELECT 1 FROM table_qr_codes q WHERE q.table_id=t.id AND q.is_active=true) AS has_code FROM restaurant_tables t LEFT JOIN restaurant_zones z ON z.id=t.zone_id ORDER BY length(t.table_number),t.table_number"
    )).rows,
  }));
  const s = esc(r.slug);
  const action = `/${s}/proprietaire/tables`;
  const button = (id: string, name: string, label: string, confirmText = "") => `
    <form method="post" action="${action}" style="display:inline"${confirmText ? ` onsubmit="return confirm('${confirmText}')"` : ""}>
      <input type="hidden" name="action" value="${name}"><input type="hidden" name="id" value="${esc(id)}">
      <button class="btn btn-sm btn-outline">${label}</button>
    </form>`;

  const list = d.tables.map((t: any) => `
    <div class="card" style="margin-bottom:12px"><div class="card-body">
      <h3>Table ${esc(t.table_number)}</h3>
      <p>${Number(t.capacity)} places${t.zone ? " · " + esc(t.zone) : ""} · ${t.is_active ? "Active" : "Désactivée"}</p>
      <div>
        ${t.has_code ? `<a class="btn btn-sm" href="${action}/qr/${esc(t.id)}">Voir le QR code</a>` : ""}
        ${button(t.id, "new-code", t.has_code ? "Changer le code" : "Créer le QR code", t.has_code ? "L’ancien QR imprimé ne marchera plus. Continuer ?" : "")}
        ${button(t.id, "toggle-table", t.is_active ? "Désactiver" : "Activer")}
      </div>
    </div></div>`).join("");

  const body = `
    <section class="section"><div class="container" style="max-width:640px">
      <p><a href="/${s}/proprietaire">Tableau de bord</a> · <a href="/${s}/proprietaire/menu">Plats</a> · <a href="/${s}/proprietaire/commandes">Commandes</a></p>
      <h1>Tables et QR codes</h1>
      ${msg && TABLE_MESSAGES[msg] ? `<div class="alert ${msg === "ok" ? "alert-success" : "alert-error"}" style="margin:16px 0">${TABLE_MESSAGES[msg]}</div>` : ""}
      <form method="post" action="${action}" style="margin:20px 0">
        <input type="hidden" name="action" value="add-table">
        <div class="form-group"><label>Numéro de table *</label><input name="number" inputmode="numeric" required maxlength="3"></div>
        <div class="form-group"><label>Places</label><input name="capacity" type="number" min="1" max="50" value="4"></div>
        <div class="form-group"><label>Zone</label><select name="zone"><option value="">Aucune</option>
          ${d.zones.map((z: any) => `<option value="${esc(z.id)}">${esc(z.name)}</option>`).join("")}</select></div>
        <button class="btn btn-block">Ajouter la table</button>
      </form>
      ${list}
      <form method="post" action="${action}" style="margin-top:32px">
        <input type="hidden" name="action" value="add-zone">
        <div class="form-group"><label>Nouvelle zone (terrasse, salle…)</label><input name="name" required maxlength="60"></div>
        <button class="btn btn-sm btn-outline">Ajouter la zone</button>
      </form>
    </div></section>`;

  return layout({ title: "Tables · " + r.name, r, cfg, theme: themeFromRestaurant(r), slug: r.slug, body });
}

// Page à imprimer ; le QR est dessiné dans le navigateur
export async function qrPage(env: Env, restaurantId: string, r: any, tableId: string, origin: string): Promise<string | null> {
  if (!UUID_RE.test(tableId)) return null;
  const row = await withDb(env, restaurantId, async (c) =>
    (await c.query(
      "SELECT t.table_number,q.code FROM restaurant_tables t JOIN table_qr_codes q ON q.table_id=t.id WHERE t.id=$1 AND q.is_active=true LIMIT 1",
      [tableId]
    )).rows[0]
  );
  if (!row) return null;
  const link = `${origin}/${r.slug}/t/${row.code}`;
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>QR table ${esc(row.table_number)}</title>
<style>body{font-family:system-ui,sans-serif;text-align:center;padding:24px;background:#fff;color:#111}#qr svg{width:min(80vw,320px);height:auto}p{word-break:break-all;font-size:12px;color:#555}button,a{font-size:16px;padding:12px 20px;margin:6px;display:inline-block}@media print{button,a,p{display:none}}</style></head>
<body><h1>${esc(r.name)}</h1><h2>Table ${esc(row.table_number)}</h2><div id="qr">Chargement du QR code…</div><h3>Scannez pour commander</h3>
<p>${esc(link)}</p><button onclick="window.print()">Imprimer</button><a href="/${esc(r.slug)}/proprietaire/tables">Retour</a>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js"></script>
<script>(function(){var box=document.getElementById('qr');if(typeof qrcode!=='function'){box.textContent='QR indisponible : vérifiez la connexion puis rechargez.';return;}var q=qrcode(0,'M');q.addData(${J(link)});q.make();box.innerHTML=q.createSvgTag({cellSize:8,margin:32,scalable:true});})();</script>
</body></html>`;
}
