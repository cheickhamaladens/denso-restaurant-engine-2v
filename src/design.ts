// ============================================================
// DENSO Restaurant Engine — Design System Premium
// Direction : brun très foncé, noir profond, crème, or, corail
// Typo : Playfair Display (titres) + Inter (corps)
// ============================================================

export interface Theme {
  primary: string;
  gold: string;
  coral: string;
  cream: string;
  paper: string;
  ink: string;
  muted: string;
  border: string;
}

export const THEME: Theme = {
  primary: "#1A0F0A",
  gold: "#C9A961",
  coral: "#E85D3F",
  cream: "#F5F0E8",
  paper: "#FFFFFF",
  ink: "#1A0F0A",
  muted: "#6B5B52",
  border: "#E8DFD2",
};

export function themeFromRestaurant(r: any): Theme {
  return {
    ...THEME,
    primary: (r && r.primary_color) || THEME.primary,
    gold: (r && r.accent_color) || THEME.gold,
    coral: (r && r.highlight_color) || THEME.coral,
  };
}

export function cssVars(t: Theme): string {
  return `:root{
    --primary:${t.primary};
    --gold:${t.gold};
    --coral:${t.coral};
    --cream:${t.cream};
    --paper:${t.paper};
    --ink:${t.ink};
    --muted:${t.muted};
    --border:${t.border};
    --font-display:'Playfair Display',Georgia,serif;
    --font-body:'Inter',system-ui,-apple-system,sans-serif;
  }`;
}

export const BASE_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{font-family:var(--font-body);color:var(--ink);background:var(--cream);line-height:1.65;-webkit-font-smoothing:antialiased;overflow-x:hidden}
img{max-width:100%;height:auto;display:block}
a{color:inherit;text-decoration:none;transition:color .2s ease}
a:hover{color:var(--gold)}
button{font-family:inherit;cursor:pointer;border:none;background:none}
input,textarea,select{font-family:inherit;font-size:16px}
h1,h2,h3,h4{font-family:var(--font-display);font-weight:700;letter-spacing:-.02em;color:var(--ink)}
h1{font-size:clamp(2.25rem,6vw,4.5rem);line-height:1.05;font-weight:900}
h2{font-size:clamp(1.75rem,4vw,3rem);line-height:1.15}
h3{font-size:clamp(1.15rem,2vw,1.5rem)}
h4{font-size:1rem;letter-spacing:.08em;text-transform:uppercase;font-family:var(--font-body);font-weight:700}

.container{max-width:1200px;margin:0 auto;padding:0 24px}
@media(min-width:768px){.container{padding:0 40px}}

.site-header{position:sticky;top:0;z-index:100;background:rgba(26,15,10,.88);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border-bottom:1px solid rgba(201,169,97,.12);color:#fff}
.site-header .container{display:flex;align-items:center;justify-content:space-between;padding-top:14px;padding-bottom:14px;gap:16px}
.logo{display:flex;align-items:center;gap:12px;font-family:var(--font-display);font-weight:700;font-size:17px;color:#fff}
.logo:hover{color:var(--gold)}
.logo-svg,.logo-img{width:40px;height:40px;border-radius:10px;flex-shrink:0}
.logo-img{object-fit:cover}
.nav{display:flex;align-items:center;gap:6px}
.nav a{padding:8px 14px;border-radius:8px;font-size:14px;font-weight:500;color:rgba(255,255,255,.85);transition:all .2s}
.nav a:hover{color:var(--gold);background:rgba(255,255,255,.05)}
.nav .btn-nav{background:linear-gradient(135deg,var(--gold) 0%,#B8902E 100%);color:var(--primary);font-weight:600;padding:10px 20px;box-shadow:0 4px 14px rgba(201,169,97,.28)}
.nav .btn-nav:hover{transform:translateY(-1px);color:var(--primary);box-shadow:0 6px 20px rgba(201,169,97,.42)}
@media(max-width:720px){.nav a:not(.btn-nav){display:none}.nav .btn-nav{padding:8px 16px;font-size:13px}}

.hero{position:relative;overflow:hidden;background:radial-gradient(ellipse at 50% 0%,#2D1A12 0%,var(--primary) 70%);color:#fff;padding:120px 0 140px;text-align:center}
.hero::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 20% 20%,rgba(201,169,97,.12) 0%,transparent 40%),radial-gradient(circle at 80% 60%,rgba(232,93,63,.08) 0%,transparent 45%);pointer-events:none}
.hero::after{content:'';position:absolute;bottom:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,var(--gold),transparent);opacity:.4}
.hero .container{position:relative}
.hero h1{color:#fff;margin-bottom:20px;text-shadow:0 2px 40px rgba(0,0,0,.3)}
.hero p{color:rgba(255,255,255,.72);font-size:clamp(1rem,2vw,1.2rem);max-width:640px;margin:0 auto 40px;line-height:1.5}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:15px 32px;border-radius:10px;font-weight:600;font-size:15px;background:linear-gradient(135deg,var(--gold) 0%,#B8902E 100%);color:var(--primary);box-shadow:0 6px 20px rgba(201,169,97,.28);transition:all .28s cubic-bezier(.4,0,.2,1)}
.btn:hover{transform:translateY(-2px);box-shadow:0 10px 28px rgba(201,169,97,.42);color:var(--primary)}
.btn:active{transform:translateY(0)}
.btn-outline{background:transparent;color:var(--gold);border:1.5px solid var(--gold);box-shadow:none}
.btn-outline:hover{background:var(--gold);color:var(--primary);box-shadow:0 6px 20px rgba(201,169,97,.28)}
.btn-sm{padding:10px 18px;font-size:13px;border-radius:8px}
.btn-block{width:100%}
.btn-dark{background:var(--primary);color:#fff}
.btn-dark:hover{background:#2D1A12;color:var(--gold)}

.section{padding:90px 0}
.section-alt{background:var(--paper)}
@media(max-width:768px){.section{padding:60px 0}}
.section-title{text-align:center;margin-bottom:64px}
.section-title h2{margin-bottom:16px}
.section-title p{color:var(--muted);max-width:560px;margin:0 auto;font-size:1.05rem;line-height:1.6}
.section-title .divider{display:block;width:56px;height:2px;margin:24px auto 0;background:linear-gradient(90deg,transparent,var(--gold),transparent)}

.grid{display:grid;gap:28px}
.grid-2{grid-template-columns:repeat(auto-fit,minmax(320px,1fr))}
.grid-3{grid-template-columns:repeat(auto-fit,minmax(280px,1fr))}
.grid-4{grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}

.card{background:var(--paper);border:1px solid var(--border);border-radius:16px;overflow:hidden;transition:all .35s cubic-bezier(.4,0,.2,1);display:flex;flex-direction:column}
.card:hover{transform:translateY(-6px);border-color:rgba(201,169,97,.5);box-shadow:0 24px 48px -16px rgba(26,15,10,.18)}
.card-img{aspect-ratio:4/3;object-fit:cover;width:100%;background:var(--border);transition:transform .6s cubic-bezier(.4,0,.2,1)}
.card:hover .card-img{transform:scale(1.06)}
.card-body{padding:24px;display:flex;flex-direction:column;flex:1}
.card-body h3{margin-bottom:8px}
.card-body .desc{color:var(--muted);font-size:14px;line-height:1.5;margin-bottom:16px;flex:1}
.card-body .price{font-family:var(--font-display);font-weight:700;font-size:1.4rem;color:var(--coral)}
.card-img-placeholder{aspect-ratio:4/3;background:linear-gradient(135deg,var(--border) 0%,#F0EAE0 100%);display:flex;align-items:center;justify-content:center;color:var(--gold);font-size:3rem;opacity:.35}

.category-title{display:inline-block;font-family:var(--font-display);font-size:1.75rem;font-weight:700;padding-bottom:12px;margin-bottom:36px;border-bottom:2px solid var(--gold);color:var(--ink)}

.form-group{margin-bottom:20px}
.form-group label{display:block;margin-bottom:8px;font-weight:600;font-size:12px;color:var(--primary);text-transform:uppercase;letter-spacing:.08em}
.form-group input,.form-group textarea,.form-group select{width:100%;padding:14px 16px;border:1.5px solid var(--border);border-radius:10px;background:var(--paper);color:var(--ink);font-size:15px;transition:all .2s}
.form-group input:focus,.form-group textarea:focus,.form-group select:focus{outline:none;border-color:var(--gold);box-shadow:0 0 0 4px rgba(201,169,97,.12)}
.form-group textarea{min-height:100px;resize:vertical;font-family:inherit}

.alert{padding:16px 20px;border-radius:10px;margin-bottom:20px;font-size:14px;line-height:1.5}
.alert-info{background:rgba(201,169,97,.1);color:#7A5F1E;border:1px solid rgba(201,169,97,.25)}
.alert-success{background:rgba(46,125,50,.1);color:#2E7D32;border:1px solid rgba(46,125,50,.25)}
.alert-error{background:rgba(198,40,40,.1);color:#C62828;border:1px solid rgba(198,40,40,.25)}

.badge{display:inline-block;padding:5px 12px;border-radius:20px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;background:var(--cream);color:var(--primary)}
.badge-gold{background:var(--gold);color:var(--primary)}
.badge-coral{background:var(--coral);color:#fff}
.badge-dark{background:var(--primary);color:var(--gold)}

.site-footer{background:var(--primary);color:#fff;padding:80px 0 32px;margin-top:100px;position:relative}
.site-footer::before{content:'';position:absolute;top:0;left:0;right:0;height:1px;background:linear-gradient(90deg,transparent,var(--gold),transparent);opacity:.3}
.site-footer h4{color:var(--gold);font-size:11px;letter-spacing:.12em;margin-bottom:18px;font-weight:700}
.site-footer p,.site-footer a{color:rgba(255,255,255,.65);font-size:14px;line-height:1.9}
.site-footer a:hover{color:var(--gold)}
.footer-bottom{border-top:1px solid rgba(255,255,255,.08);margin-top:56px;padding-top:28px;text-align:center;font-size:12px;color:rgba(255,255,255,.45);letter-spacing:.04em}

.back-link{display:inline-flex;align-items:center;gap:6px;font-size:14px;color:var(--muted);margin-bottom:24px;transition:color .2s}
.back-link:hover{color:var(--gold)}

@media(prefers-reduced-motion:no-preference){
  .card,.hero-content{animation:fadeUp .7s cubic-bezier(.4,0,.2,1) both}
  .card:nth-child(1){animation-delay:.05s}
  .card:nth-child(2){animation-delay:.1s}
  .card:nth-child(3){animation-delay:.15s}
  .card:nth-child(4){animation-delay:.2s}
  .card:nth-child(5){animation-delay:.25s}
  .card:nth-child(6){animation-delay:.3s}
  .card:nth-child(7){animation-delay:.35s}
  .card:nth-child(8){animation-delay:.4s}
  @keyframes fadeUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
  @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
}

@media(max-width:640px){
  .section-title{margin-bottom:40px}
  .section-title h2{font-size:1.6rem}
  .btn{padding:14px 24px;font-size:14px}
  .card-body{padding:20px}
  h1{font-size:2rem}
}

.text-center{text-align:center}
.muted{color:var(--muted)}
.hidden{display:none}
`;

export function esc(s: any): string {
  if (!s) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function price(amount: any, currency?: string): string {
  const n = Number(amount) || 0;
  if (!currency || currency === "XOF" || currency === "FCFA") {
    return n.toLocaleString("fr-FR") + " FCFA";
  }
  return n.toLocaleString("fr-FR") + " " + currency;
}

export function logo(r: any): string {
  if (r && r.logo_url) {
    return `<img src="${esc(r.logo_url)}" alt="${esc(r.name || "Logo")}" class="logo-img">`;
  }
  const name = (r && r.name) || "Denso";
  const initials = name.split(" ").filter((w: string) => w.length > 0).slice(0, 2)
    .map((w: string) => w[0].toUpperCase()).join("");
  const primary = (r && r.primary_color) || "#1A0F0A";
  const gold = (r && r.accent_color) || "#C9A961";
  return `<svg class="logo-svg" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${primary}"/><stop offset="100%" stop-color="#2D1A12"/></linearGradient></defs>
<rect width="40" height="40" rx="10" fill="url(#lg)"/>
<text x="20" y="26" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-size="18" font-weight="700" fill="${gold}">${initials}</text>
</svg>`;
}
