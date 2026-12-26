export interface Theme {
  primary: string; secondary: string; accent: string; highlight: string;
  text: string; muted: string; bg: string; bgAlt: string; border: string;
}
export const defaultTheme: Theme = {
  primary: "#3E2723", secondary: "#FFFFFF", accent: "#D4AF37", highlight: "#FF6B4A",
  text: "#2C1810", muted: "#6B5B52", bg: "#FAF7F2", bgAlt: "#F0EAE0", border: "#E0D5C7"
};
export function themeFrom(r: any): Theme {
  return {
    primary: (r && r.primary_color) || defaultTheme.primary,
    secondary: (r && r.secondary_color) || defaultTheme.secondary,
    accent: (r && r.accent_color) || defaultTheme.accent,
    highlight: (r && r.highlight_color) || defaultTheme.highlight,
    text: defaultTheme.text, muted: defaultTheme.muted,
    bg: defaultTheme.bg, bgAlt: defaultTheme.bgAlt, border: defaultTheme.border
  };
}
export function cssVars(t: Theme): string {
  return ":root{--primary:" + t.primary + ";--secondary:" + t.secondary +
    ";--accent:" + t.accent + ";--highlight:" + t.highlight +
    ";--text:" + t.text + ";--muted:" + t.muted + ";--bg:" + t.bg +
    ";--bg-alt:" + t.bgAlt + ";--border:" + t.border + ";}";
}
export const globalCss = [
  "*{box-sizing:border-box;margin:0;padding:0}",
  "body{font-family:Inter,-apple-system,sans-serif;color:var(--text);background:var(--bg);line-height:1.6;font-size:16px}",
  "h1,h2,h3{font-family:'Playfair Display',Georgia,serif;color:var(--primary);font-weight:700}",
  "h1{font-size:clamp(1.8rem,6vw,3rem);line-height:1.1}",
  "h2{font-size:clamp(1.4rem,4vw,2.2rem)}",
  "a{color:var(--primary);text-decoration:none}a:hover{color:var(--highlight)}",
  "img{max-width:100%;height:auto;display:block}",
  ".container{max-width:1100px;margin:0 auto;padding:0 20px}",
  ".site-header{background:var(--primary);color:var(--secondary);padding:14px 0;position:sticky;top:0;z-index:100}",
  ".site-header .container{display:flex;align-items:center;justify-content:space-between;gap:12px}",
  ".logo{display:flex;align-items:center;gap:10px;color:var(--secondary);font-family:'Playfair Display',serif;font-weight:700;font-size:17px}",
  ".logo-svg,.logo-img{width:40px;height:40px;flex-shrink:0;border-radius:8px}",
  ".logo-img{object-fit:cover}",
  ".nav{display:flex;gap:16px;align-items:center}",
  ".nav a{color:var(--secondary);font-size:14px;font-weight:500}",
  ".nav a:hover{color:var(--accent)}",
  ".nav .btn-nav{background:var(--accent);color:var(--primary);padding:6px 14px;border-radius:6px;font-weight:600}",
  "@media(max-width:640px){.nav a:not(.btn-nav){display:none}}",
  ".hero{background:linear-gradient(135deg,var(--primary),#5D4037);color:var(--secondary);padding:70px 0;text-align:center}",
  ".hero h1{color:var(--secondary);margin-bottom:12px}",
  ".hero p{color:var(--accent);font-size:1.15rem;margin-bottom:24px}",
  ".btn{display:inline-block;background:var(--accent);color:var(--primary);padding:12px 24px;border-radius:8px;font-weight:600;font-size:15px;border:none;cursor:pointer}",
  ".btn:hover{background:var(--highlight);color:var(--secondary)}",
  ".btn-sm{padding:6px 12px;font-size:13px}",
  ".btn-outline{background:transparent;color:var(--accent);border:2px solid var(--accent)}",
  ".section{padding:56px 0}.section-alt{background:var(--bg-alt)}",
  ".section-title{text-align:center;margin-bottom:40px}",
  ".section-title p{color:var(--muted);max-width:600px;margin:8px auto 0}",
  ".grid{display:grid;gap:20px}",
  ".grid-3{grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}",
  ".grid-2{grid-template-columns:repeat(auto-fit,minmax(300px,1fr))}",
  ".card{background:var(--secondary);border:1px solid var(--border);border-radius:12px;overflow:hidden}",
  ".card-body{padding:18px}",
  ".card-img{aspect-ratio:4/3;background:var(--bg-alt);object-fit:cover;width:100%;display:flex;align-items:center;justify-content:center;color:var(--accent);font-size:3rem}",
  ".price{color:var(--highlight);font-weight:700;font-size:1.15rem;margin-top:8px}",
  ".desc{color:var(--muted);font-size:14px;margin:6px 0}",
  ".site-footer{background:var(--primary);color:var(--secondary);padding:40px 0 20px;margin-top:60px}",
  ".site-footer h4{color:var(--accent);margin-bottom:10px;font-family:Inter,sans-serif;font-size:13px;text-transform:uppercase}",
  ".site-footer a{color:var(--secondary);font-size:14px}",
  ".footer-bottom{border-top:1px solid rgba(255,255,255,0.15);margin-top:24px;padding-top:20px;text-align:center;font-size:12px;opacity:0.7}",
  ".form-group{margin-bottom:14px}",
  ".form-group label{display:block;margin-bottom:5px;font-weight:600;font-size:14px}",
  ".form-group input,.form-group textarea,.form-group select{width:100%;padding:10px;border:1px solid var(--border);border-radius:8px;font-size:16px;font-family:inherit;background:var(--secondary)}",
  ".form-group textarea{min-height:80px}",
  ".alert{padding:14px;border-radius:8px;margin-bottom:14px;background:#E3F2FD;color:#1565C0}",
  ".kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;margin-bottom:24px}",
  ".kpi{background:var(--secondary);padding:16px;border-radius:10px;border:1px solid var(--border);text-align:center}",
  ".kpi .value{font-size:1.7rem;font-weight:700;color:var(--highlight);font-family:'Playfair Display',serif}",
  ".kpi .label{font-size:12px;color:var(--muted);text-transform:uppercase}",
  ".kitchen-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}",
  "@media(max-width:768px){.kitchen-grid{grid-template-columns:1fr}}",
  ".kitchen-col{background:var(--bg-alt);padding:14px;border-radius:10px}",
  ".order-card{background:var(--secondary);padding:10px;border-radius:8px;margin-bottom:10px;border-left:4px solid var(--accent);font-size:13px}",
  ".badge{display:inline-block;padding:3px 10px;border-radius:12px;font-size:12px;font-weight:600;background:var(--bg-alt);color:var(--primary)}",
  ".badge-accent{background:var(--accent);color:var(--primary)}",
  ".admin-nav{background:var(--secondary);padding:12px 0;border-bottom:1px solid var(--border)}",
  ".admin-nav .container{display:flex;gap:12px;overflow-x:auto}",
  ".admin-nav a{padding:6px 14px;border-radius:6px;font-size:13px;font-weight:600;white-space:nowrap}",
  ".admin-nav a.active{background:var(--primary);color:var(--secondary)}",
  ".back-link{display:inline-block;margin-bottom:14px;font-size:14px;color:var(--muted)}",
  "table{width:100%;border-collapse:collapse;font-size:14px}",
  "th,td{padding:10px;text-align:left;border-bottom:1px solid var(--border)}"
].join("\n");
export function logoHtml(r: any): string {
  if (r && r.logo_url) {
    return '<img src="' + r.logo_url + '" alt="' + (r.name || "Logo") + '" class="logo-img">';
  }
  var n = ((r && r.name) || "Denso").split(" ").filter(function(w: string) { return w.length > 0; }).slice(0, 2).map(function(w: string) { return w[0].toUpperCase(); }).join("");
  var p = (r && r.primary_color) || defaultTheme.primary;
  var a = (r && r.accent_color) || defaultTheme.accent;
  return '<svg class="logo-svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="' + p + '"/><text x="20" y="26" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-size="18" font-weight="700" fill="' + a + '">' + n + '</text></svg>';
}
