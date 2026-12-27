import { layout } from "./ui";
import { themeFromRestaurant, esc } from "./design";

const J = (v: any) => JSON.stringify(v).replace(/</g, "\\u003c");

function adminNav(active: string, slug: string): string {
  const links = [
    { href: `/${slug}/proprietaire`, label: "Dashboard", key: "dashboard" },
    { href: `/${slug}/proprietaire/menu`, label: "Menu", key: "menu" },
    { href: `/${slug}/proprietaire/commandes`, label: "Commandes", key: "orders" },
    { href: `/${slug}/cuisine`, label: "Cuisine", key: "kitchen" },
    { href: `/${slug}/service`, label: "Service", key: "service" },
  ];
  return `<div class="admin-nav"><div class="container">${links
    .map((l) => `<a href="${l.href}"${l.key === active ? ' class="active"' : ""}>${l.label}</a>`)
    .join("")}</div></div>`;
}

const PRO_CSS = `
  .admin-nav{background:var(--paper);border-bottom:1px solid var(--border);position:sticky;top:64px;z-index:50}
  .admin-nav .container{display:flex;gap:8px;overflow-x:auto;padding-top:10px;padding-bottom:10px;-webkit-overflow-scrolling:touch}
  .admin-nav a{padding:8px 16px;border-radius:8px;font-size:13px;font-weight:600;white-space:nowrap;color:var(--muted);transition:all .2s}
  .admin-nav a:hover{background:var(--cream);color:var(--primary)}
  .admin-nav a.active{background:var(--primary);color:var(--gold)}
  .kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:20px;margin-bottom:40px}
  .kpi{background:var(--paper);padding:28px 20px;border-radius:16px;border:1px solid var(--border);text-align:center;transition:all .3s}
  .kpi:hover{border-color:var(--gold);transform:translateY(-2px)}
  .kpi .value{font-family:'Playfair Display',serif;font-size:2.4rem;font-weight:700;color:var(--primary);line-height:1;margin-bottom:8px}
  .kpi .label{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.1em;font-weight:600}
  .quick-action{display:inline-flex;align-items:center;gap:8px;padding:12px 20px;border-radius:10px;background:var(--paper);border:1.5px solid var(--border);font-weight:600;font-size:14px;transition:all .2s;margin:4px 8px 4px 0;color:var(--primary)}
  .quick-action:hover{border-color:var(--gold);background:rgba(201,169,97,.05);color:var(--gold)}
  .data-table{width:100%;border-collapse:collapse;font-size:14px}
  .data-table thead th{padding:14px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:600;border-bottom:2px solid var(--gold)}
  .data-table thead th.right{text-align:right}
  .data-table thead th.center{text-align:center}
  .data-table tbody td{padding:14px 12px;border-bottom:1px solid var(--border);vertical-align:middle}
  .data-table tbody td.right{text-align:right}
  .data-table tbody td.center{text-align:center}
  .data-table tbody tr:last-child td{border-bottom:none}
  .data-table tbody tr:hover{background:rgba(201,169,97,.03)}
  .empty-state{padding:64px 24px;text-align:center;color:var(--muted)}
  .empty-state h3{color:var(--primary);margin-bottom:8px}
  .kitchen-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}
  @media(max-width:768px){.kitchen-grid{grid-template-columns:1fr}}
  .kitchen-col{background:var(--paper);padding:20px;border-radius:16px;border:1px solid var(--border);min-height:220px}
  .kitchen-col h3{text-align:center;padding-bottom:14px;border-bottom:2px solid var(--gold);margin-bottom:16px;font-size:1.05rem;text-transform:uppercase;letter-spacing:.06em}
  .order-card{background:var(--cream);padding:14px;border-radius:10px;margin-bottom:10px;border-left:4px solid var(--gold)}
  .order-card .ref{font-family:'Playfair Display',serif;font-weight:700;font-size:14px;color:var(--primary)}
  .order-card .items{color:var(--muted);font-size:13px;margin:6px 0}
  .order-card .total{font-family:'Playfair Display',serif;font-weight:700;color:var(--coral);font-size:15px;margin:8px 0}
  .order-card .time{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}
  .order-card button{width:100%;margin-top:8px}
  .order-items{margin:8px 0;padding:10px 12px;background:var(--paper);border-radius:8px;border:1px solid var(--border)}
  .order-item{font-size:13px;line-height:1.5;padding:4px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:baseline}
  .order-item .qty{font-weight:700;color:var(--coral);font-family:'Playfair Display',serif;min-width:26px}
  .order-item .nm{font-weight:600;color:var(--primary)}
  .order-item .special{width:100%;font-size:11px;color:var(--coral);font-style:italic;padding-left:34px;margin-top:2px}
  .order-note{margin:6px 0;padding:8px 10px;background:rgba(201,169,97,.08);border-radius:8px;font-size:12px;color:var(--primary)}
  .order-note strong{color:var(--gold);text-transform:uppercase;font-size:10px;letter-spacing:.06em}
  .pro-title-bar{margin-bottom:32px}
  .pro-title-bar h1{margin-bottom:8px}
  .pro-title-bar p{color:var(--muted);font-size:15px}
`;

function itemsBlock(o: any): string {
  const items = Array.isArray(o.items) ? o.items : [];
  if (!items.length) return "";
  return `<div class="order-items">${items.map((it: any) =>
    `<div class="order-item">
      <span class="qty">${Number(it.quantity) || 1}×</span>
      <span class="nm">${esc(it.name || "")}</span>
      ${it.special_instructions ? `<div class="special">⚠ ${esc(it.special_instructions)}</div>` : ""}
    </div>`
  ).join("")}</div>`;
}

function noteBlock(o: any): string {
  if (!o.customer_note) return "";
  return `<div class="order-note"><strong>Note client</strong><br>${esc(o.customer_note)}</div>`;
}

export function dashboardPage(r: any, cfg: any, stats: any): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const st = stats || {};
  const body = `
    <style>${PRO_CSS}</style>
    ${adminNav("dashboard", s)}
    <section class="section">
      <div class="container">
        <div class="pro-title-bar">
          <h1>Tableau de bord</h1>
          <p>Vue d'ensemble de votre activité</p>
        </div>
        <div class="kpi-grid">
          <div class="kpi"><div class="value">${st.orders_total || 0}</div><div class="label">Commandes</div></div>
          <div class="kpi"><div class="value">${(st.revenue_total || 0).toLocaleString("fr-FR")}</div><div class="label">CA en FCFA</div></div>
          <div class="kpi"><div class="value">${st.reservations_total || 0}</div><div class="label">Réservations</div></div>
          <div class="kpi"><div class="value">${st.products_total || 0}</div><div class="label">Produits actifs</div></div>
        </div>
        <div class="card"><div class="card-body">
          <h3 style="margin-bottom:16px">Actions rapides</h3>
          <a href="/${s}/proprietaire/menu" class="quick-action">Gérer le menu</a>
          <a href="/${s}/proprietaire/commandes" class="quick-action">Voir les commandes</a>
          <a href="/${s}/cuisine" class="quick-action">Espace cuisine</a>
          <a href="/${s}/service" class="quick-action">Espace service</a>
        </div></div>
        <p class="muted" style="margin-top:32px;font-size:13px;text-align:center">
          Les chiffres proviennent en temps réel de votre base de données.
        </p>
      </div>
    </section>`;
  return layout({ title: "Dashboard · " + r.name, r, cfg, theme: t, slug: s, body });
}

export function proMenuPage(r: any, cfg: any, products: any[]): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const rows = products.map((p: any) => `
    <tr>
      <td style="font-weight:600">${esc(p.name)}</td>
      <td class="right" style="font-family:'Playfair Display',serif;font-weight:700;color:var(--coral)">${Number(p.base_price).toLocaleString("fr-FR")} FCFA</td>
      <td class="center"><span class="badge ${p.is_available ? "badge-gold" : ""}">${p.is_available ? "Actif" : "Inactif"}</span></td>
      <td class="right"><a href="/${s}/menu/${esc(p.slug)}" class="btn btn-sm">Voir</a></td>
    </tr>`).join("");
  const body = `
    <style>${PRO_CSS}</style>
    ${adminNav("menu", s)}
    <section class="section">
      <div class="container">
        <div class="pro-title-bar">
          <h1>Gestion du menu</h1>
          <p>${products.length} produit${products.length > 1 ? "s" : ""} dans votre carte</p>
        </div>
        <div class="card"><div class="card-body" style="padding:0">
          <table class="data-table">
            <thead><tr><th>Nom</th><th class="right">Prix</th><th class="center">Statut</th><th class="right"></th></tr></thead>
            <tbody>${rows || `<tr><td colspan="4" class="empty-state"><h3>Aucun produit</h3><p>Votre carte est vide pour le moment.</p></td></tr>`}</tbody>
          </table>
        </div></div>
        <div class="alert alert-info" style="margin-top:24px">
          <strong>Édition complète</strong> (créer / modifier / supprimer) : à venir.
        </div>
      </div>
    </section>`;
  return layout({ title: "Menu · " + r.name, r, cfg, theme: t, slug: s, body });
}

export function proOrdersPage(r: any, cfg: any, orders: any[]): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const labels: any = {
    received: "Reçue", accepted: "Acceptée", preparing: "En préparation",
    ready: "Prête", delivering: "En livraison", served: "Servie",
    completed: "Terminée", cancelled: "Annulée",
  };
  const colors: any = {
    received: "badge", accepted: "badge badge-gold", preparing: "badge badge-coral",
    ready: "badge badge-gold", served: "badge", completed: "badge", cancelled: "badge",
  };
  const rows = orders.map((o: any) => `
    <tr class="order-row" data-status="${esc(o.status)}">
      <td><strong style="font-family:'Playfair Display',serif">${esc(o.reference)}</strong></td>
      <td>${esc(o.customer_name)}</td>
      <td class="right">${Number(o.total).toLocaleString("fr-FR")} FCFA</td>
      <td class="center"><span class="${colors[o.status] || "badge"}">${esc(labels[o.status] || o.status)}</span></td>
      <td class="right" style="font-size:12px;color:var(--muted)">${new Date(o.created_at).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
    </tr>`).join("");
  const body = `
    <style>
      ${PRO_CSS}
      .filter-bar{display:flex;gap:8px;overflow-x:auto;margin-bottom:24px;padding-bottom:8px;-webkit-overflow-scrolling:touch}
      .fchip{padding:8px 14px;border-radius:20px;background:var(--paper);border:1.5px solid var(--border);font-size:12px;font-weight:600;white-space:nowrap;color:var(--muted);cursor:pointer;transition:all .2s}
      .fchip:hover{border-color:var(--gold);color:var(--gold)}
      .fchip.active{background:var(--primary);color:var(--gold);border-color:var(--primary)}
    </style>
    ${adminNav("orders", s)}
    <section class="section">
      <div class="container">
        <div class="pro-title-bar">
          <h1>Commandes</h1>
          <p>${orders.length} commande${orders.length > 1 ? "s" : ""} au total</p>
        </div>
        <div class="filter-bar" id="filter-bar">
          <button class="fchip active" data-status="">Toutes</button>
          <button class="fchip" data-status="received">Reçues</button>
          <button class="fchip" data-status="accepted">Acceptées</button>
          <button class="fchip" data-status="preparing">En préparation</button>
          <button class="fchip" data-status="ready">Prêtes</button>
          <button class="fchip" data-status="served">Servies</button>
          <button class="fchip" data-status="cancelled">Annulées</button>
        </div>
        <div class="card"><div class="card-body" style="padding:0">
          <table class="data-table" id="orders-table">
            <thead><tr><th>Réf</th><th>Client</th><th class="right">Total</th><th class="center">Statut</th><th class="right">Date</th></tr></thead>
            <tbody>${rows || `<tr><td colspan="5" class="empty-state"><h3>Aucune commande</h3><p>Les nouvelles commandes apparaîtront ici.</p></td></tr>`}</tbody>
          </table>
        </div></div>
      </div>
    </section>`;
  const script = `(function(){
    var chips=document.querySelectorAll('.fchip');
    var rows=document.querySelectorAll('.order-row');
    chips.forEach(function(c){c.addEventListener('click',function(){
      chips.forEach(function(x){x.classList.remove('active');});
      c.classList.add('active');
      var st=c.dataset.status||'';
      rows.forEach(function(r){r.style.display=(!st||r.dataset.status===st)?'':'none';});
    });});
  })();`;
  return layout({ title: "Commandes · " + r.name, r, cfg, theme: t, slug: s, body, script });
}

export function kitchenPage(r: any, cfg: any, orders: any[]): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const typeLabel = (tp: string) =>
    tp === "dine_in" ? "Sur place" : tp === "takeaway" ? "À emporter" : "Livraison";

  const col = (
    statuses: string[],
    title: string,
    nextMap: Record<string, { status: string; label: string }>
  ) => {
    const cards = orders
      .filter((o: any) => statuses.includes(o.status))
      .map((o: any) => {
        const next = nextMap[o.status];
        const btn = next
          ? `<button class="btn btn-sm" onclick="changeStatus('${esc(o.reference)}','${next.status}')">${next.label}</button>`
          : "";
        return `
          <div class="order-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <div class="ref">${esc(o.reference)}</div>
              <div class="time">${new Date(o.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</div>
            </div>
            <div class="items">${esc(o.customer_name)} · ${esc(typeLabel(o.order_type))}</div>
            ${itemsBlock(o)}
            ${noteBlock(o)}
            <div class="total">${Number(o.total).toLocaleString("fr-FR")} FCFA</div>
            ${btn}
          </div>`;
      })
      .join("");
    return `<div class="kitchen-col"><h3>${title}</h3>${cards || '<p class="text-center muted" style="font-size:13px;padding:20px 0">Aucune commande</p>'}</div>`;
  };

  const body = `
    <style>${PRO_CSS}</style>
    ${adminNav("kitchen", s)}
    <section class="section">
      <div class="container">
        <div class="pro-title-bar">
          <h1>Espace cuisine</h1>
          <p>Commandes en temps réel · Actualisation automatique toutes les 20 secondes</p>
        </div>
        <div class="kitchen-grid">
          ${col(
            ["received", "accepted"],
            "À faire",
            {
              received: { status: "accepted", label: "Accepter" },
              accepted: { status: "preparing", label: "Démarrer" },
            }
          )}
          ${col(["preparing"], "En cours", { preparing: { status: "ready", label: "Marquer prête" } })}
          ${col(["ready"], "Prêtes", {})}
        </div>
      </div>
    </section>`;
  const script = `(function(){
    window.changeStatus=async function(ref,status){
      try{
        var res=await fetch('/api/orders/status',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({restaurant_slug:${J(s)},reference:ref,status:status})});
        var d=await res.json();
        if(d.ok){location.reload();}
        else{alert('Erreur : '+(d.error||'inconnue'));}
      }catch(err){alert('Erreur réseau : '+err);}
    };
    setTimeout(function(){location.reload();},20000);
  })();`;
  return layout({ title: "Cuisine · " + r.name, r, cfg, theme: t, slug: s, body, script });
}

export function servicePage(r: any, cfg: any, orders: any[]): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const typeLabel = (tp: string) =>
    tp === "dine_in" ? "Sur place" : tp === "takeaway" ? "À emporter" : "Livraison";

  const ready = orders.filter((o: any) => o.status === "ready");
  const cards = ready.map((o: any) => `
    <div class="order-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
        <div class="ref">${esc(o.reference)}</div>
        <div class="time">${new Date(o.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</div>
      </div>
      <div class="items">${esc(o.customer_name)} · ${esc(typeLabel(o.order_type))}</div>
      ${itemsBlock(o)}
      ${noteBlock(o)}
      <div class="total">${Number(o.total).toLocaleString("fr-FR")} FCFA</div>
      <button class="btn btn-sm" onclick="markServed('${esc(o.reference)}')">Marquer comme servie</button>
    </div>`).join("");

  const body = `
    <style>${PRO_CSS}</style>
    ${adminNav("service", s)}
    <section class="section">
      <div class="container">
        <div class="pro-title-bar">
          <h1>Espace service</h1>
          <p>${ready.length} commande${ready.length > 1 ? "s" : ""} prête${ready.length > 1 ? "s" : ""} à servir · Actualisation automatique toutes les 30 secondes</p>
        </div>
        ${ready.length
          ? `<div class="grid grid-3">${cards}</div>`
          : `<div class="card"><div class="card-body"><div class="empty-state"><h3>Aucune commande prête</h3><p>Les commandes marquées "Prêtes" par la cuisine apparaîtront ici.</p></div></div></div>`}
      </div>
    </section>`;
  const script = `(function(){
    window.markServed=async function(ref){
      try{
        var res=await fetch('/api/orders/status',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({restaurant_slug:${J(s)},reference:ref,status:'served'})});
        var d=await res.json();
        if(d.ok){location.reload();}
        else{alert('Erreur : '+(d.error||'inconnue'));}
      }catch(err){alert('Erreur réseau : '+err);}
    };
    setTimeout(function(){location.reload();},30000);
  })();`;
  return layout({ title: "Service · " + r.name, r, cfg, theme: t, slug: s, body, script });
}
