import { layout } from "./ui";
import { themeFromRestaurant, esc } from "./design";
import { Env, withDb } from "./db";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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
