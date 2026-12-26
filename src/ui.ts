import { Theme, cssVars, BASE_CSS, logo, esc } from "./design";

export interface LayoutOpts {
  title: string;
  r: any;
  cfg?: any;
  theme: Theme;
  body: string;
  slug: string;
  script?: string;
  extraCss?: string;
  metaDescription?: string;
  ogImage?: string;
}

export function layout(o: LayoutOpts): string {
  const p = "/" + o.slug;
  const name = o.r?.name || "Restaurant";
  const meta = o.metaDescription
    || o.cfg?.description
    || `${name} — commandez en ligne, réservez votre table`;
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(meta)}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(meta)}">
${o.ogImage ? `<meta property="og:image" content="${esc(o.ogImage)}">` : ""}
<meta name="theme-color" content="${o.theme.primary}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;0,900;1,400&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>${cssVars(o.theme)}${BASE_CSS}${o.extraCss || ""}</style>
</head>
<body>
<header class="site-header">
  <div class="container">
    <a href="${p}" class="logo">${logo(o.r)}<span>${esc(name)}</span></a>
    <nav class="nav">
      <a href="${p}/menu">Menu</a>
      <a href="${p}/reservation">Réserver</a>
      <a href="${p}/contact">Contact</a>
      <a href="${p}/panier" class="btn-nav">Panier</a>
    </nav>
  </div>
</header>
<main>${o.body}</main>
<footer class="site-footer">
  <div class="container">
    <div class="grid grid-3">
      <div>
        <h4>${esc(name)}</h4>
        <p>${esc(o.cfg?.description || "")}</p>
      </div>
      <div>
        <h4>Navigation</h4>
        <p>
          <a href="${p}/menu">Menu</a><br>
          <a href="${p}/reservation">Réservation</a><br>
          <a href="${p}/contact">Contact</a><br>
          <a href="${p}/panier">Panier</a>
        </p>
      </div>
      <div>
        <h4>Contact</h4>
        <p>
          ${o.cfg?.phone ? esc(o.cfg.phone) + "<br>" : ""}
          ${o.cfg?.email ? esc(o.cfg.email) + "<br>" : ""}
          ${o.cfg?.city ? esc(o.cfg.city) : ""}
        </p>
      </div>
    </div>
    <div class="footer-bottom">
      © ${new Date().getFullYear()} ${esc(name)} · Propulsé par DENSO Engine
    </div>
  </div>
</footer>
${o.script ? `<script>${o.script}</script>` : ""}
</body>
</html>`;
}
