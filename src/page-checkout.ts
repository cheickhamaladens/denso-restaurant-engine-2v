import { layout } from "./ui";
import { themeFromRestaurant, esc } from "./design";

const J = (v: any) => JSON.stringify(v).replace(/</g, "\\u003c");

export function checkoutPage(r: any, cfg: any, tableCookie?: string): string {
  const t = themeFromRestaurant(r);
  const s = r.slug;
  const table = /^[0-9]{1,3}$/.test(tableCookie || "") ? Number(tableCookie) : 0;

  // Avec un QR code : ni nom, ni téléphone, ni adresse
  const fields = table
    ? `<p style="margin-bottom:20px"><strong>Table ${table}</strong></p>`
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
    var table=${table};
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
    if(!table){f.t.addEventListener('change',adapt);adapt();}

    function value(name){return f[name]?f[name].value:'';}
    function retry(message){alert(message);btn.disabled=false;btn.textContent='Confirmer la commande';}

    form.addEventListener('submit',async function(e){
      e.preventDefault();
      btn.disabled=true;btn.textContent='Envoi...';
      var payload={
        restaurant_slug:${J(s)},
        table_number:table||null,
        order_type:table?'dine_in':value('t'),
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
