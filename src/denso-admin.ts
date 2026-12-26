import { THEME } from "./design";
import { layout } from "./ui";

export function densoAdminPage(): string {
  const r = {
    name: "DENSO",
    slug: "denso",
    primary_color: "#1A0F0A",
    accent_color: "#C9A961",
    highlight_color: "#E85D3F",
  };
  const body = `
    <style>
      .denso-hero{background:radial-gradient(ellipse at 50% 0%,#2D1A12 0%,#1A0F0A 70%);color:#fff;padding:100px 0 80px;text-align:center;position:relative}
      .denso-hero h1{color:#fff;margin-bottom:16px;font-size:clamp(2rem,5vw,3.5rem)}
      .denso-hero p{color:rgba(255,255,255,.7);max-width:560px;margin:0 auto;font-size:1.05rem}
      .module-card{background:var(--paper);border:1px solid var(--border);border-radius:16px;padding:24px;transition:all .3s;display:flex;flex-direction:column}
      .module-card:hover{border-color:var(--gold);transform:translateY(-4px);box-shadow:0 16px 32px -8px rgba(26,15,10,.12)}
      .module-card h3{margin-bottom:8px;font-family:'Playfair Display',serif;font-size:1.15rem}
      .module-card p{color:var(--muted);font-size:14px;line-height:1.5;flex:1;margin-bottom:16px}
    </style>
    <section class="denso-hero">
      <div class="container">
        <h1>DENSO · Administration centrale</h1>
        <p>Le moteur central de gestion multi-restaurants. Chaque établissement dispose de son espace isolé, configuré depuis ce tableau de bord.</p>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="section-title">
          <h2>Modules du moteur</h2>
          <span class="divider"></span>
        </div>
        <div class="grid grid-3">
          <div class="module-card">
            <h3>Site de démonstration</h3>
            <p>Restaurant de test entièrement fonctionnel : menu, commandes, cuisine, service.</p>
            <a href="/demo" class="btn btn-sm">Ouvrir /demo</a>
          </div>
          <div class="module-card">
            <h3>Création de restaurants</h3>
            <p>Provisionner un nouvel établissement : slug, configuration, modules activés, plan commercial.</p>
            <span class="badge">Stade 6</span>
          </div>
          <div class="module-card">
            <h3>Identités visuelles</h3>
            <p>Modifier logo, couleurs, typographies par restaurant depuis une interface centralisée.</p>
            <span class="badge">Stade 6</span>
          </div>
          <div class="module-card">
            <h3>Gestion des domaines</h3>
            <p>Associer des domaines personnalisés à chaque restaurant.</p>
            <span class="badge">Stade 6</span>
          </div>
          <div class="module-card">
            <h3>Prévisualisation</h3>
            <p>Voir les modifications d'un restaurant avant publication.</p>
            <span class="badge">Stade 6</span>
          </div>
          <div class="module-card">
            <h3>Support client</h3>
            <p>Demandes de modifications envoyées par les propriétaires.</p>
            <span class="badge">Stade 6</span>
          </div>
        </div>
      </div>
    </section>`;
  return layout({ title: "DENSO Admin", r, theme: THEME, slug: "denso", body });
}
