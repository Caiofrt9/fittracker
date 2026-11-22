// FitTracker — widget para o app Scriptable (iPhone)
// Funciona na TELA DE BLOQUEIO (retangular, redondo e linha de texto) e na TELA DE INÍCIO (pequeno e médio).
// Na primeira vez, rode o script dentro do Scriptable para entrar com o e-mail e a senha do FitTracker.
// Eles ficam guardados só no seu iPhone (Keychain).

const SB_URL = "https://zcfqmanozkcnoogomvtc.supabase.co";
const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpjZnFtYW5vemtjbm9vZ29tdnRjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5NjY1MjMsImV4cCI6MjEwOTU0MjUyM30.XY36Ry4PF8dsiODbvReGTu9I46njq_ArfrHVytPaxos";
const APP_URL = "https://fittracker-caio.netlify.app";

const PLAN = { 1: "mt", 2: "mu", 3: "mt", 4: "mu", 5: "mt", 6: "mu" }; // dom = descanso
const NOME = { mt: "Muay thai", mu: "Musculação", ou: "Outro" };
const LETRA = ["D", "S", "T", "Q", "Q", "S", "S"];

const C = {
  bg: new Color("#111317"), card: new Color("#1a1d23"), fg: Color.white(), muted: new Color("#9aa1ad"),
  gold: new Color("#e5ad3c"), blue: new Color("#6b97ec"), red: new Color("#ef4b57"), gray: new Color("#6d7380"),
  good: new Color("#4cc27e"), line: new Color("#2c3038")
};

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const kg = (n) => Number(n).toFixed(1).replace(".", ",");

// ---------- login ----------
async function credenciais(forcar) {
  let email = Keychain.contains("ft_email") ? Keychain.get("ft_email") : "";
  let senha = Keychain.contains("ft_senha") ? Keychain.get("ft_senha") : "";
  if ((forcar || !email || !senha) && config.runsInApp) {
    const a = new Alert();
    a.title = "FitTracker";
    a.message = "Entre com o mesmo e-mail e senha do app. Ficam guardados só neste iPhone.";
    a.addTextField("E-mail", email);
    a.addSecureTextField("Senha", "");
    a.addAction("Entrar");
    a.addCancelAction("Cancelar");
    if ((await a.present()) === -1) return null;
    email = a.textFieldValue(0).trim();
    senha = a.textFieldValue(1);
    Keychain.set("ft_email", email);
    Keychain.set("ft_senha", senha);
    if (Keychain.contains("ft_tok")) Keychain.remove("ft_tok");
  }
  return email && senha ? { email, senha } : null;
}

async function token(c) {
  if (Keychain.contains("ft_tok")) {
    try { const t = JSON.parse(Keychain.get("ft_tok")); if (t.exp > Date.now() + 60000) return t.at; } catch (e) {}
  }
  const r = new Request(SB_URL + "/auth/v1/token?grant_type=password");
  r.method = "POST";
  r.headers = { apikey: SB_KEY, "Content-Type": "application/json" };
  r.body = JSON.stringify({ email: c.email, password: c.senha });
  const j = await r.loadJSON();
  if (!j.access_token) { const e = new Error("login"); e.login = true; throw e; }
  Keychain.set("ft_tok", JSON.stringify({ at: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 }));
  return j.access_token;
}

async function get(path, at) {
  const r = new Request(SB_URL + "/rest/v1/" + path);
  r.headers = { apikey: SB_KEY, Authorization: "Bearer " + at };
  const j = await r.loadJSON();
  if (!Array.isArray(j)) throw new Error((j && (j.message || j.msg)) || "erro ao ler dados");
  return j;
}

// ---------- dados ----------
async function carregar(at) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const d0 = new Date(hoje); d0.setDate(hoje.getDate() - hoje.getDay()); // domingo
  const [pesos, semana, primeiroT, cfg] = await Promise.all([
    get("pesagens?select=data,kg&order=data.asc", at),
    get("treinos?select=data,tipo&data=gte." + iso(d0) + "&order=data.asc", at),
    get("treinos?select=data&order=data.asc&limit=1", at),
    get("config?select=meta_kg&limit=1", at)
  ]);
  const meta = cfg[0] && cfg[0].meta_kg != null ? Number(cfg[0].meta_kg) : 80;
  const inicio = [pesos[0] && pesos[0].data, primeiroT[0] && primeiroT[0].data].filter(Boolean).sort()[0] || null;
  const hojeS = iso(hoje);
  const dias = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(d0); d.setDate(d0.getDate() + i);
    const s = iso(d), ts = semana.filter((t) => t.data === s);
    let st = "futuro";
    if (ts.length) st = ts.some((t) => t.tipo === "mt") ? "mt" : ts[0].tipo;
    else if (s === hojeS) st = "hoje";
    else if (inicio && s >= inicio && s < hojeS) st = "faltou";
    else if (!PLAN[d.getDay()]) st = "descanso";
    dias.push({ s, st, i });
  }
  const feitos = dias.filter((d) => ["mt", "mu", "ou"].includes(d.st)).length;
  const p0 = pesos[0], p1 = pesos[pesos.length - 1];
  const hojeTreinos = semana.filter((t) => t.data === hojeS);
  return {
    meta, dias, feitos, alvo: 6,
    peso: p1 ? Number(p1.kg) : null,
    inicial: p0 ? Number(p0.kg) : null,
    perdido: p0 && p1 ? Number(p0.kg) - Number(p1.kg) : null,
    faltam: p1 ? Math.max(0, Number(p1.kg) - meta) : null,
    pct: p0 && p1 && Number(p0.kg) > meta ? Math.max(0, Math.min(1, (Number(p0.kg) - Number(p1.kg)) / (Number(p0.kg) - meta))) : 0,
    hojeFeito: hojeTreinos.length ? hojeTreinos.map((t) => NOME[t.tipo]).join(" + ") : null,
    hojePlano: PLAN[hoje.getDay()] ? NOME[PLAN[hoje.getDay()]] : "Descanso"
  };
}

// ---------- símbolos e cores ----------
const SIMB = { mt: "●", mu: "●", ou: "●", faltou: "✕", hoje: "◎", futuro: "○", descanso: "–" };
const COR = { mt: C.gold, mu: C.blue, ou: C.gray, faltou: C.red, hoje: C.fg, futuro: C.line, descanso: C.line };

function linhaHoje(d) {
  return d.hojeFeito ? "Hoje: " + d.hojeFeito + " ✓" : d.hojePlano === "Descanso" ? "Hoje: descanso" : "Hoje: " + d.hojePlano;
}

// ---------- widgets ----------
function wRetangular(d) {
  const w = new ListWidget();
  const t = w.addText("🏋️ " + d.feitos + "/" + d.alvo + " treinos na semana");
  t.font = Font.semiboldSystemFont(13);
  const s = w.addText(d.dias.map((x) => SIMB[x.st]).join(" "));
  s.font = Font.systemFont(13);
  const p = w.addText(d.peso != null ? kg(d.peso) + " kg · faltam " + kg(d.faltam) : linhaHoje(d));
  p.font = Font.systemFont(12);
  return w;
}

function wRedondo(d) {
  const w = new ListWidget();
  w.addAccessoryWidgetBackground = true;
  const st = w.addStack(); st.layoutVertically(); st.centerAlignContent();
  const a = st.addText(d.feitos + "/" + d.alvo); a.font = Font.boldSystemFont(16); a.centerAlignText();
  const b = st.addText("semana"); b.font = Font.systemFont(9); b.centerAlignText();
  return w;
}

function wLinha(d) {
  const w = new ListWidget();
  w.addText("🏋️ " + d.feitos + "/" + d.alvo + " na semana" + (d.faltam != null ? " · faltam " + kg(d.faltam) + " kg" : ""));
  return w;
}

function bolinhas(parent, d, tam) {
  const row = parent.addStack(); row.spacing = 4;
  d.dias.forEach((x) => {
    const col = row.addStack(); col.layoutVertically(); col.centerAlignContent();
    const dot = col.addStack(); dot.size = new Size(tam, tam); dot.cornerRadius = tam / 3.5;
    if (x.st === "hoje" || x.st === "futuro" || x.st === "descanso") { dot.borderColor = COR[x.st]; dot.borderWidth = 2; dot.backgroundColor = C.bg; }
    else dot.backgroundColor = COR[x.st];
    col.addSpacer(2);
    const l = col.addText(LETRA[x.i]); l.font = Font.systemFont(9); l.textColor = C.muted;
  });
}

function barra(parent, pct, largura) {
  const out = parent.addStack(); out.size = new Size(largura, 6); out.cornerRadius = 3; out.backgroundColor = C.line;
  const fill = out.addStack(); fill.size = new Size(Math.max(6, largura * pct), 6); fill.cornerRadius = 3; fill.backgroundColor = C.gold;
  out.addSpacer();
}

function cabecalho(w) {
  const h = w.addStack(); h.centerAlignContent();
  const a = h.addText("FIT"); a.font = Font.heavySystemFont(12); a.textColor = C.gold;
  const b = h.addText("TRACKER"); b.font = Font.heavySystemFont(12); b.textColor = C.blue;
}

function wPequeno(d) {
  const w = new ListWidget(); w.backgroundColor = C.bg; w.setPadding(12, 12, 12, 12);
  cabecalho(w); w.addSpacer(6);
  const n = w.addText(d.feitos + "/" + d.alvo); n.font = Font.heavySystemFont(26); n.textColor = C.fg;
  const s = w.addText("treinos na semana"); s.font = Font.systemFont(10); s.textColor = C.muted;
  w.addSpacer(6); bolinhas(w, d, 12); w.addSpacer();
  const h = w.addText(linhaHoje(d)); h.font = Font.semiboldSystemFont(11); h.textColor = d.hojeFeito ? C.good : C.fg; h.lineLimit = 1; h.minimumScaleFactor = 0.7;
  return w;
}

function wMedio(d) {
  const w = new ListWidget(); w.backgroundColor = C.bg; w.setPadding(14, 16, 14, 16);
  const top = w.addStack(); top.centerAlignContent(); cabecalho(top); top.addSpacer();
  const h = top.addText(linhaHoje(d)); h.font = Font.semiboldSystemFont(11); h.textColor = d.hojeFeito ? C.good : C.fg;
  w.addSpacer(8);
  const row = w.addStack(); row.centerAlignContent();
  const esq = row.addStack(); esq.layoutVertically();
  const n = esq.addText(d.feitos + "/" + d.alvo); n.font = Font.heavySystemFont(26); n.textColor = C.fg;
  const s = esq.addText("treinos na semana"); s.font = Font.systemFont(10); s.textColor = C.muted;
  row.addSpacer();
  const dir = row.addStack(); dir.layoutVertically();
  const p = dir.addText(d.peso != null ? kg(d.peso) + " kg" : "sem pesagem"); p.font = Font.heavySystemFont(20); p.textColor = C.fg; p.rightAlignText();
  const q = dir.addText(d.peso != null ? (d.perdido > 0 ? "−" + kg(d.perdido) + " kg · " : "") + "faltam " + kg(d.faltam) : "registre no app");
  q.font = Font.systemFont(10); q.textColor = d.perdido > 0 ? C.good : C.muted; q.rightAlignText();
  w.addSpacer(8); bolinhas(w, d, 14); w.addSpacer(8);
  barra(w, d.pct, 290);
  const m = w.addText("Meta " + kg(d.meta) + " kg · " + Math.round(d.pct * 100) + "%"); m.font = Font.systemFont(9); m.textColor = C.muted;
  return w;
}

function wErro(msg) {
  const w = new ListWidget(); w.backgroundColor = C.bg;
  const t = w.addText("FitTracker"); t.font = Font.boldSystemFont(12); t.textColor = C.gold;
  const m = w.addText(msg); m.font = Font.systemFont(11); m.textColor = C.fg;
  return w;
}

// ---------- principal ----------
async function main() {
  const fam = config.widgetFamily || "medium";
  let w;
  try {
    let c = await credenciais(false);
    if (!c) { w = wErro("Abra o Scriptable e rode o script para entrar."); }
    else {
      let at;
      try { at = await token(c); }
      catch (e) {
        if (e.login && config.runsInApp) { c = await credenciais(true); at = c ? await token(c) : null; }
        else throw e;
      }
      if (!at) w = wErro("Login cancelado.");
      else {
        const d = await carregar(at);
        w = fam === "accessoryRectangular" ? wRetangular(d) : fam === "accessoryCircular" ? wRedondo(d)
          : fam === "accessoryInline" ? wLinha(d) : fam === "small" ? wPequeno(d) : wMedio(d);
      }
    }
  } catch (e) {
    w = wErro(e.login ? "E-mail ou senha errados. Rode o script no Scriptable." : "Sem conexão. Tenta de novo já já.");
  }
  w.url = APP_URL;
  w.refreshAfterDate = new Date(Date.now() + 20 * 60 * 1000);
  if (config.runningInWidget) Script.setWidget(w);
  else await w.presentMedium();
  Script.complete();
}

await main();
