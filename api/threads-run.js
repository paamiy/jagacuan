// Otomasi Threads JagaCuan versi Vercel (tanpa penyimpanan).
// Dipanggil cron-job.org setiap 15 menit: GET /api/threads-run?key=<CRON_SECRET>
// Butuh environment variable di Vercel: THREADS_TOKEN dan CRON_SECRET.
// Anti-dobel: post dianggap sudah terbit kalau akun sudah punya post dengan teks pembuka yang sama;
// komentar dianggap sudah dibalas kalau akun sudah punya balasan di bawahnya.
const jadwal = require('../automation/jadwal.json');

const API = 'https://graph.threads.net/v1.0';
const SITE = 'https://jagacuan.vercel.app';
const LATE_LIMIT_HOURS = 6;
const REPLY_WINDOW_DAYS = 10;
const MAX_REPLIES = 6;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const jitter = (a, b) => a + Math.floor(Math.random() * (b - a));
const norm = s => (s || '').replace(/\s+/g, ' ').trim().slice(0, 80);

module.exports = async (req, res) => {
  const key = (req.query && req.query.key) || '';
  if (!process.env.CRON_SECRET || key !== process.env.CRON_SECRET) return res.status(401).json({ ok: false });
  const TOKEN = process.env.THREADS_TOKEN;
  if (!TOKEN) return res.status(500).json({ ok: false, error: 'THREADS_TOKEN belum diisi di Vercel' });
  const dry = req.query.dry === '1';
  const now = new Date();
  const log = [];

  async function call(method, url, params = {}) {
    const qs = new URLSearchParams({ ...params, access_token: TOKEN });
    const r = await fetch(`${API}${url}${method === 'GET' ? '?' + qs : ''}`, method === 'GET' ? {} : { method, body: qs });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(`${method} ${url}: ${(j.error && j.error.message) || r.status}`);
    return j;
  }
  async function publish(fields) {
    if (dry) return 'dry';
    const c = await call('POST', '/me/threads', fields);
    for (let i = 0; i < 10; i++) {
      const s = await call('GET', `/${c.id}`, { fields: 'status,error_message' });
      if (s.status === 'FINISHED') break;
      if (s.status === 'ERROR' || s.status === 'EXPIRED') throw new Error('Kontainer gagal: ' + (s.error_message || s.status));
      await sleep(1500);
    }
    const p = await call('POST', '/me/threads_publish', { creation_id: c.id });
    return p.id;
  }

  try {
    const me = await call('GET', '/me', { fields: 'username' });
    log.push('akun @' + me.username);
    const mine = (await call('GET', '/me/threads', { fields: 'id,text,timestamp', limit: '50' })).data || [];

    // 1) Post terjadwal (paling banyak satu post per panggilan)
    for (const p of jadwal.posts) {
      if (p.aktif === false) continue;
      const t = new Date(p.waktu);
      if (now < t || (now - t) / 36e5 > LATE_LIMIT_HOURS) continue;
      const head = norm(p.bagian[0].teks);
      if (mine.some(m => norm(m.text) === head)) continue;
      let parent = null;
      for (const b of p.bagian) {
        const f = { text: b.teks, media_type: b.gambar ? 'IMAGE' : 'TEXT' };
        if (b.gambar) f.image_url = `${SITE}/promo/${b.gambar}`;
        if (parent) f.reply_to_id = parent;
        parent = await publish(f);
        if (p.bagian.length > 1) await sleep(jitter(1500, 3000));
      }
      log.push(`terbit ${p.id} (${p.bagian.length} bagian)`);
      break;
    }

    // 2) Balas komentar CUAN / BUKU di post kampanye
    const heads = new Set(jadwal.posts.map(p => norm(p.bagian[0].teks)));
    const campaign = mine.filter(m => heads.has(norm(m.text)) && (now - new Date(m.timestamp)) / 864e5 <= REPLY_WINDOW_DAYS);
    let sent = 0;
    for (const post of campaign) {
      if (sent >= MAX_REPLIES) break;
      const conv = (await call('GET', `/${post.id}/conversation`, { fields: 'id,text,is_reply_owned_by_me,replied_to', reverse: 'false' })).data || [];
      const answered = new Set(conv.filter(x => x.is_reply_owned_by_me && x.replied_to).map(x => x.replied_to.id));
      for (const c of conv) {
        if (sent >= MAX_REPLIES) break;
        if (c.is_reply_owned_by_me || answered.has(c.id)) continue;
        const t = (c.text || '').toUpperCase();
        const kw = /\bBUKU\b|\bEBOOK\b/.test(t) ? 'BUKU' : /\bCUAN\b/.test(t) ? 'CUAN' : null;
        if (!kw) continue;
        const pool = jadwal.balasan[kw];
        await publish({ media_type: 'TEXT', text: pool[Math.floor(Math.random() * pool.length)], reply_to_id: c.id });
        sent++;
        await sleep(jitter(2000, 5000));
      }
    }
    log.push(`balasan ${sent}`);
    console.log('THREADS_RUN', log.join(' | '));
    return res.status(200).json({ ok: true, dry, log });
  } catch (e) {
    console.error('THREADS_RUN_ERROR', e.message, log.join(' | '));
    return res.status(500).json({ ok: false, error: e.message, log });
  }
};
