// Bibliothèque et fiches « types de chants » : extraits xeno-canto par espèce et par type.
// La clé xeno-canto reste dans ce navigateur (localStorage), jamais dans le dépôt.
const base = new URL('./', document.baseURI).href;
const U = p => new URL(p, base).href;
const LS_KEY = 'oiseaux.xcKey', LS_SEL = 'oiseaux.selection', LS_CACHE = 'oiseaux.xcCache.';

export const TYPES = [
  { id: 'chant', nom: 'Chant', xc: 'song',
    fiche: "Long, structuré, souvent mélodieux. Surtout le mâle, au printemps : il défend son territoire et attire une femelle. C'est donc aussi le principal chant de parade. Donné depuis un perchoir, très actif à l'aube." },
  { id: 'cri', nom: 'Cris', xc: 'call',
    fiche: "Courts et simples, entendus toute l'année, chez les mâles comme chez les femelles. Ils servent à garder le contact dans un couple ou un groupe, en se nourrissant ou en se déplaçant." },
  { id: 'alarme', nom: 'Alarme', xc: 'alarm call',
    fiche: "Signale un danger. Souvent sec, répété et insistant (« tic-tic », crécelle). Chez beaucoup de passereaux, un cri très aigu et fin signale un rapace en vol, un cri plus rauque un prédateur posé. Les autres espèces y réagissent aussi." },
  { id: 'vol', nom: 'En vol', xc: 'flight call',
    fiche: "Bref, émis en déplacement pour que le groupe reste uni. La nuit, en migration, beaucoup d'espèces en émettent." },
  { id: 'jeunes', nom: 'Jeunes', xc: 'begging call',
    fiche: "Cris insistants des oisillons ou des jeunes juste sortis du nid qui réclament à manger, surtout de la fin du printemps à l'été." },
  { id: 'tambour', nom: 'Tambourinage', xc: 'drumming', pics: true,
    fiche: "Ce n'est pas une voix : le pic frappe un bois sonore avec son bec. Cela remplace le chant pour marquer le territoire. Le rythme et la durée aident à reconnaître l'espèce." },
  { id: 'aube', nom: "Chant de l'aube", xc: 'dawn song',
    fiche: "Version du chant donnée au lever du jour, souvent plus soutenue et plus rapide." },
  { id: 'babil', nom: 'Babil', xc: 'subsong',
    fiche: "Chant faible et décousu : souvent des jeunes qui s'exercent, ou des adultes hors de la saison de chant." },
];

/* ---------------- stockage ---------------- */
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* quota */ } },
};
export const getKey = () => ls.get(LS_KEY, '');
export const setKey = k => ls.set(LS_KEY, (k || '').trim());
export const getSelection = () => ls.get(LS_SEL, {});
function toggleSel(rec) { const s = getSelection(); if (s[rec.id]) delete s[rec.id]; else s[rec.id] = rec; ls.set(LS_SEL, s); return !!s[rec.id]; }

let especes = null, projet = null, catalogNames = null;
async function data() {
  if (!especes) especes = await fetch(U('data/especes.json')).then(r => r.json());
  if (!projet) projet = await fetch(U('data/selection.json')).then(r => r.ok ? r.json() : []).catch(() => []);
  return { especes, projet };
}

/* ---------------- xeno-canto ---------------- */
const https = u => (u && u.startsWith('//') ? 'https:' + u : u);
function slim(r) {
  return { id: r.id, sp: (r.gen + ' ' + r.sp).trim(), en: r.en, type: r.type, q: r.q, len: r.length, rec: r.rec, cnt: r.cnt,
    date: r.date, lic: https(r.lic), file: https(r.file), sono: https(r.sono && (r.sono.med || r.sono.small)), url: https(r.url), also: (r.also || []).filter(Boolean) };
}
const typeList = r => String(r.type || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
export const xcSearchUrl = (sp, t) => 'https://xeno-canto.org/explore?query=' + encodeURIComponent(`sp:"${sp}" type:"${t}"`);

export async function searchXC(sp, xcType) {
  const key = getKey();
  if (!key) throw Object.assign(new Error('Pas de clé xeno-canto'), { code: 'nokey' });
  const q = `sp:"${sp}" type:"${xcType}" area:europe`;
  const ck = LS_CACHE + q, hit = ls.get(ck, null);
  if (hit && Date.now() - hit.t < 30 * 864e5) return hit.recs;
  let res;
  try { res = await fetch('https://xeno-canto.org/api/3/recordings?query=' + encodeURIComponent(q) + '&per_page=100&key=' + encodeURIComponent(key)); }
  catch (e) { throw Object.assign(new Error('xeno-canto injoignable depuis ce navigateur'), { code: 'net' }); }
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error('Clé refusée par xeno-canto'), { code: 'key' });
  if (!res.ok) throw Object.assign(new Error('Erreur xeno-canto ' + res.status), { code: 'http' });
  const j = await res.json();
  // Le filtre « type » de xeno-canto est large (« call » ramène aussi « alarm call ») :
  // on garde les sons qui portent exactement ce type, les plus « purs » et les meilleurs d'abord.
  const qs = { A: 0, B: 1, C: 2, D: 3, E: 4 };
  const recs = (j.recordings || []).filter(r => typeList(r).includes(xcType))
    .sort((a, b) => (typeList(a).length - typeList(b).length) || ((qs[a.q] ?? 5) - (qs[b.q] ?? 5)) || (parseLen(a.length) - parseLen(b.length)))
    .slice(0, 8).map(slim);
  ls.set(ck, { t: Date.now(), recs });
  return recs;
}
const parseLen = s => { const p = String(s || '0').split(':').map(Number); return p.length === 2 ? p[0] * 60 + p[1] : p[0] || 0; };

/* ---------------- interface ---------------- */
const css = `
#sheet{position:fixed;inset:0;z-index:20;background:#070a11;display:none;flex-direction:column;color:#d6dde8}
#sheet header{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid #222b3b}
#sheet header h2{flex:1;margin:0;font-size:17px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#sheet header button{width:auto;padding:8px 12px}
#sheet .body{overflow:auto;padding:12px 14px 40px;-webkit-overflow-scrolling:touch}
#sheet .sci{font-style:italic;color:#7d8aa0;font-size:13px}
#sheet .hero{display:flex;gap:12px;align-items:center;margin-bottom:10px}
#sheet .hero img{width:96px;height:96px;object-fit:cover;border-radius:10px;background:#121a29;flex:0 0 auto}
#sheet .credit{font-size:10px;color:#5d687c}
#sheet .chips{display:flex;gap:6px;overflow-x:auto;padding:6px 0 10px}
#sheet .chips button{width:auto;flex:0 0 auto;padding:7px 11px;font-size:13px;border-radius:999px}
#sheet .chips button.on{background:#16301a;border-color:#2f6a37;color:#d9f5cf}
#sheet .fiche{background:#0d1320;border:1px solid #1c2638;border-radius:10px;padding:10px 12px;font-size:14px;margin-bottom:10px}
#sheet .rec{border:1px solid #1c2638;border-radius:10px;padding:8px;margin:8px 0;background:#0a0f19}
#sheet .rec img{display:block;width:100%;height:auto;border-radius:6px;background:#fff}
#sheet .rec .row1{display:flex;gap:8px;align-items:center;margin-top:6px}
#sheet .rec .row1 button{width:auto;padding:8px 12px}
#sheet .rec .meta{font-size:11px;color:#7d8aa0;flex:1;min-width:0}
#sheet .rec .meta a{color:#9bc3ff}
#sheet .tag{display:inline-block;font-size:10px;padding:1px 6px;border-radius:6px;background:#1a2538;color:#aab6c8;margin-right:4px}
#sheet .note{font-size:12px;color:#7d8aa0;margin:8px 0}
#sheet .keybox{border:1px dashed #2f6a37;border-radius:10px;padding:10px 12px;margin:10px 0;font-size:13px}
#sheet .keybox ol{margin:6px 0 8px 18px;padding:0}
#sheet .keybox input{width:100%;font:inherit;padding:9px;border-radius:8px;border:1px solid #2a3750;background:#121a29;color:#d6dde8;margin:6px 0}
#sheet .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
#sheet .sp{display:flex;gap:8px;align-items:center;text-align:left;padding:8px}
#sheet .sp img{width:42px;height:42px;border-radius:8px;object-fit:cover;flex:0 0 auto;background:#121a29}
#sheet .sp span{font-size:13px;line-height:1.2}
#sheet h3{font-size:13px;color:#7d8aa0;font-weight:600;letter-spacing:.08em;text-transform:uppercase;margin:16px 0 6px}
#sheet .search{width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid #2a3750;background:#121a29;color:#d6dde8}
`;
let root, body, title, audio, playingBtn = null;
function el(t, c, h) { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function ensureUI() {
  if (root) return;
  const st = el('style'); st.textContent = css; document.head.append(st);
  root = el('div'); root.id = 'sheet';
  root.innerHTML = '<header><button id="shBack">‹ Retour</button><h2 id="shTitle"></h2><button id="shClose">Fermer</button></header><div class="body" id="shBody"></div>';
  document.body.append(root);
  body = root.querySelector('#shBody'); title = root.querySelector('#shTitle');
  audio = new Audio(); audio.preload = 'none';
  audio.addEventListener('ended', () => setPlaying(null));
  root.querySelector('#shClose').onclick = close;
  root.querySelector('#shBack').onclick = () => { history_.pop(); const prev = history_[history_.length - 1]; if (prev) { audio.pause(); setPlaying(null); prev(); } else close(); };
}
const history_ = [];
function setPlaying(btn) { if (playingBtn) playingBtn.textContent = '▶ Écouter'; playingBtn = btn; if (btn) btn.textContent = '■ Stop'; }
function play(btn, url) {
  if (playingBtn === btn) { audio.pause(); setPlaying(null); return; }
  audio.src = url; audio.play().then(() => setPlaying(btn)).catch(() => { btn.textContent = 'Lecture impossible'; });
}
export function close() { if (!root) return; audio.pause(); setPlaying(null); root.style.display = 'none'; history_.length = 0; }
function frame(t) { ensureUI(); root.style.display = 'flex'; title.textContent = t; body.innerHTML = ''; body.scrollTop = 0; }
function go(render) { history_.push(render); render(); }

function keyBox(onSaved) {
  const b = el('div', 'keybox');
  b.innerHTML = `<b>Activer les extraits xeno-canto</b>
  <ol><li>Crée un compte gratuit sur <a href="https://xeno-canto.org" target="_blank" rel="noopener">xeno-canto.org</a> et valide ton e-mail.</li>
  <li>Ouvre ta page <a href="https://xeno-canto.org/account" target="_blank" rel="noopener">Account</a> et copie ta clé API.</li>
  <li>Colle-la ici : elle reste dans ce navigateur, elle n'est jamais publiée.</li></ol>
  <input type="password" placeholder="Clé xeno-canto" autocomplete="off"><button class="primary">Enregistrer la clé</button>`;
  const inp = b.querySelector('input'); inp.value = getKey();
  b.querySelector('button').onclick = () => { setKey(inp.value); onSaved && onSaved(); };
  return b;
}

function recCard(r, meta) {
  const c = el('div', 'rec');
  const types = typeList(r).map(t => `<span class="tag">${esc(t)}</span>`).join('');
  c.innerHTML = `${r.sono ? `<img loading="lazy" alt="Sonagramme XC${esc(r.id)}" src="${esc(r.sono)}">` : ''}
   <div class="row1"><button class="pl">▶ Écouter</button><button class="st"></button>
   <div class="meta">${types}<br>XC${esc(r.id)} · ${esc(r.len)} · qualité ${esc(r.q)} · ${esc(r.cnt)}<br>
   © ${esc(r.rec)} · <a href="${esc(r.lic)}" target="_blank" rel="noopener">licence</a> · <a href="${esc(r.url)}" target="_blank" rel="noopener">xeno-canto</a>
   ${r.also && r.also.length ? `<br>Aussi audible : ${esc(r.also.slice(0, 4).join(', '))}` : ''}</div></div>`;
  c.querySelector('.pl').onclick = e => play(e.target, r.file);
  const st = c.querySelector('.st'), on = () => !!getSelection()[r.id];
  const lab = () => { st.textContent = on() ? '★' : '☆'; st.title = on() ? 'Retirer de ma sélection' : 'Ajouter à ma sélection'; };
  lab(); st.onclick = () => { toggleSel({ ...r, ...meta }); lab(); };
  return c;
}

/** Fiche d'une espèce. sp = { sci, name, i? } */
export async function open(sp, typeId) {
  const { especes, projet } = await data();
  const info = especes.find(e => e.sci === sp.sci || e.i === sp.i) || {};
  const name = sp.name || info.fr || sp.sci, xcName = info.xc || sp.sci;
  const isPic = /^(Dendrocopos|Picus|Dryocopus|Dendrocoptes|Dryobates|Picoides|Jynx)\b/.test(sp.sci);
  const types = TYPES.filter(t => !t.pics || isPic);
  let cur = types.find(t => t.id === typeId) || types[0];
  const render = () => {
    frame(name);
    const hero = el('div', 'hero');
    hero.innerHTML = `${info.img ? `<img alt="" src="${esc(info.img)}">` : ''}<div><div style="font-size:18px;font-weight:600">${esc(name)}</div>
      <div class="sci">${esc(sp.sci)}</div>${info.img ? `<div class="credit">Photo : ${esc(info.imgAuteur)} · ${esc(info.imgLicence)} · ${esc(info.imgSource)}</div>` : ''}
      ${info.wiki ? `<div style="font-size:12px;margin-top:4px"><a style="color:#9bc3ff" href="${esc(info.wiki)}" target="_blank" rel="noopener">Wikipédia</a></div>` : ''}</div>`;
    body.append(hero);
    const chips = el('div', 'chips');
    types.forEach(t => { const b = el('button', t === cur ? 'on' : '', esc(t.nom)); b.onclick = () => { cur = t; audio.pause(); setPlaying(null); render(); }; chips.append(b); });
    body.append(chips);
    body.append(el('div', 'fiche', `<b>${esc(cur.nom)}.</b> ${esc(cur.fiche)}`));
    const list = el('div'); body.append(list);
    const meta = { cat: cur.id, sciApp: sp.sci, fr: name };
    const fixed = projet.filter(r => (r.sciApp === sp.sci || r.sp === xcName) && r.cat === cur.id);
    if (fixed.length) { list.append(el('h3', '', 'Sélection du projet')); fixed.forEach(r => list.append(recCard(r, meta))); }
    const xcLink = `<a style="color:#9bc3ff" target="_blank" rel="noopener" href="${esc(xcSearchUrl(xcName, cur.xc))}">Voir tous les sons « ${esc(cur.xc)} » sur xeno-canto</a>`;
    if (!getKey()) { list.append(keyBox(render)); list.append(el('div', 'note', xcLink)); return; }
    const wait = el('div', 'note', 'Recherche sur xeno-canto…'); list.append(wait);
    searchXC(xcName, cur.xc).then(recs => {
      wait.remove();
      list.append(el('h3', '', 'Extraits xeno-canto (Europe)'));
      if (!recs.length) list.append(el('div', 'note', 'Aucun son étiqueté exactement « ' + esc(cur.xc) + ' » pour cette espèce en Europe.'));
      recs.forEach(r => list.append(recCard(r, meta)));
      list.append(el('div', 'note', 'Les types sont déclarés par les auteurs des enregistrements : un même son peut en porter plusieurs. Les sons les plus « purs » sont en premier. ' + xcLink));
    }).catch(e => {
      wait.innerHTML = esc(e.message) + '. ' + xcLink;
      if (e.code === 'key') list.append(keyBox(render));
    });
  };
  go(render);
}

/** Bibliothèque : 38 espèces de France + recherche dans tout le catalogue. */
export async function library() {
  const { especes } = await data();
  const render = () => {
    frame('Bibliothèque des chants');
    const s = el('input', 'search'); s.placeholder = 'Chercher une espèce (nom français ou scientifique)'; body.append(s);
    const res = el('div'); body.append(res);
    const groups = { jardin: 'Jardins', ville: 'Villes', forêt: 'Forêts', campagne: 'Campagne' };
    const all = el('div');
    for (const g in groups) {
      all.append(el('h3', '', groups[g]));
      const grid = el('div', 'grid');
      especes.filter(e => e.milieu === g).forEach(e => {
        const b = el('button', 'sp', `${e.img ? `<img alt="" loading="lazy" src="${esc(e.img)}">` : ''}<span>${esc(e.fr)}<br><i style="color:#7d8aa0;font-size:11px">${esc(e.sci)}</i></span>`);
        b.onclick = () => open({ sci: e.sci, name: e.fr, i: e.i }); grid.append(b);
      });
      all.append(grid);
    }
    body.append(all);
    const sel = Object.values(getSelection());
    const tools = el('div');
    tools.append(el('h3', '', 'Ma sélection (' + sel.length + ' sons)'));
    const kb = el('button', '', getKey() ? 'Changer la clé xeno-canto' : 'Ajouter ma clé xeno-canto'); kb.onclick = () => { tools.append(keyBox(render)); kb.remove(); };
    const ex = el('button', '', 'Exporter ma sélection (fichier JSON)'); ex.style.marginTop = '8px';
    ex.onclick = () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(sel, null, 1)], { type: 'application/json' })); a.download = 'selection.json'; a.click(); };
    tools.append(kb, ex, el('div', 'note', 'La sélection exportée peut être ajoutée au dépôt (data/selection.json) : elle sera alors jouable par tout le monde, sans clé.'));
    body.append(tools);
    s.oninput = async () => {
      const q = s.value.trim().toLowerCase(); res.innerHTML = ''; all.style.display = q ? 'none' : '';
      if (q.length < 2) return;
      if (!catalogNames) { const lab = await fetch(U('models/v3/labels.json')).then(r => r.json()); catalogNames = lab.species.filter(x => x[3] === 0).map(x => ({ sci: x[0], name: x[2] || x[1], en: x[1] })); }
      const fr = new Set(especes.map(e => e.sci)), sc = x => (fr.has(x.sci) ? 0 : 4) + (x.name.toLowerCase().startsWith(q) ? 0 : 2) + (x.name.toLowerCase().includes(q) ? 0 : 1);
      const hits = catalogNames.filter(x => x.name.toLowerCase().includes(q) || x.sci.toLowerCase().includes(q) || x.en.toLowerCase().includes(q))
        .sort((x, y) => sc(x) - sc(y) || x.name.length - y.name.length).slice(0, 30);
      const grid = el('div', 'grid');
      hits.forEach(h => { const b = el('button', 'sp', `<span>${esc(h.name)}<br><i style="color:#7d8aa0;font-size:11px">${esc(h.sci)}</i></span>`); b.onclick = () => open({ sci: h.sci, name: h.name }); grid.append(b); });
      res.append(grid);
    };
  };
  go(render);
}

window.Chants = { open, library, close, getKey, setKey, TYPES };
