// Mesin hitung JagaCuan. Dipakai di browser (window.KE) dan di Node untuk tes.
(function (root) {
  const PROSES = 1250; // biaya proses pesanan per pesanan (Shopee dan TikTok Shop)

  // Baris kategori Shopee: [kategori, sub, jenis, adminNonStar, adminMall, ongkirBiasa%, capBiasa, ongkirKhusus%, capKhusus]
  // Baris kategori TikTok: [l1, l2, l3, dcf%, [platform non-mall x4], [platform mall x4], gxpFee%]
  // Indeks program TikTok: 0 tanpa program, 1 Growth Xtra, 2 GMV Max >=3%, 3 keduanya

  function capPct(P, pct, cap) {
    const v = P * pct / 100;
    return cap ? Math.min(v, cap) : v;
  }

  function feesShopee(P, c, o) {
    const out = [];
    const adm = o.status === 'mall' ? c[4] : c[3];
    const admPct = o.umk ? adm / 2 : adm;
    out.push({ key: 'admin', label: 'Biaya admin ' + fmtPct(admPct) + (o.umk ? ' (insentif UMK 50%)' : ''), amt: P * admPct / 100 });
    if (o.ongkir) {
      const khusus = o.ukuran === 'khusus';
      const pct = khusus ? c[7] : c[5], cap = khusus ? c[8] : c[6];
      if (pct) out.push({ key: 'ongkir', label: 'Gratis Ongkir XTRA ' + fmtPct(pct), amt: capPct(P, pct, cap), cap: cap });
    }
    if (o.promo === 'xtra') out.push({ key: 'promo', label: 'Promo XTRA 4,5%', amt: capPct(P, 4.5, 60000) });
    if (o.promo === 'xtraplus') out.push({ key: 'promo', label: 'Promo XTRA+ 6,5%', amt: capPct(P, 6.5, 80000) });
    if (o.live) {
      const lp = o.promo && o.promo !== 'none' ? 2 : 3;
      out.push({ key: 'live', label: 'Live/Video XTRA ' + lp + '%', amt: capPct(P, lp, 20000) });
    }
    if (o.preorder) out.push({ key: 'po', label: 'Pre-order 3%', amt: P * 0.03 });
    out.push({ key: 'proses', label: 'Biaya proses pesanan', amt: PROSES, fixed: true });
    return out;
  }

  function feesTiktok(P, c, o) {
    const out = [];
    const prog = o.program || 0;
    const mall = o.status === 'mall';
    const plat = (mall ? c[5] : c[4])[prog];
    out.push({ key: 'platform', label: 'Komisi platform ' + fmtPct(plat), amt: P * plat / 100 });
    out.push({ key: 'dcf', label: 'Komisi dinamis ' + fmtPct(c[3]), amt: capPct(P, c[3], 650000) });
    if (prog === 1 || prog === 3) out.push({ key: 'gxp', label: 'Biaya Growth Xtra ' + fmtPct(c[6]), amt: P * c[6] / 100 });
    if (mall) out.push({ key: 'mall', label: 'Biaya layanan Mall 1,8%', amt: capPct(P, 1.8, 50000) });
    out.push({ key: 'proses', label: 'Biaya pemrosesan pesanan', amt: PROSES, fixed: true });
    if (o.logistik) out.push({ key: 'log', label: 'Biaya logistik', amt: o.logistik, fixed: true });
    return out;
  }

  function fees(platform, P, cat, opts) {
    return platform === 'tiktok' ? feesTiktok(P, cat, opts) : feesShopee(P, cat, opts);
  }

  function sum(list) { return list.reduce((a, b) => a + b.amt, 0); }

  // Untung bersih di harga P
  function profitAt(platform, P, cat, opts, cost) {
    const f = fees(platform, P, cat, opts);
    const potongan = sum(f);
    return { fees: f, potongan, profit: P - potongan - cost, price: P };
  }

  // Cari harga jual terkecil yang memenuhi target untung.
  // target: { type: 'rp' | 'pct', value }
  function solvePrice(platform, cat, opts, cost, target, step) {
    step = step || 500;
    const need = P => {
      const r = profitAt(platform, P, cat, opts, cost);
      const t = target.type === 'pct' ? P * target.value / 100 : target.value;
      return r.profit - t;
    };
    let lo = 0, hi = Math.max(1000, (cost + (target.type === 'rp' ? target.value : 0)) * 4 + 100000);
    let guard = 0;
    while (need(hi) < 0 && guard++ < 40) hi *= 2;
    if (need(hi) < 0) return null; // target tidak mungkin (misal margin % terlalu besar)
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (need(mid) >= 0) hi = mid; else lo = mid;
    }
    const exact = hi;
    let rounded = Math.ceil(exact / step) * step;
    const r = profitAt(platform, rounded, cat, opts, cost);
    return { exact, price: rounded, fees: r.fees, potongan: r.potongan, profit: r.profit, margin: r.profit / rounded * 100 };
  }

  // Status harga sekarang terhadap target
  function status(profit, targetRp) {
    if (profit < 0) return 'rugi';
    if (profit < targetRp - 0.5) return 'tipis';
    return 'aman';
  }

  function rp(n) {
    const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (n < 0 ? '-' : '') + 'Rp' + s;
  }
  function fmtPct(n) {
    const r = Math.round(n * 100) / 100;
    return r.toString().replace('.', ',') + '%';
  }

  // ---------- pencarian kategori ----------
  function norm(s) { return (s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  const STOP = new Set(['dan', 'untuk', 'isi', 'set', 'pcs', 'murah', 'original', 'ori', 'premium', 'lainnya', 'the', 'new', 'cm', 'ml', 'gr', 'kg', 'size', 'ukuran', 'warna', 'model', 'baru', 'grosir', 'termurah', 'promo', 'bisa', 'cod', 'free']);

  function buildIndex(rows, platform) {
    return rows.map((r, i) => {
      const leaf = platform === 'tiktok' ? (r[2] || r[1]) : r[2];
      return {
        i,
        leaf,
        path: [r[0], r[1], r[2]].filter((x, k, a) => x && x !== a[k - 1]).join(' › '),
        nLeaf: norm(leaf),
        nAll: norm([r[0], r[1], r[2]].join(' ')),
        nMid: norm(r[1])
      };
    });
  }

  const DEMO = ['bayi', 'anak', 'pria', 'wanita', 'laki', 'perempuan', 'hewan', 'kaki', 'mobil', 'motor'];
  const SYN = { tumbler: 'botol minum', tumblr: 'botol minum', tote: 'tas', totebag: 'tas', sendal: 'sandal', hp: 'handphone', casing: 'casing case', case: 'casing case', kerudung: 'hijab', jilbab: 'hijab', kaos: 'kaos atasan', tshirt: 'kaos atasan', kemeja: 'kemeja atasan', blouse: 'blus atasan', blus: 'blus atasan', skincare: 'perawatan wajah', serum: 'serum', sabun: 'sabun', sambal: 'sambal saus', lipstik: 'lipstik makeup', lipstick: 'lipstik makeup', bedak: 'bedak makeup', maskara: 'maskara makeup', foundation: 'foundation makeup', sneakers: 'sneakers sepatu', sneaker: 'sneakers sepatu' };
  function tokens(s) {
    const out = [];
    for (const t of norm(s).split(' ')) {
      if (t.length < 2 || STOP.has(t) || /^\d+[a-z]*$/.test(t)) continue;
      if (SYN[t]) out.push(...SYN[t].split(' ')); else out.push(t);
    }
    return out;
  }

  // Pencarian langsung (kotak cari): semua kata harus cocok
  function search(index, q, limit) {
    const tk = tokens(q);
    if (!tk.length) return [];
    const res = [];
    for (const e of index) {
      let ok = true, score = 0;
      for (const t of tk) {
        if (e.nLeaf.includes(t)) score += 3;
        else if (e.nMid.includes(t)) score += 2;
        else if (e.nAll.includes(t)) score += 1;
        else { ok = false; break; }
      }
      if (ok) {
        if (e.nLeaf === norm(q)) score += 5;
        res.push({ e, score: score - e.nLeaf.length / 100 });
      }
    }
    res.sort((a, b) => b.score - a.score);
    return res.slice(0, limit || 8).map(r => r.e);
  }

  // Tebak kategori dari teks bebas (nama produk atau nama kategori): kata boleh sebagian cocok
  function scoreAll(index, text) {
    const tk = tokens(text);
    if (!tk.length) return [];
    const out = [];
    for (const e of index) {
      let score = 0, hit = 0;
      [...new Set(tk)].forEach((t, k) => {
        const w = k === 0 ? 1.6 : 1;
        const re = new RegExp('(^| )' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        if (re.test(e.nLeaf)) { score += 3 * w; hit++; }
        else if (re.test(e.nMid)) { score += 1.5 * w; hit++; }
        else if (re.test(e.nAll)) { score += 0.5 * w; hit++; }
      });
      if (score <= 0) continue;
      score += 1.5 * Math.max(0, hit - 1);
      for (const w of DEMO) if (e.nAll.includes(w) && !tk.includes(w)) score -= 0.3;
      if (e.nAll.startsWith('bekas')) score -= 2;
      if (e.nLeaf.includes('lainnya')) score -= 1;
      score -= e.nLeaf.split(' ').length * 0.05;
      if (score >= 1.5) out.push({ e, score });
    }
    return out.sort((a, b) => b.score - a.score);
  }
  function guess(index, text) { return scoreAll(index, text)[0] || null; }
  // Beberapa tebakan teratas dengan nama berbeda
  function guessTop(index, text, n) {
    const seen = new Set(), res = [];
    for (const r of scoreAll(index, text)) {
      const k = r.e.nLeaf + '|' + r.e.nMid;
      if (seen.has(k)) continue;
      seen.add(k); res.push(r.e);
      if (res.length >= (n || 3)) break;
    }
    return res;
  }

  const KE = { PROSES, fees, profitAt, solvePrice, status, rp, fmtPct, buildIndex, search, guess, guessTop, norm };
  if (typeof module !== 'undefined') module.exports = KE; else root.KE = KE;
})(typeof window !== 'undefined' ? window : globalThis);
