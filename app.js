// JagaCuan: tampilan dan alur. Mesin hitung ada di engine.js.
const CONFIG = {
  LYNK_URL: 'https://lynk.id/jadipinteronline/vr3mvq4n03gz', // isi dengan link Lynk buku, misalnya https://lynk.id/username/laris-tanpa-boncos
  TARIF_LABEL: 'Tarif per 1 Des 2026'
};

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const rp = KE.rp, pct = KE.fmtPct;
const PF_NAME = { shopee: 'Shopee', tiktok: 'TikTok Shop' };
const ROUTE_DEFAULT = 'Java → Java (Non-Jakarta)';
const ROUTE_ID = s => s.replace('Java', 'Jawa').replace('Java', 'Jawa').replace('Sumatra', 'Sumatera').replace('Non-Jakarta', 'luar Jakarta');

let T = null, IDX = {};
const S = {
  plat: 'shopee', mode: 'satu', step: 500, tType: 'rp',
  sh: { status: 'nonstar', ongkir: true, ukuran: 'biasa', promo: 'none', live: false, preorder: false, umk: false },
  tt: { status: 'nonmall', program: 0, logOn: true, route: ROUTE_DEFAULT, berat: 0 },
  cat: { shopee: null, tiktok: null }, picked: { shopee: false, tiktok: false },
  rows: [], results: null, filter: 'all', showAll: false, fileName: ''
};

// ---------- angka ----------
function toNum(v) {
  if (v == null) return NaN;
  if (typeof v === 'number') return v;
  const s = String(v).trim().replace(/rp/i, '').replace(/\s/g, '');
  if (!s) return NaN;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.'));
  if (/^\d+,\d+$/.test(s)) return parseFloat(s.replace(',', '.'));
  return parseFloat(s.replace(/,/g, ''));
}
function fmtInput(el) {
  const digits = el.value.replace(/\D/g, '');
  el.value = digits ? Number(digits).toLocaleString('id-ID') : '';
}
const val = id => { const n = toNum($('#' + id).value); return isNaN(n) ? 0 : n; };

// ---------- opsi per platform ----------
function optsFor(pf) {
  if (pf === 'shopee') return S.sh;
  const lg = S.tt.logOn && T.logistik.STANDARD[S.tt.route] ? T.logistik.STANDARD[S.tt.route][S.tt.berat] : 0;
  return { status: S.tt.status, program: Number(S.tt.program), logistik: lg };
}
const platforms = () => S.plat === 'both' ? ['shopee', 'tiktok'] : [S.plat];
const catRow = (pf, i) => (pf === 'shopee' ? T.shopee : T.tiktok)[i];

// ---------- pilih kategori ----------
const TREE = {}, BROWSE = { shopee: null, tiktok: null }, SUGG = { shopee: [], tiktok: [] };
function buildTree(pf) {
  const root = { kids: new Map() };
  (pf === 'shopee' ? T.shopee : T.tiktok).forEach((r, i) => {
    let n = root;
    const parts = [r[0], r[1], r[2]].filter(Boolean);
    parts.forEach((p, k) => {
      if (!n.kids.has(p)) n.kids.set(p, { kids: new Map() });
      n = n.kids.get(p);
      if (k === parts.length - 1) n.idx = i;
    });
  });
  TREE[pf] = root;
}
function rateText(pf, i) {
  const r = catRow(pf, i);
  if (pf === 'shopee') {
    const adm = S.sh.status === 'mall' ? r[4] : r[3];
    return 'admin ' + pct(S.sh.umk ? adm / 2 : adm) + (S.sh.ongkir && r[5] ? ' + ongkir ' + pct(S.sh.ukuran === 'khusus' ? r[7] : r[5]) : '');
  }
  const p = (S.tt.status === 'mall' ? r[5] : r[4])[S.tt.program];
  return 'komisi ' + pct(p + r[3]);
}
function setupPickers() {
  $$('.pick').forEach(box => {
    const pf = box.dataset.pf, inp = box.querySelector('input'), drop = box.querySelector('.drop');
    let hl = -1, list = [];
    const showSearch = () => {
      BROWSE[pf] = null;
      list = KE.search(IDX[pf], inp.value, 8); hl = -1;
      drop.innerHTML = list.length
        ? list.map((e, k) => `<button type="button" data-k="${k}"><b>${esc(e.leaf)}</b><small>${esc(e.path)} · ${rateText(pf, e.i)}</small></button>`).join('')
        : `<div class="none">Tidak ketemu. Coba kata lain, atau ketuk Telusuri untuk memilih dari daftar.</div>`;
      drop.classList.toggle('open', inp.value.trim().length > 0);
    };
    const showBrowse = () => {
      let node = TREE[pf];
      for (const p of BROWSE[pf]) node = node.kids.get(p);
      const kids = [...node.kids.entries()];
      drop.innerHTML = `<div class="bhead">${BROWSE[pf].length ? '<button type="button" class="back">‹ Kembali</button>' : ''}<span>${BROWSE[pf].length ? esc(BROWSE[pf].join(' › ')) : 'Pilih kategori utama'}</span></div>`
        + kids.map(([name, n], k) => `<button type="button" data-b="${k}" class="${n.kids.size ? 'has' : ''}"><b>${esc(name)}</b>${n.kids.size ? '' : `<small>${rateText(pf, n.idx)}</small>`}</button>`).join('');
      drop.classList.add('open');
      drop._kids = kids;
    };
    const choose = i => {
      S.cat[pf] = i; S.picked[pf] = true; inp.value = ''; BROWSE[pf] = null; drop.classList.remove('open');
      if (S.plat === 'both') autoOther(pf);
      renderChosen(); renderSatu();
    };
    inp.addEventListener('input', showSearch);
    inp.addEventListener('focus', () => inp.value && showSearch());
    inp.addEventListener('keydown', ev => {
      const btns = drop.querySelectorAll('button[data-k]');
      if (ev.key === 'ArrowDown') { hl = Math.min(hl + 1, btns.length - 1); ev.preventDefault(); }
      else if (ev.key === 'ArrowUp') { hl = Math.max(hl - 1, 0); ev.preventDefault(); }
      else if (ev.key === 'Enter' && list.length) { choose(list[Math.max(hl, 0)].i); ev.preventDefault(); return; }
      else if (ev.key === 'Escape') { drop.classList.remove('open'); return; }
      btns.forEach((b, k) => b.classList.toggle('hl', k === hl));
    });
    box.querySelector('.browse').addEventListener('click', () => {
      if (drop.classList.contains('open') && BROWSE[pf]) { drop.classList.remove('open'); BROWSE[pf] = null; return; }
      BROWSE[pf] = []; inp.value = ''; showBrowse();
    });
    drop.addEventListener('mousedown', ev => ev.preventDefault());
    drop.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.classList.contains('back')) { BROWSE[pf].pop(); showBrowse(); return; }
      if (b.dataset.k != null) { choose(list[Number(b.dataset.k)].i); return; }
      const [name, n] = drop._kids[Number(b.dataset.b)];
      if (n.kids.size) { BROWSE[pf].push(name); showBrowse(); } else choose(n.idx);
    });
    box.querySelector('.sugg').addEventListener('click', ev => {
      const b = ev.target.closest('button[data-i]'); if (b) choose(Number(b.dataset.i));
    });
    box.querySelector('.chosen').addEventListener('click', ev => {
      if (ev.target.closest('.ganti')) { S.picked[pf] = false; renderSatu(); inp.focus(); }
    });
    document.addEventListener('pointerdown', ev => { if (!ev.composedPath().includes(box)) { drop.classList.remove('open'); BROWSE[pf] = null; } });
  });
}
// Saat bandingkan: tebak kategori platform lain dari kategori yang dipilih
function autoOther(pf) {
  const other = pf === 'shopee' ? 'tiktok' : 'shopee';
  if (S.picked[other]) return;
  const r = catRow(pf, S.cat[pf]);
  const g = KE.guess(IDX[other], [r[2], r[1]].filter(Boolean).join(' '));
  if (g) S.cat[other] = g.e.i;
}
function renderChosen() {
  $$('.pick').forEach(box => {
    const pf = box.dataset.pf, i = S.cat[pf], el = box.querySelector('.chosen'), sg = box.querySelector('.sugg');
    const showSugg = !S.picked[pf] && SUGG[pf].length > 1;
    sg.innerHTML = showSugg ? `<div class="sl">Pilih yang paling mirip dengan produkmu:</div>` + SUGG[pf].map(e =>
      `<button type="button" data-i="${e.i}" class="${e.i === i ? 'on' : ''}"><span class="rd"></span><span class="tx"><b>${esc(e.leaf)}</b><small>${esc(e.path)}</small></span><span class="rt">${rateText(pf, e.i)}</span></button>`).join('') : '';
    if (i == null || showSugg) { el.innerHTML = ''; return; }
    const e = IDX[pf][i];
    el.innerHTML = `<div class="cc ${S.picked[pf] ? '' : 'guess'}"><span class="tx">${S.picked[pf] ? '' : '<span class="g">Tebakan dari nama produk</span>'}<b>${esc(e.leaf)}</b><small>${esc(e.path)}</small></span><span class="rt">${rateText(pf, i)}</span><button type="button" class="ganti">Ganti</button></div>`;
  });
  const i = S.cat.shopee;
  $('#ongkirInfo').textContent = i == null ? 'Persen sesuai kategori' : (() => {
    const r = T.shopee[i];
    return `Kategori ini: ${pct(r[5])} (maks. ${rp(r[6])}), ukuran besar ${pct(r[7])} (maks. ${rp(r[8])})`;
  })();
}

// ---------- hitung 1 produk ----------
function inputs() {
  const target = S.tType === 'pct' ? { type: 'pct', value: val('target') } : { type: 'rp', value: val('target') };
  return { cost: val('modal') + val('kemasan'), modal: val('modal'), target, now: val('now'), nama: $('#nama').value };
}
let lastNama = null;
function ensureCats(nama) {
  const changed = nama !== lastNama; lastNama = nama;
  for (const pf of platforms()) {
    if (S.picked[pf]) continue;
    if (changed || !SUGG[pf].length) SUGG[pf] = nama.trim() ? KE.guessTop(IDX[pf], nama, 3) : [];
    if (changed || S.cat[pf] == null) S.cat[pf] = SUGG[pf].length ? SUGG[pf][0].i : null;
  }
  renderChosen();
}
function compute(pf, inp) {
  const c = catRow(pf, S.cat[pf]);
  return KE.solvePrice(pf, c, optsFor(pf), inp.cost, inp.target, S.step);
}
const targetRp = (inp, price) => inp.target.type === 'pct' ? price * inp.target.value / 100 : inp.target.value;

function renderSatu() {
  if (!T) return;
  const inp = inputs();
  ensureCats(inp.nama);
  const pfs = platforms();
  const missing = pfs.filter(pf => S.cat[pf] == null);
  const hero = $('#heroOut'), det = $('#detail');
  if (!inp.modal || missing.length) {
    const need = [];
    if (missing.length) need.push('kategori ' + missing.map(p => PF_NAME[p]).join(' dan '));
    if (!inp.modal) need.push('modal');
    const done = { nama: !!inp.nama.trim() || !missing.length, kat: !missing.length, modal: !!inp.modal };
    hero.innerHTML = `<div class="lbl">Harga jual aman${pfs.length === 1 ? ' di ' + PF_NAME[pfs[0]] : ''}</div>
      <div class="big ghost">Rp<span>···</span></div>
      <ol class="todo">
        <li class="${done.nama ? 'ok' : ''}"><i>1</i>Ketik nama produk</li>
        <li class="${done.kat ? 'ok' : ''}"><i>2</i>Pilih kategori</li>
        <li class="${done.modal ? 'ok' : ''}"><i>3</i>Isi modal</li>
      </ol>`;
    det.innerHTML = ''; renderSticky(null); return;
  }
  const R = {};
  for (const pf of pfs) R[pf] = compute(pf, inp);
  if (pfs.some(pf => !R[pf])) {
    hero.innerHTML = `<div class="empty">Target untung terlalu besar. Persen untung ditambah persen potongan tidak boleh mencapai 100%.</div>`;
    det.innerHTML = ''; renderSticky(null); return;
  }
  if (pfs.length === 1) {
    const r = R[pfs[0]];
    hero.innerHTML = `<div class="lbl">Harga jual aman di ${PF_NAME[pfs[0]]}</div>
      <div class="big">${rp(r.price)}</div>
      <div class="meta"><span>Untung bersih ${rp(r.profit)}</span><span>Margin ${pct(r.margin)}</span><span>Potongan ${pct(r.potongan / r.price * 100)}</span></div>`;
  } else {
    const a = R.shopee, b = R.tiktok, win = a.price === b.price ? null : (a.price < b.price ? 'shopee' : 'tiktok');
    hero.innerHTML = `<div class="duo">
      ${pfs.map(pf => `<div><div class="p">${PF_NAME[pf]}${win === pf ? '<span class="win">LEBIH MURAH</span>' : ''}</div>
        <div class="big">${rp(R[pf].price)}</div><div class="m">Untung ${rp(R[pf].profit)} · potongan ${pct(R[pf].potongan / R[pf].price * 100)}</div></div>`).join('')}
      </div>`;
  }
  let html = '';
  if (pfs.length === 2) html += compareTable(R);
  for (const pf of pfs) html += breakdown(pf, R[pf], inp);
  det.innerHTML = html;
  renderSticky(R, inp);
}

const COLORS = { admin: '#F7A08A', ongkir: '#EE4D2D', promo: '#C2410C', live: '#FB923C', po: '#FDBA74', proses: '#A8300F',
  platform: '#FE2C55', dcf: '#25C8C3', gxp: '#7C3AED', mall: '#64748B', log: '#3A3A3C' };

function breakdown(pf, r, inp) {
  const P = r.price;
  const bars = r.fees.map(f => `<i style="width:${(f.amt / P * 100).toFixed(2)}%;background:${COLORS[f.key]}"></i>`).join('')
    + `<i style="width:${Math.max(0, r.profit / P * 100).toFixed(2)}%;background:#18A058"></i>`;
  const lines = r.fees.map(f => `<div class="ln"><span class="sw" style="background:${COLORS[f.key]}"></span><span class="t">${f.label}${f.cap && f.amt >= f.cap ? ' (kena batas maks.)' : ''}</span><span class="v">${rp(f.amt)}</span></div>`).join('');
  let h = `<div class="res"><div class="rh"><b>Ke mana uangnya pergi</b><span>${PF_NAME[pf]} · harga ${rp(P)} · potongan ${rp(r.potongan)}</span></div>
    <div class="bar">${bars}</div>${lines}
    <div class="ln"><span class="sw" style="background:#9CA3AF"></span><span class="t">Modal + kemasan</span><span class="v">${rp(inp.cost)}</span></div>
    <div class="ln tot"><span class="sw" style="background:#18A058"></span><span class="t">Masuk kantong (untung bersih)</span><span class="v" style="color:var(--ok)">${rp(r.profit)}</span></div></div>`;
  if (inp.now > 0) {
    const c = catRow(pf, S.cat[pf]);
    const n = KE.profitAt(pf, inp.now, c, optsFor(pf), inp.cost);
    const st = KE.status(n.profit, targetRp(inp, inp.now));
    const msg = st === 'rugi' ? `Kamu rugi ${rp(-n.profit)} setiap barang laku. Naikkan ke ${rp(P)}.`
      : st === 'tipis' ? `Masih untung ${rp(n.profit)}, tapi di bawah target. Harga aman ${rp(P)}.`
      : `Untung ${rp(n.profit)} per barang. Harga sekarang sudah aman.`;
    h += `<div class="chk ${st}"><b>Harga sekarang ${rp(inp.now)}: ${st === 'rugi' ? 'RUGI' : st === 'tipis' ? 'TIPIS' : 'AMAN'}</b><span>${msg} Potongan di harga ini ${rp(n.potongan)}.</span></div>`;
  }
  const tip = tipFor(pf, r, inp);
  if (tip) h += `<div class="tip">💡 ${tip}</div>`;
  return h;
}
function tipFor(pf, r, inp) {
  const c = catRow(pf, S.cat[pf]);
  if (pf === 'shopee' && !S.sh.umk) {
    const alt = KE.solvePrice('shopee', c, Object.assign({}, S.sh, { umk: true }), inp.cost, inp.target, S.step);
    if (alt && alt.price < r.price) return `Punya status UMK terverifikasi? Dengan insentif biaya admin 50%, harga cukup ${rp(alt.price)} untuk untung yang sama. Insentif tidak berlaku untuk pangan olahan siap saji dan elektronik.`;
  }
  if (pf === 'tiktok' && Number(S.tt.program) === 0) {
    const o = optsFor('tiktok');
    const alt = KE.solvePrice('tiktok', c, Object.assign({}, o, { program: 1 }), inp.cost, inp.target, S.step);
    if (alt && alt.price < r.price) return `Ikut Growth Xtra? Komisi platform turun, harga cukup ${rp(alt.price)} untuk untung yang sama (sudah termasuk biaya programnya).`;
  }
  if (inp.cost < 25000) return `Biaya ${rp(KE.PROSES)} dihitung per pesanan. Untuk produk murah, buat paket bundling atau voucher minimal belanja supaya biaya ini terbagi ke beberapa barang.`;
  return '';
}
function compareTable(R) {
  const a = R.shopee, b = R.tiktok;
  const row = (label, x, y, lowGood, f) => {
    const lx = lowGood ? x < y : x > y, ly = lowGood ? y < x : y > x;
    return `<tr><td>${label}</td><td class="${x !== y && lx ? 'lo' : ''}">${f(x)}</td><td class="${x !== y && ly ? 'lo' : ''}">${f(y)}</td></tr>`;
  };
  return `<table class="cmp"><thead><tr><th>Per barang</th><th class="s">Shopee</th><th class="t">TikTok</th></tr></thead><tbody>
    ${row('Harga jual aman', a.price, b.price, true, rp)}
    ${row('Total potongan', a.potongan, b.potongan, true, rp)}
    ${row('Potongan (% harga)', a.potongan / a.price * 100, b.potongan / b.price * 100, true, pct)}
    <tr class="tot">${'<td>Untung bersih</td>'}<td>${rp(a.profit)}</td><td>${rp(b.profit)}</td></tr>
    </tbody></table><p class="fine">Hijau = lebih menguntungkan. Untung hampir sama karena harga dihitung mundur dari target untungmu.</p>`;
}

// ---------- kontrol umum ----------
function bindControls() {
  $$('#platSeg button').forEach(b => b.addEventListener('click', () => {
    S.plat = b.dataset.plat; document.body.dataset.plat = S.plat;
    $$('#platSeg button').forEach(x => x.setAttribute('aria-selected', x === b));
    if (S.plat === 'both') { if (S.cat.shopee != null && S.picked.shopee) autoOther('shopee'); else if (S.cat.tiktok != null && S.picked.tiktok) autoOther('tiktok'); }
    renderAll();
  }));
  $$('.mode').forEach(b => b.addEventListener('click', () => {
    S.mode = b.dataset.mode;
    $$('.mode').forEach(x => x.classList.toggle('on', x === b));
    $('#satu').hidden = S.mode !== 'satu'; $('#batch').hidden = S.mode !== 'batch';
    $('#heroOut').hidden = S.mode !== 'satu';
    renderAll();
  }));
  $$('.pills').forEach(p => p.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    p.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    setK(p.dataset.k, b.dataset.v);
  }));
  $$('input[type=checkbox][data-k]').forEach(c => c.addEventListener('change', () => setK(c.dataset.k, c.checked)));
  $$('select[data-k]').forEach(s => s.addEventListener('change', () => setK(s.dataset.k, s.value)));
  $$('#tType button').forEach(b => b.addEventListener('click', () => {
    S.tType = b.dataset.v; $$('#tType button').forEach(x => x.classList.toggle('on', x === b));
    $('#tUnit').textContent = S.tType === 'pct' ? '%' : 'Rp'; $('#target').value = ''; renderSatu();
  }));
  ['modal', 'kemasan', 'now'].forEach(id => $('#' + id).addEventListener('input', e => { fmtInput(e.target); renderSatu(); }));
  $('#target').addEventListener('input', e => { if (S.tType === 'rp') fmtInput(e.target); else e.target.value = e.target.value.replace(/[^\d,.]/g, ''); renderSatu(); });
  $('#nama').addEventListener('input', renderSatu);
}
function setK(k, v) {
  const [a, b] = k.split('.');
  if (b) S[a][b] = (v === 'true' || v === 'false') ? v === 'true' : v; else S[a] = isNaN(Number(v)) ? v : Number(v);
  if (k === 'tt.berat' || k === 'tt.program') S.tt[b] = Number(v);
  $('#ukuranRow').style.display = S.sh.ongkir ? '' : 'none';
  $('#logRow').style.display = S.tt.logOn ? '' : 'none';
  renderAll();
}
function renderAll() { renderSums(); if (S.mode === 'satu') renderSatu(); else renderBatchSettings(); }
function renderSums() {
  const s = S.sh, t = S.tt;
  const sh = [s.status === 'mall' ? 'Mall' : 'Non-Star/Star', s.ongkir ? 'Gratis Ongkir XTRA' + (s.ukuran === 'khusus' ? ' (besar)' : '') : 'tanpa Ongkir XTRA',
    s.promo === 'none' ? 'tanpa Promo XTRA' : s.promo === 'xtra' ? 'Promo XTRA' : 'Promo XTRA+'];
  if (s.live) sh.push('Live XTRA'); if (s.preorder) sh.push('pre-order'); if (s.umk) sh.push('insentif UMK');
  $('#sumSh').textContent = sh.join(' · ');
  const tt = [t.status === 'mall' ? 'Mall' : 'Non-Mall', ['tanpa program', 'Growth Xtra', 'GMV Max ≥ 3%', 'Growth Xtra + GMV Max'][t.program], t.logOn ? 'logistik ' + ROUTE_ID(t.route) : 'tanpa logistik'];
  $('#sumTt').textContent = tt.join(' · ');
  $('#sumUm').textContent = 'Ke ' + rp(S.step) + ' terdekat ke atas';
}
function renderSticky(R, inp) {
  const el = $('#sticky');
  if (!R) { el.hidden = true; el.innerHTML = ''; return; }
  const pfs = Object.keys(R);
  const parts = pfs.map(pf => `<div class="sv"><small>Harga aman${pfs.length > 1 ? ' ' + PF_NAME[pf] : ''}</small><b>${rp(R[pf].price)}</b></div>`).join('');
  let badge = '';
  if (inp.now > 0) {
    const pf = pfs[0], c = catRow(pf, S.cat[pf]);
    const st = KE.status(KE.profitAt(pf, inp.now, c, optsFor(pf), inp.cost).profit, targetRp(inp, inp.now));
    badge = `<span class="sp ${st}">${st === 'rugi' ? 'Rugi' : st === 'tipis' ? 'Tipis' : 'Aman'}</span>`;
  }
  el.innerHTML = parts + badge + '<span class="go">Rincian ›</span>';
  el.hidden = stickyHide;
}
let stickyHide = false;
function setupSticky() {
  $('#sticky').addEventListener('click', () => $('#detail').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  const io = new IntersectionObserver(es => { stickyHide = es[0].isIntersecting; const el = $('#sticky'); if (el.innerHTML) el.hidden = stickyHide; });
  io.observe($('#detail'));
}

// ---------- batch ----------
const COLS = [
  ['Nama produk', true, 'Nama sesuai di toko'],
  ['Modal/HPP', true, 'Rupiah per barang'],
  ['Target untung', true, 'Rupiah, atau persen seperti 15%'],
  ['Kemasan', false, 'Rupiah per barang'],
  ['Kategori Shopee', false, 'Kosongkan untuk ditebak dari nama'],
  ['Kategori TikTok', false, 'Kosongkan untuk ditebak dari nama'],
  ['Harga sekarang', false, 'Untuk cek rugi, tipis, atau aman'],
  ['SKU', false, 'Kode produk, kalau ada']
];
function setupBatch() {
  $('#colsList').innerHTML = COLS.map(c => `<div><span>${c[0]}</span><em class="${c[1] ? 'w' : ''}">${c[1] ? 'Wajib' : 'Opsional'}</em></div>`).join('');
  $('#dlTpl').addEventListener('click', downloadTemplate);
  const dz = $('#dz'), file = $('#file');
  file.addEventListener('change', () => file.files[0] && readFile(file.files[0]));
  ['dragenter', 'dragover'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => dz.addEventListener(t, e => { e.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', e => e.dataTransfer.files[0] && readFile(e.dataTransfer.files[0]));
  $('#runBatch').addEventListener('click', runBatch);
}
function needXLSX() { if (!window.XLSX) { alertBox('Komponen Excel belum termuat. Periksa koneksi internet lalu coba lagi.'); return false; } return true; }
function alertBox(msg) { $('#upInfo').innerHTML = `<ul class="issues"><li class="err">${esc(msg)}</li></ul>`; }

function downloadTemplate() {
  if (!needXLSX()) return;
  const rows = [COLS.map(c => c[0]),
    ['Keripik Pisang 250 gr', 9000, 3000, 1000, '', '', 15000, 'KRP-250'],
    ['Kaos Polos Cotton Combed', 35000, '15%', 1500, '', '', 49000, 'KAOS-01'],
    ['Tumbler Stainless 500ml', 28000, 7000, 2000, 'Botol Minum', '', 37000, '']];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 32 }, { wch: 12 }, { wch: 14 }, { wch: 10 }, { wch: 24 }, { wch: 24 }, { wch: 15 }, { wch: 12 }];
  const help = XLSX.utils.aoa_to_sheet([['Petunjuk mengisi template JagaCuan'], [''],
    ...COLS.map(c => [c[0], c[1] ? 'Wajib' : 'Opsional', c[2]]), [''],
    ['Hapus 3 baris contoh sebelum mengisi produkmu.'],
    ['Angka boleh ditulis 35000 atau 35.000. Target untung boleh Rupiah (5000) atau persen dari harga jual (15%).'],
    ['Kategori boleh dikosongkan. Kalkulator akan menebak dari nama produk dan memberi tanda supaya kamu cek.']]);
  help['!cols'] = [{ wch: 20 }, { wch: 10 }, { wch: 60 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Produk');
  XLSX.utils.book_append_sheet(wb, help, 'Petunjuk');
  XLSX.writeFile(wb, 'template-jagacuan.xlsx');
}

function readFile(f) {
  if (!needXLSX()) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const wb = XLSX.read(new Uint8Array(rd.result), { type: 'array' });
      const sheetName = wb.SheetNames.find(n => /produk/i.test(n)) || wb.SheetNames[0];
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, raw: true, defval: '' });
      S.fileName = f.name; parseRows(aoa);
    } catch (e) { alertBox('File tidak bisa dibaca. Pastikan formatnya .xlsx, .xls, atau .csv.'); }
  };
  rd.readAsArrayBuffer(f);
}
const HMAP = [['nama', 'nama'], ['modal', 'modal'], ['hpp', 'modal'], ['target', 'target'], ['untung', 'target'], ['kemasan', 'kemasan'],
  ['packing', 'kemasan'], ['shopee', 'katS'], ['tiktok', 'katT'], ['sekarang', 'now'], ['harga', 'now'], ['sku', 'sku'], ['kategori', 'katS']];
function parseRows(aoa) {
  const hi = aoa.findIndex(r => r.some(c => /nama/i.test(String(c))));
  if (hi < 0) { alertBox('Baris judul kolom tidak ketemu. Gunakan template dari langkah 1.'); return; }
  const map = {};
  aoa[hi].forEach((h, j) => {
    const n = KE.norm(String(h));
    for (const [k, v] of HMAP) if (n.includes(k) && map[v] == null) { map[v] = j; break; }
  });
  const rows = [];
  for (let i = hi + 1; i < aoa.length; i++) {
    const r = aoa[i], g = k => map[k] == null ? '' : r[map[k]];
    const nama = String(g('nama')).trim();
    if (!nama) continue;
    const row = { line: i + 1, nama, sku: String(g('sku') || ''), modal: toNum(g('modal')), kemasan: toNum(g('kemasan')) || 0, now: toNum(g('now')) || 0,
      katS: String(g('katS') || ''), katT: String(g('katT') || ''), issues: [], ok: true };
    const t = String(g('target')).trim();
    if (/%/.test(t) || (typeof g('target') === 'number' && g('target') > 0 && g('target') < 1)) {
      const v = /%/.test(t) ? toNum(t.replace('%', '')) : g('target') * 100;
      row.target = { type: 'pct', value: v };
    } else row.target = { type: 'rp', value: toNum(t) };
    if (!(row.modal > 0)) { row.ok = false; row.issues.push({ err: true, msg: 'Modal belum diisi.' }); }
    if (!(row.target.value > 0)) { row.ok = false; row.issues.push({ err: true, msg: 'Target untung belum diisi.' }); }
    rows.push(row);
  }
  S.rows = rows; S.results = null;
  guessCats(); renderUpload(); renderBatchSettings(); $('#batchOut').innerHTML = '';
}
function guessCats() {
  for (const row of S.rows) {
    row.cat = {}; row.guessed = {};
    row.issues = row.issues.filter(x => x.err);
    for (const pf of ['shopee', 'tiktok']) {
      const txt = pf === 'shopee' ? row.katS : row.katT;
      let g = txt ? KE.guess(IDX[pf], txt) : null, guessed = !txt;
      if (!g) { g = KE.guess(IDX[pf], row.nama); guessed = true; }
      row.cat[pf] = g ? g.e.i : null; row.guessed[pf] = guessed && !!g;
    }
  }
}
function rowIssues(row) {
  const out = row.issues.slice();
  for (const pf of platforms()) {
    if (row.cat[pf] == null) out.push({ err: true, msg: `Kategori ${PF_NAME[pf]} tidak ketemu. Isi kolom kategori.` });
    else if (row.guessed[pf]) out.push({ msg: `Kategori ${PF_NAME[pf]} ditebak: ${IDX[pf][row.cat[pf]].path}.` });
  }
  return out;
}
function renderUpload() {
  const rows = S.rows;
  if (!rows.length) { alertBox('Tidak ada baris produk di file ini.'); $('#runBatch').disabled = true; return; }
  let ready = 0, warn = 0, skip = 0; const list = [];
  for (const r of rows) {
    const is = rowIssues(r);
    if (is.some(x => x.err)) skip++; else { ready++; if (is.length) warn++; }
    for (const x of is) list.push({ r, x });
  }
  const shown = list.sort((a, b) => (b.x.err ? 1 : 0) - (a.x.err ? 1 : 0)).slice(0, 8);
  $('#upInfo').innerHTML = `<div class="file"><span class="x">XLS</span><div><b>${esc(S.fileName)}</b><span>${rows.length} baris produk terbaca</span></div></div>
    <div class="stats" style="margin-top:12px">
      <div class="aman"><b>${ready}</b><span>siap dihitung</span></div>
      <div class="tipis"><b>${warn}</b><span>kategori ditebak</span></div>
      <div class="rugi"><b>${skip}</b><span>dilewati</span></div></div>
    ${shown.length ? `<ul class="issues" style="margin-top:8px">${shown.map(({ r, x }) => `<li class="${x.err ? 'err' : ''}"><span><b>${esc(r.nama)}</b> <small>· baris ${r.line}</small><br><small>${esc(x.msg)}</small></span></li>`).join('')}</ul>` : ''}
    ${list.length > shown.length ? `<p class="muted">+ ${list.length - shown.length} catatan lainnya, lengkapnya ada di file hasil.</p>` : ''}`;
  $('#runBatch').disabled = !ready;
  $('#runBatch').textContent = ready ? `Hitung ${ready} produk` : 'Belum ada produk yang bisa dihitung';
}
function settingsText() {
  const parts = [];
  if (platforms().includes('shopee')) {
    const s = S.sh;
    parts.push(`<b>Shopee</b>: ${s.status === 'mall' ? 'Mall' : 'Non-Star/Star'}${s.ongkir ? ', Gratis Ongkir XTRA' + (s.ukuran === 'khusus' ? ' (ukuran besar)' : '') : ''}${s.promo !== 'none' ? ', Promo ' + (s.promo === 'xtra' ? 'XTRA' : 'XTRA+') : ''}${s.live ? ', Live/Video XTRA' : ''}${s.preorder ? ', pre-order' : ''}${s.umk ? ', insentif UMK' : ''}`);
  }
  if (platforms().includes('tiktok')) {
    const p = ['tanpa program', 'Growth Xtra', 'GMV Max ≥ 3%', 'Growth Xtra + GMV Max'][S.tt.program];
    parts.push(`<b>TikTok Shop</b>: ${S.tt.status === 'mall' ? 'Mall' : 'Non-Mall'}, ${p}${S.tt.logOn ? ', logistik ' + ROUTE_ID(S.tt.route) : ''}`);
  }
  parts.push(`<b>Pembulatan</b>: ${rp(S.step)}`);
  return parts.join('<br>');
}
function renderBatchSettings() {
  $('#setSummary').innerHTML = settingsText();
  if (S.rows.length) { renderUpload(); if (S.results) runBatch(); }
}

function runBatch() {
  const pfs = platforms(), res = [];
  for (const row of S.rows) {
    const is = rowIssues(row);
    if (is.some(x => x.err)) continue;
    const cost = row.modal + row.kemasan, out = { row, pf: {} };
    for (const pf of pfs) {
      const c = catRow(pf, row.cat[pf]), o = optsFor(pf);
      const r = KE.solvePrice(pf, c, o, cost, row.target, S.step);
      if (!r) { out.pf[pf] = null; continue; }
      let nowR = null, st = 'na';
      if (row.now > 0) {
        nowR = KE.profitAt(pf, row.now, c, o, cost);
        st = KE.status(nowR.profit, row.target.type === 'pct' ? row.now * row.target.value / 100 : row.target.value);
      }
      out.pf[pf] = { r, nowR, st };
    }
    res.push(out);
  }
  S.results = { pfs, res }; S.filter = 'all'; S.showAll = false;
  renderResults();
}
function mainStatus(x) {
  const order = { rugi: 0, tipis: 1, aman: 2, na: 3 };
  let best = 'na';
  for (const pf of S.results.pfs) { const v = x.pf[pf]; if (v && order[v.st] < order[best]) best = v.st; }
  return best;
}
function renderResults() {
  const { pfs, res } = S.results;
  const cnt = { rugi: 0, tipis: 0, aman: 0, na: 0 };
  res.forEach(x => cnt[mainStatus(x)]++);
  const head = cnt.rugi ? `${cnt.rugi} produkmu rugi di harga sekarang. Naikkan ke harga aman supaya setiap pesanan tetap untung.`
    : cnt.tipis ? `Tidak ada yang rugi, tapi ${cnt.tipis} produk untungnya di bawah target.`
    : cnt.aman ? 'Semua harga sekarang sudah aman. Mantap!' : 'Harga aman semua produkmu sudah dihitung.';
  const list = res.filter(x => S.filter === 'all' || mainStatus(x) === S.filter);
  const shown = S.showAll ? list : list.slice(0, 30);
  const F = [['all', 'Semua', res.length], ['rugi', 'Rugi', cnt.rugi], ['tipis', 'Tipis', cnt.tipis], ['aman', 'Aman', cnt.aman]];
  if (cnt.na) F.push(['na', 'Belum ada harga', cnt.na]);
  $('#batchOut').innerHTML = `
    <div class="sum"><div class="h">${head}</div>
      <div class="stats"><div><b style="color:#FF7A6B">${cnt.rugi}</b><span>rugi</span></div><div><b style="color:#FFD43B">${cnt.tipis}</b><span>tipis</span></div><div><b style="color:#5BD08A">${cnt.aman}</b><span>aman</span></div></div>
      ${cnt.na ? `<span style="font-size:12px;color:#C9C9CC">${cnt.na} produk tanpa harga sekarang, jadi hanya dihitung harga amannya.</span>` : ''}</div>
    <div class="filters">${F.map(f => `<button data-f="${f[0]}" class="${S.filter === f[0] ? 'on' : ''}">${f[1]} ${f[2]}</button>`).join('')}</div>
    <ul class="items">${shown.map(x => card(x, pfs)).join('')}</ul>
    ${list.length > shown.length ? `<div class="more"><button class="btn ghost" id="showAll">Tampilkan ${list.length - shown.length} produk lainnya</button></div>` : ''}
    <div class="export"><button class="btn" id="exp">Unduh hasil Excel lengkap</button>
      <div class="soon">Format ubah harga massal Seller Centre dan simpan produk segera hadir.</div></div>`;
  $$('.filters button').forEach(b => b.addEventListener('click', () => { S.filter = b.dataset.f; S.showAll = false; renderResults(); }));
  const sa = $('#showAll'); if (sa) sa.addEventListener('click', () => { S.showAll = true; renderResults(); });
  $('#exp').addEventListener('click', exportResults);
  $('#batchOut').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
const LBL = { rugi: 'Rugi', tipis: 'Tipis', aman: 'Aman', na: 'Belum ada harga' };
function card(x, pfs) {
  const st = mainStatus(x), row = x.row;
  let body = '';
  for (const pf of pfs) {
    const v = x.pf[pf];
    if (pfs.length > 1) body += `<div class="pfrow">${PF_NAME[pf]}</div>`;
    if (!v) { body += `<div class="muted">Target untung terlalu besar untuk dihitung.</div>`; continue; }
    const nowTxt = v.nowR ? `<strong>${rp(row.now)}</strong><em style="color:var(--${v.st === 'rugi' ? 'bad' : v.st === 'tipis' ? 'warn' : 'ok'})">${v.nowR.profit < 0 ? 'Rugi ' + rp(-v.nowR.profit) : 'Untung ' + rp(v.nowR.profit)}</em>` : `<strong>-</strong><em style="color:var(--muted)">belum diisi</em>`;
    body += `<div class="two"><div class="a"><small>Harga sekarang</small>${nowTxt}</div>
      <div class="b"><small>Harga aman</small><strong>${rp(v.r.price)}</strong><em style="color:var(--ok)">Untung ${rp(v.r.profit)}</em></div></div>`;
  }
  const cats = pfs.map(pf => IDX[pf][row.cat[pf]].leaf + (row.guessed[pf] ? ' (ditebak)' : '')).join(' / ');
  return `<li class="it ${st}-b"><div class="hd"><div><div class="nm">${esc(row.nama)}</div><div class="ct">${esc(cats)} · modal ${rp(row.modal)}</div></div>
    <span class="badge ${st}">${LBL[st]}</span></div>${body}</li>`;
}
function exportResults() {
  if (!needXLSX()) return;
  const { pfs, res } = S.results, wb = XLSX.utils.book_new();
  for (const pf of pfs) {
    const keys = [];
    res.forEach(x => x.pf[pf] && x.pf[pf].r.fees.forEach(f => { if (!keys.find(k => k.key === f.key)) keys.push({ key: f.key, label: f.label.replace(/ [\d,]+%.*$/, '') }); }));
    const head = ['Nama produk', 'SKU', 'Kategori', 'Kategori ditebak?', 'Modal/HPP', 'Kemasan', 'Target untung', 'Harga sekarang', 'Untung di harga sekarang', 'Status',
      'Harga jual aman', 'Untung di harga aman', 'Margin (%)', 'Total potongan', ...keys.map(k => k.label)];
    const rows = [head];
    for (const x of res) {
      const v = x.pf[pf], r = x.row;
      if (!v) { rows.push([r.nama, r.sku, '', '', r.modal, r.kemasan, '', r.now || '', '', 'Target terlalu besar']); continue; }
      rows.push([r.nama, r.sku, IDX[pf][r.cat[pf]].path, r.guessed[pf] ? 'Ya, mohon cek' : '', r.modal, r.kemasan,
        r.target.type === 'pct' ? r.target.value + '%' : r.target.value, r.now || '', v.nowR ? Math.round(v.nowR.profit) : '', LBL[v.st],
        v.r.price, Math.round(v.r.profit), Math.round(v.r.margin * 10) / 10, Math.round(v.r.potongan),
        ...keys.map(k => { const f = v.r.fees.find(z => z.key === k.key); return f ? Math.round(f.amt) : 0; })]);
    }
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = head.map((h, i) => ({ wch: i === 0 ? 30 : i === 2 ? 40 : 14 }));
    XLSX.utils.book_append_sheet(wb, ws, 'Hasil ' + PF_NAME[pf]);
  }
  const skipped = S.rows.filter(r => rowIssues(r).some(x => x.err));
  const info = [['JagaCuan by paamiy'], [CONFIG.TARIF_LABEL], [''], ...settingsText().split('<br>').map(s => [s.replace(/<[^>]+>/g, '')]), [''],
    ['Harga aman = harga terkecil (dibulatkan) yang memberi untung bersih sesuai target setelah semua potongan.'],
    ['Hasil adalah perkiraan per barang untuk pesanan yang selesai, belum termasuk komisi afiliasi, voucher, dan iklan.']];
  if (skipped.length) { info.push([''], ['Baris dilewati:']); skipped.forEach(r => info.push([`Baris ${r.line}: ${r.nama}`, rowIssues(r).filter(x => x.err).map(x => x.msg).join(' ')])); }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(info), 'Pengaturan');
  XLSX.writeFile(wb, 'hasil-jagacuan.xlsx');
}

// ---------- mulai ----------
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
async function init() {
  $('#ver').textContent = CONFIG.TARIF_LABEL;
  const book = $('#bookLink');
  if (CONFIG.LYNK_URL) book.href = CONFIG.LYNK_URL; else book.style.display = 'none';
  bindControls(); setupBatch();
  $('#setSummary').innerHTML = '';
  try {
    T = await (await fetch('data/tarif.json')).json();
  } catch (e) { $('#heroOut').innerHTML = '<div class="empty">Data tarif gagal dimuat. Muat ulang halaman.</div>'; return; }
  IDX.shopee = KE.buildIndex(T.shopee, 'shopee'); IDX.tiktok = KE.buildIndex(T.tiktok, 'tiktok');
  $('#routeSel').innerHTML = Object.keys(T.logistik.STANDARD).map(k => `<option value="${esc(k)}" ${k === ROUTE_DEFAULT ? 'selected' : ''}>${esc(ROUTE_ID(k))}</option>`).join('');
  buildTree('shopee'); buildTree('tiktok'); setupPickers(); setupSticky(); renderSums(); renderSatu(); $('#setSummary').innerHTML = settingsText();
}
init();
