import { layout } from "./ui";
import { themeFromRestaurant, esc, price } from "./design";

const J = (v: any) => JSON.stringify(v).replace(/</g, "\\u003c");

function imgOr(url: string | null, cls: string = "card-img", alt: string = ""): string {
  if (url) {
    return `<img src="${esc(url)}" class="${cls}" alt="${esc(alt)}" loading="lazy" decoding="async">`;
  }
  return `<div class="${cls} card-img-placeholder">●</div>`;
}

// ============================================================
// ACCUEIL
// ============================================================
export function homePage(r: any, cfg: any, feat: any[]): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const cur = cfg.currency || "XOF";

  const cards = feat.map((p: any) => `
    <div class="card">
      <a href="/${s}/menu/${p.slug}">${imgOr(p.cover_image_url, "card-img", p.name)}</a>
      <div class="card-body">
        <h3>${esc(p.name)}</h3>
        <p class="desc">${esc(p.description || "")}</p>
        <div class="price">${price(p.base_price, cur)}</div>
      </div>
    </div>`).join("");

  const body = `
    <section class="hero">
      <div class="container hero-content">
        <h1>${esc(r.name)}</h1>
        <p>${esc(cfg.description || "Une expérience culinaire d'exception, préparée avec passion.")}</p>
        <a href="/${s}/menu" class="btn">Découvrir le menu</a>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="section-title">
          <h2>Nos spécialités</h2>
          <span class="divider"></span>
          <p>Une sélection de nos plats les plus appréciés</p>
        </div>
        <div class="grid grid-3">
          ${cards || '<p class="text-center muted">Menu en préparation.</p>'}
        </div>
        ${feat.length ? `<div class="text-center" style="margin-top:48px"><a href="/${s}/menu" class="btn btn-outline">Voir tout le menu</a></div>` : ""}
      </div>
    </section>

    <section class="section section-alt">
      <div class="container">
        <div class="section-title">
          <h2>Nous trouver</h2>
          <span class="divider"></span>
        </div>
        <div class="grid grid-2">
          <div class="card"><div class="card-body">
            <h4 style="color:var(--gold);margin-bottom:12px">Adresse</h4>
            <p>${esc(((cfg.address_line1 || "") + " " + (cfg.city || "")).trim() || "—")}</p>
          </div></div>
          <div class="card"><div class="card-body">
            <h4 style="color:var(--gold);margin-bottom:12px">Contact</h4>
            <p>${esc(cfg.phone || "—")}</p>
          </div></div>
        </div>
      </div>
    </section>`;

  return layout({ title: r.name, r, cfg, theme: t, slug: s, body, metaDescription: cfg.description });
}

// ============================================================
// MENU (avec recherche + filtres fonctionnels)
// ============================================================
export function menuPage(r: any, cfg: any, cats: any[], prods: any[]): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const cur = cfg.currency || "XOF";

  const allCards = prods.map((p: any) => `
    <div class="card menu-item" data-cat="${esc(p.category_id || "")}" data-name="${esc((p.name || "").toLowerCase())}" data-desc="${esc((p.description || "").toLowerCase())}">
      <a href="/${s}/menu/${p.slug}">${imgOr(p.cover_image_url, "card-img", p.name)}</a>
      <div class="card-body">
        <h3>${esc(p.name)}</h3>
        <p class="desc">${esc(p.description || "")}</p>
        <div class="price">${price(p.base_price, cur)}</div>
      </div>
    </div>`).join("");

  const catChips = cats.map((c: any) =>
    `<button class="chip" data-cat="${esc(c.id)}">${esc(c.name)}</button>`
  ).join("");

  const body = `
    <style>
      .menu-toolbar{display:flex;flex-direction:column;gap:16px;margin-bottom:32px;position:sticky;top:72px;z-index:50;background:var(--cream);padding:16px 0;border-bottom:1px solid var(--border)}
      .menu-search{position:relative}
      .menu-search input{width:100%;padding:14px 16px 14px 44px;border:1.5px solid var(--border);border-radius:10px;font-size:15px;background:var(--paper)}
      .menu-search input:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 4px rgba(201,169,97,.12)}
      .menu-search::before{content:'⌕';position:absolute;left:16px;top:50%;transform:translateY(-50%);font-size:20px;color:var(--muted)}
      .chips{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch}
      .chip{padding:8px 16px;border-radius:20px;background:var(--paper);border:1.5px solid var(--border);font-size:13px;font-weight:600;white-space:nowrap;color:var(--muted);transition:all .2s;cursor:pointer}
      .chip:hover{border-color:var(--gold);color:var(--gold)}
      .chip.active{background:var(--primary);color:var(--gold);border-color:var(--primary)}
      .menu-empty{text-align:center;padding:48px 20px;color:var(--muted);font-size:14px;display:none}
    </style>
    <section class="section">
      <div class="container">
        <div class="section-title">
          <h2>Notre Menu</h2>
          <span class="divider"></span>
          <p>${esc(cfg.description || "")}</p>
        </div>
        <div class="menu-toolbar">
          <div class="menu-search">
            <input type="search" id="menu-search" placeholder="Rechercher un plat..." aria-label="Rechercher un plat">
          </div>
          <div class="chips" id="menu-chips">
            <button class="chip active" data-cat="">Tout</button>
            ${catChips}
          </div>
        </div>
        <div class="grid grid-3" id="menu-grid">
          ${allCards || '<p class="muted text-center">Menu en préparation.</p>'}
        </div>
        <p class="menu-empty" id="menu-empty">Aucun plat ne correspond à votre recherche.</p>
      </div>
    </section>`;

  const script = `(function(){
    var items=document.querySelectorAll('.menu-item');
    var chips=document.querySelectorAll('.chip');
    var search=document.getElementById('menu-search');
    var empty=document.getElementById('menu-empty');
    var activeCat='';
    function apply(){
      var q=(search.value||'').toLowerCase().trim();
      var visible=0;
      items.forEach(function(el){
        var matchCat=!activeCat||el.dataset.cat===activeCat;
        var matchQ=!q||el.dataset.name.indexOf(q)>-1||el.dataset.desc.indexOf(q)>-1;
        if(matchCat&&matchQ){el.style.display='';visible++;}else{el.style.display='none';}
      });
      empty.style.display=visible?'none':'block';
    }
    search.addEventListener('input',apply);
    chips.forEach(function(c){c.addEventListener('click',function(){
      chips.forEach(function(x){x.classList.remove('active');});
      c.classList.add('active');
      activeCat=c.dataset.cat||'';
      apply();
    });});
  })();`;

  return layout({ title: "Menu · " + r.name, r, cfg, theme: t, slug: s, body, script });
}

// ============================================================
// FICHE PRODUIT (configurateur interactif + révélation cinématique)
// ============================================================
export function productPage(r: any, cfg: any, p: any, opts: any[], extras: any[]): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const cur = cfg.currency || "XOF";

  const optsHtml = opts.map((o: any) => {
    const required = o.is_required ? `<span style="color:var(--coral);font-weight:600;margin-left:6px">obligatoire</span>` : "";
    const values = (o.values || []).map((v: any) => `
      <label class="opt-row">
        <input type="radio" name="opt-${o.id}" data-delta="${v.price_delta}" value="${v.id}">
        <span>${esc(v.label)}${v.price_delta > 0 ? ` <span style="color:var(--coral);font-weight:600">+${v.price_delta} FCFA</span>` : ""}</span>
      </label>`).join("");
    return `<div class="form-group"><label>${esc(o.name)}${required}</label>${values}</div>`;
  }).join("");

  const extrasHtml = extras.length ? `
    <div class="form-group">
      <label>Suppléments</label>
      ${extras.map((e: any) => `
        <label class="opt-row">
          <input type="checkbox" data-price="${e.price}" value="${e.id}">
          <span>${esc(e.name)} <span style="color:var(--coral);font-weight:600">+${e.price} FCFA</span></span>
        </label>`).join("")}
    </div>` : "";

  const cover = p.cover_image_url
    ? `<img src="${esc(p.cover_image_url)}" class="product-hero" alt="${esc(p.name)}">`
    : `<div class="product-hero card-img-placeholder" style="aspect-ratio:4/3;border-radius:16px">●</div>`;

  const body = `
    <style>
      .product-hero{width:100%;border-radius:16px;aspect-ratio:4/3;object-fit:cover;animation:revealHero 1.2s cubic-bezier(.4,0,.2,1) both}
      @keyframes revealHero{0%{opacity:0;transform:scale(1.06) translateY(20px);filter:brightness(.8)}100%{opacity:1;transform:scale(1) translateY(0);filter:brightness(1)}}
      .opt-row{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1.5px solid var(--border);border-radius:10px;margin-bottom:8px;cursor:pointer;transition:all .2s;font-weight:400}
      .opt-row:hover{border-color:var(--gold);background:rgba(201,169,97,.04)}
      .opt-row input{margin:0;accent-color:var(--gold);width:18px;height:18px;flex-shrink:0}
      .opt-row:has(input:checked){border-color:var(--gold);background:rgba(201,169,97,.08)}
      .price-big{font-family:'Playfair Display',serif;font-size:2.4rem;font-weight:700;color:var(--coral);margin:20px 0;transition:transform .2s}
      .price-big.pulse{transform:scale(1.05)}
    </style>
    <section class="section">
      <div class="container">
        <a href="/${s}/menu" class="back-link">← Retour au menu</a>
        <div class="grid grid-2" style="gap:56px;align-items:start">
          <div>${cover}</div>
          <div>
            <h1>${esc(p.name)}</h1>
            <p class="muted" style="margin:16px 0 8px;font-size:1.05rem;line-height:1.6">${esc(p.description || "")}</p>
            <div id="price-display" class="price-big">${price(p.base_price, cur)}</div>
            <form id="product-form">
              ${optsHtml}
              ${extrasHtml}
              <div class="form-group"><label>Instructions spéciales</label><textarea name="note" placeholder="Sans oignons, bien cuit..."></textarea></div>
              <button type="submit" class="btn btn-block">Ajouter au panier</button>
            </form>
          </div>
        </div>
      </div>
    </section>`;

  const script = `(function(){
    var base=${Number(p.base_price)};
    var cur=base;
    var form=document.getElementById('product-form');
    var disp=document.getElementById('price-display');
    function recalc(){
      cur=base;
      form.querySelectorAll('input[type=radio]:checked').forEach(function(el){cur+=parseInt(el.dataset.delta||0);});
      form.querySelectorAll('input[type=checkbox]:checked').forEach(function(el){cur+=parseInt(el.dataset.price||0);});
      disp.textContent=cur.toLocaleString('fr-FR')+' FCFA';
      disp.classList.add('pulse');
      setTimeout(function(){disp.classList.remove('pulse');},200);
    }
    form.addEventListener('change',recalc);
    // Verify required options are selected
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var requiredOpts=form.querySelectorAll('.form-group label:first-child');
      // Simpler: check each required option group has a selection
      var missing=false;
      form.querySelectorAll('.form-group').forEach(function(g){
        var label=g.querySelector('label');
        if(label&&label.textContent.indexOf('obligatoire')>-1){
          var checked=g.querySelector('input[type=radio]:checked, input[type=checkbox]:checked');
          if(!checked)missing=true;
        }
      });
      if(missing){alert('Veuillez sélectionner les options obligatoires.');return;}
      var cart=JSON.parse(localStorage.getItem('denso_cart')||'[]');
      var selectedOptions=[];
      form.querySelectorAll('input[type=radio]:checked, input[type=checkbox]:checked').forEach(function(el){
        selectedOptions.push(el.value);
      });
      cart.push({
        id:${J(p.id)},
        name:${J(p.name)},
        price:cur,
        qty:1,
        slug:${J(p.slug)},
        options:selectedOptions,
        note:form.querySelector('textarea[name=note]').value||''
      });
      localStorage.setItem('denso_cart',JSON.stringify(cart));
      window.location.href='/${s}/panier';
    });
  })();`;

  return layout({ title: p.name + " · " + r.name, r, cfg, theme: t, slug: s, body, script });
}

// ============================================================
// PANIER
// ============================================================
export function cartPage(r: any, cfg: any): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const body = `
    <style>
      .cart-item{display:flex;justify-content:space-between;align-items:center;gap:16px;background:var(--paper);border:1px solid var(--border);border-radius:12px;padding:18px;margin-bottom:12px}
      .cart-item-info{flex:1;min-width:0}
      .cart-item-info strong{display:block;font-size:15px;margin-bottom:4px}
      .cart-item-info .opts{font-size:12px;color:var(--muted);margin-bottom:6px}
      .cart-item-price{color:var(--coral);font-weight:700;font-family:'Playfair Display',serif;font-size:1.1rem}
      .cart-total{text-align:right;font-size:1.5rem;font-weight:700;color:var(--coral);font-family:'Playfair Display',serif;padding:20px 0;border-top:2px solid var(--border);margin-top:20px}
      .cart-remove{background:#c62828;color:#fff;border-radius:8px;padding:8px 12px;font-size:12px;font-weight:600}
    </style>
    <section class="section">
      <div class="container" style="max-width:760px">
        <h1>Mon panier</h1>
        <div id="cart-content" style="margin-top:24px"></div>
        <div id="cart-actions" style="margin-top:24px;display:none">
          <a href="/${s}/commande" class="btn btn-block">Passer commande</a>
        </div>
      </div>
    </section>`;

  const script = `(function(){
    var cart=JSON.parse(localStorage.getItem('denso_cart')||'[]');
    var el=document.getElementById('cart-content');
    var actions=document.getElementById('cart-actions');
    if(!cart.length){
      el.innerHTML='<div class="alert alert-info">Votre panier est vide. <a href="/${s}/menu" style="color:inherit;text-decoration:underline;font-weight:600">Parcourir le menu</a></div>';
      return;
    }
    actions.style.display='block';
    var html='',total=0;
    cart.forEach(function(it,i){
      total+=it.price*it.qty;
      var opts=(it.options&&it.options.length)?'<div class="opts">Options : '+it.options.length+' sélectionnée(s)</div>':'';
      var note=it.note?'<div class="opts">Note : '+it.note+'</div>':'';
      html+='<div class="cart-item"><div class="cart-item-info"><strong>'+it.name+'</strong>'+opts+note+'<div class="cart-item-price">'+it.price.toLocaleString('fr-FR')+' FCFA × '+it.qty+'</div></div><button class="cart-remove" onclick="rm('+i+')">Retirer</button></div>';
    });
    html+='<div class="cart-total">Total : '+total.toLocaleString('fr-FR')+' FCFA</div>';
    el.innerHTML=html;
    window.rm=function(i){
      var c=JSON.parse(localStorage.getItem('denso_cart')||'[]');
      c.splice(i,1);
      localStorage.setItem('denso_cart',JSON.stringify(c));
      location.reload();
    };
  })();`;

  return layout({ title: "Panier · " + r.name, r, cfg, theme: t, slug: s, body, script });
}

// ============================================================
// COMMANDE
// ============================================================
export function checkoutPage(r: any, cfg: any): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const body = `
    <section class="section">
      <div class="container" style="max-width:620px">
        <a href="/${s}/panier" class="back-link">← Retour au panier</a>
        <h1>Finaliser la commande</h1>
        <div id="order-summary" style="margin:24px 0;padding:20px;background:var(--paper);border:1px solid var(--border);border-radius:12px"></div>
        <form id="checkout-form">
          <div class="form-group"><label>Nom complet *</label><input name="n" required autocomplete="name"></div>
          <div class="form-group"><label>Téléphone *</label><input name="p" type="tel" required autocomplete="tel"></div>
          <div class="form-group"><label>Type de commande</label>
            <select name="t">
              <option value="dine_in">Sur place</option>
              <option value="takeaway">À emporter</option>
              <option value="delivery">Livraison</option>
            </select>
          </div>
          <div class="form-group"><label>Adresse de livraison</label><textarea name="a" placeholder="Si livraison"></textarea></div>
          <div class="form-group"><label>Note pour le restaurant</label><textarea name="no"></textarea></div>
          <button type="submit" class="btn btn-block" id="submit-btn">Confirmer la commande</button>
        </form>
      </div>
    </section>`;

  const script = `(function(){
    var cart=JSON.parse(localStorage.getItem('denso_cart')||'[]');
    var sum=document.getElementById('order-summary');
    var total=cart.reduce(function(s,it){return s+it.price*it.qty;},0);
    if(!cart.length){
      sum.innerHTML='<p class="muted">Votre panier est vide.</p>';
    }else{
      var html='<h4 style="margin-bottom:12px">Récapitulatif</h4>';
      cart.forEach(function(it){html+='<div style="display:flex;justify-content:space-between;font-size:14px;padding:4px 0"><span>'+it.name+' × '+it.qty+'</span><span>'+it.price.toLocaleString('fr-FR')+' FCFA</span></div>';});
      html+='<div style="border-top:1px solid var(--border);margin-top:12px;padding-top:12px;font-weight:700;text-align:right;color:var(--coral);font-size:1.1rem">Total : '+total.toLocaleString('fr-FR')+' FCFA</div>';
      sum.innerHTML=html;
    }
    var form=document.getElementById('checkout-form');
    var btn=document.getElementById('submit-btn');
    form.addEventListener('submit',async function(e){
      e.preventDefault();
      if(!cart.length){alert('Panier vide');return;}
      btn.disabled=true;btn.textContent='Envoi...';
      var fd=new FormData(form);
      var payload={
        restaurant_slug:${J(s)},
        customer_name:fd.get('n'),
        customer_phone:fd.get('p'),
        order_type:fd.get('t'),
        delivery_address:fd.get('a'),
        customer_note:fd.get('no'),
                items:cart.map(function(it){return {product_id:it.id,qty:it.qty,options:it.options||[],note:it.note||''};})
      };
      try{
        var res=await fetch('/api/orders',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
        var d=await res.json();
        if(d.ok){localStorage.removeItem('denso_cart');location.href='/${s}/suivi/'+d.reference;}
        else{alert('Erreur : '+(d.error||'inconnue'));btn.disabled=false;btn.textContent='Confirmer la commande';}
      }catch(err){alert('Erreur réseau : '+err);btn.disabled=false;btn.textContent='Confirmer la commande';}
    });
  })();`;

  return layout({ title: "Commande · " + r.name, r, cfg, theme: t, slug: s, body, script });
}

// ============================================================
// SUIVI COMMANDE
// ============================================================
export function trackingPage(r: any, cfg: any, o: any): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  if (!o) {
    return layout({
      title: "Commande introuvable", r, cfg, theme: t, slug: s,
      body: `<section class="section"><div class="container text-center"><h1>Commande introuvable</h1><p class="muted" style="margin-top:16px">Cette référence n'existe pas.</p><a href="/${s}" class="btn" style="margin-top:24px">Retour à l'accueil</a></div></section>`
    });
  }
  const labels: any = {
    received: "Reçue", accepted: "Acceptée", preparing: "En préparation",
    ready: "Prête", delivering: "En livraison", served: "Servie",
    completed: "Terminée", cancelled: "Annulée"
  };
  const steps = ["received", "accepted", "preparing", "ready", "completed"];
  const currentIdx = steps.indexOf(o.status);
  const timeline = steps.map((st, i) => {
    const active = i <= currentIdx;
    const isCurrent = i === currentIdx;
    return `<div class="tl-step ${active ? "active" : ""} ${isCurrent ? "current" : ""}">
      <div class="tl-dot"></div>
      <div class="tl-label">${labels[st]}</div>
    </div>`;
  }).join("");

  const body = `
    <style>
      .tl{display:flex;justify-content:space-between;margin:32px 0;position:relative;padding:0 8px}
      .tl::before{content:'';position:absolute;top:11px;left:24px;right:24px;height:2px;background:var(--border);z-index:0}
      .tl-step{flex:1;text-align:center;position:relative;z-index:1}
      .tl-dot{width:22px;height:22px;border-radius:50%;background:var(--paper);border:2px solid var(--border);margin:0 auto 8px;transition:all .3s}
      .tl-step.active .tl-dot{background:var(--gold);border-color:var(--gold)}
      .tl-step.current .tl-dot{box-shadow:0 0 0 6px rgba(201,169,97,.25);animation:pulse 1.8s infinite}
      .tl-label{font-size:11px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
      .tl-step.active .tl-label{color:var(--primary)}
      @keyframes pulse{0%,100%{box-shadow:0 0 0 6px rgba(201,169,97,.25)}50%{box-shadow:0 0 0 12px rgba(201,169,97,.05)}}
    </style>
    <section class="section">
      <div class="container" style="max-width:680px">
        <a href="/${s}" class="back-link">← Retour</a>
        <h1>Suivi de commande</h1>
        <p class="muted" style="margin-top:8px">Référence : <strong style="color:var(--primary)">${esc(o.reference)}</strong></p>
        ${o.status === "cancelled"
          ? `<div class="alert alert-error" style="margin-top:24px">Cette commande a été annulée.</div>`
          : `<div class="tl">${timeline}</div>`}
        <div class="card" style="margin-top:24px">
          <div class="card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
              <span class="badge badge-gold">${esc(labels[o.status] || o.status)}</span>
              <span class="muted" style="font-size:13px">${new Date(o.created_at).toLocaleString("fr-FR")}</span>
            </div>
            <h4 style="margin-bottom:12px">Détail</h4>
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid var(--border)">
              <span>Client</span><span>${esc(o.customer_name)}</span>
            </div>
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid var(--border)">
              <span>Type</span><span>${esc(o.order_type === "dine_in" ? "Sur place" : o.order_type === "takeaway" ? "À emporter" : "Livraison")}</span>
            </div>
            <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid var(--border);font-weight:700;color:var(--coral);font-size:1.1rem;margin-top:8px">
              <span>Total</span><span>${Number(o.total).toLocaleString("fr-FR")} FCFA</span>
            </div>
          </div>
        </div>
        <p class="muted text-center" style="margin-top:24px;font-size:13px">Cette page se met à jour automatiquement toutes les 15 secondes.</p>
      </div>
    </section>`;

  return layout({
    title: "Suivi " + o.reference, r, cfg, theme: t, slug: s, body,
    script: "setTimeout(function(){location.reload();},15000);"
  });
}

// ============================================================
// CONTACT
// ============================================================
export function contactPage(r: any, cfg: any): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const hours = cfg.opening_hours || {};
  const hoursHtml = Object.keys(hours).length
    ? Object.entries(hours).map(([day, v]: any) =>
      `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)"><strong>${esc(day)}</strong><span>${esc(Array.isArray(v) ? v.map((x: any) => Array.isArray(x) ? x.join("–") : x).join(", ") : String(v))}</span></div>`
    ).join("")
    : `<p class="muted">Horaires à confirmer.</p>`;

  const body = `
    <section class="section">
      <div class="container">
        <div class="section-title"><h2>Contact</h2><span class="divider"></span><p>Nous sommes à votre écoute</p></div>
        <div class="grid grid-2">
          <div class="card"><div class="card-body">
            <h4 style="color:var(--gold);margin-bottom:12px">Téléphone</h4>
            <p style="font-size:1.1rem">${esc(cfg.phone || "—")}</p>
            ${cfg.whatsapp ? `<a href="https://wa.me/${esc(cfg.whatsapp)}" class="btn btn-sm" style="margin-top:12px" target="_blank" rel="noopener">WhatsApp</a>` : ""}
          </div></div>
          <div class="card"><div class="card-body">
            <h4 style="color:var(--gold);margin-bottom:12px">Adresse</h4>
            <p>${esc(((cfg.address_line1 || "") + " " + (cfg.city || "")).trim() || "—")}</p>
          </div></div>
          <div class="card"><div class="card-body">
            <h4 style="color:var(--gold);margin-bottom:12px">Email</h4>
            <p>${esc(cfg.email || "—")}</p>
          </div></div>
          <div class="card"><div class="card-body">
            <h4 style="color:var(--gold);margin-bottom:12px">Horaires</h4>
            ${hoursHtml}
          </div></div>
        </div>
      </div>
    </section>`;

  return layout({ title: "Contact · " + r.name, r, cfg, theme: t, slug: s, body });
}

// ============================================================
// RÉSERVATION
// ============================================================
export function reservationPage(r: any, cfg: any): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const today = new Date().toISOString().split("T")[0];

  const body = `
    <section class="section">
      <div class="container" style="max-width:600px">
        <h1>Réservation</h1>
        <p class="muted" style="margin:12px 0 32px">Réservez votre table en quelques secondes.</p>
        <form id="res-form">
          <div class="form-group"><label>Nom complet *</label><input name="n" required autocomplete="name"></div>
          <div class="form-group"><label>Téléphone *</label><input name="p" type="tel" required autocomplete="tel"></div>
          <div class="form-group"><label>Date *</label><input type="date" name="d" required min="${today}"></div>
          <div class="form-group"><label>Heure *</label><input type="time" name="h" required></div>
          <div class="form-group"><label>Nombre de personnes *</label><input type="number" name="g" value="2" min="1" max="20" required></div>
          <div class="form-group"><label>Note (allergies, occasion...)</label><textarea name="no"></textarea></div>
          <button type="submit" class="btn btn-block" id="res-btn">Envoyer la demande</button>
        </form>
        <div id="res-success" class="alert alert-success" style="display:none;margin-top:24px">Votre demande a été envoyée. Le restaurant vous confirmera par téléphone.</div>
      </div>
    </section>`;

  const script = `(function(){
    var f=document.getElementById('res-form');
    var btn=document.getElementById('res-btn');
    var ok=document.getElementById('res-success');
    f.addEventListener('submit',async function(e){
      e.preventDefault();
      btn.disabled=true;btn.textContent='Envoi...';
      var fd=new FormData(f);
      var payload={
        restaurant_slug:${J(s)},
        customer_name:fd.get('n'),
        customer_phone:fd.get('p'),
        reservation_date:fd.get('d'),
        reservation_time:fd.get('h'),
        party_size:parseInt(fd.get('g')),
        customer_note:fd.get('no')
      };
      try{
        var res=await fetch('/api/reservations',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
        var d=await res.json();
        if(d.ok){f.style.display='none';ok.style.display='block';}
        else{alert('Erreur : '+(d.error||'inconnue'));btn.disabled=false;btn.textContent='Envoyer la demande';}
      }catch(err){alert('Erreur réseau : '+err);btn.disabled=false;btn.textContent='Envoyer la demande';}
    });
  })();`;

  return layout({ title: "Réservation · " + r.name, r, cfg, theme: t, slug: s, body, script });
}

// ============================================================
// 404
// ============================================================
export function notFound(): string {
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Page introuvable</title>
<style>
body{font-family:Georgia,serif;text-align:center;padding:120px 20px;background:#F5F0E8;color:#1A0F0A;min-height:100vh;display:flex;flex-direction:column;justify-content:center;align-items:center}
h1{font-size:6rem;margin:0;color:#C9A961;font-weight:900}
p{font-size:1.1rem;color:#6B5B52;margin:12px 0 32px}
a{display:inline-block;padding:14px 32px;background:linear-gradient(135deg,#C9A961,#B8902E);color:#1A0F0A;text-decoration:none;border-radius:10px;font-weight:700;font-family:system-ui;font-size:14px}
</style></head>
<body><h1>404</h1><p>Cette page n'existe pas ou a été déplacée.</p><a href="/demo">Retour à l'accueil</a></body></html>`;
}
