import { esc } from "./design";

const ERROR_LABELS: Record<string, string> = {
  invalid_credentials: "Email ou mot de passe incorrect.",
  invalid_email: "Email invalide.",
  invalid_password: "Mot de passe invalide (8 caractères minimum).",
  account_inactive: "Ce compte est désactivé.",
  login_failed: "Erreur de connexion. Réessayez.",
};

export function loginPage(opts: { error?: string; next?: string; email?: string }): string {
  const next = opts.next || "/";
  const email = opts.email || "";
  const errorMsg = opts.error ? (ERROR_LABELS[opts.error] || "Erreur inconnue.") : "";
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Connexion · DENSO Engine</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Inter,system-ui,sans-serif;min-height:100vh;background:radial-gradient(ellipse at 50% 0%,#2D1A12 0%,#1A0F0A 70%);color:#fff;display:flex;align-items:center;justify-content:center;padding:24px}
.card{width:100%;max-width:420px;background:rgba(255,255,255,.04);border:1px solid rgba(201,169,97,.2);border-radius:16px;padding:40px 32px;backdrop-filter:blur(12px)}
.brand{text-align:center;margin-bottom:32px}
.brand h1{font-family:'Playfair Display',Georgia,serif;font-weight:900;font-size:1.6rem;color:#fff;margin-bottom:6px}
.brand p{color:rgba(255,255,255,.55);font-size:13px;letter-spacing:.05em;text-transform:uppercase}
.field{margin-bottom:18px}
.field label{display:block;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.08em;color:#C9A961;margin-bottom:8px}
.field input{width:100%;padding:14px 16px;border:1.5px solid rgba(201,169,97,.25);border-radius:10px;background:rgba(255,255,255,.05);color:#fff;font-size:15px;font-family:inherit;transition:border-color .2s}
.field input:focus{outline:none;border-color:#C9A961;background:rgba(255,255,255,.08)}
.error{background:rgba(232,93,63,.15);border:1px solid rgba(232,93,63,.4);color:#FFB199;padding:12px 14px;border-radius:10px;font-size:13px;margin-bottom:18px;line-height:1.5}
.btn{width:100%;padding:15px;border:none;border-radius:10px;background:linear-gradient(135deg,#C9A961 0%,#B8902E 100%);color:#1A0F0A;font-weight:700;font-size:15px;cursor:pointer;transition:transform .2s,box-shadow .2s;font-family:inherit}
.btn:hover{transform:translateY(-1px);box-shadow:0 8px 20px rgba(201,169,97,.35)}
.btn:disabled{opacity:.6;cursor:not-allowed;transform:none}
.foot{text-align:center;margin-top:24px;color:rgba(255,255,255,.4);font-size:12px}
.foot a{color:#C9A961;text-decoration:none}
</style>
</head>
<body>
<div class="card">
  <div class="brand">
    <h1>DENSO Engine</h1>
    <p>Espace professionnel</p>
  </div>
  ${errorMsg ? `<div class="error">${esc(errorMsg)}</div>` : ""}
  <form method="POST" action="/login" id="loginForm">
    <input type="hidden" name="next" value="${esc(next)}">
    <div class="field">
      <label>Email</label>
      <input type="email" name="email" required autocomplete="email" value="${esc(email)}" autofocus>
    </div>
    <div class="field">
      <label>Mot de passe</label>
      <input type="password" name="password" required autocomplete="current-password" minlength="8">
    </div>
    <button type="submit" class="btn" id="submitBtn">Se connecter</button>
  </form>
  <div class="foot">
    <a href="/demo">← Retour au site</a>
  </div>
</div>
<script>
document.getElementById('loginForm').addEventListener('submit', function() {
  var b = document.getElementById('submitBtn');
  b.disabled = true;
  b.textContent = 'Connexion...';
});
</script>
</body>
</html>`;
}
