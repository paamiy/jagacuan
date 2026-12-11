// Otomasi Threads JagaCuan: terbitkan post terjadwal, balas komentar berkata kunci, catat performa.
// Dijalankan GitHub Actions tiap 15 menit. Butuh secret THREADS_TOKEN (token akses Threads milik akun Ibu).
// Mode uji: DRY_RUN=1 node automation/threads.mjs  (tidak mengirim apa pun ke Threads)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const API = 'https://graph.threads.net/v1.0';
const TOKEN = process.env.THREADS_TOKEN || '';
const DRY = process.env.DRY_RUN === '1';
const SITE = process.env.SITE_URL || 'https://jagacuan.vercel.app';
const NOW = process.env.NOW ? new Date(process.env.NOW) : new Date();
const MAX_REPLIES_PER_RUN = 20;   // batas aman per putaran
const REPLY_WINDOW_DAYS = 10;     // komentar dicek sampai 10 hari setelah post terbit
const LATE_LIMIT_HOURS = 6;       // post yang terlambat lebih dari 6 jam tidak diterbitkan otomatis

const jadwal = JSON.parse(fs.readFileSync(path.join(DIR, 'jadwal.json'), 'utf8'));
const statePath = path.join(DIR, 'state.json');
const state = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
state.posted ||= {}; state.replied ||= []; state.log ||= [];
const replied = new Set(state.replied);
const summary = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const jitter = (a, b) => a + Math.floor(Math.random() * (b - a));

async function call(method, url, params = {}) {
  const qs = new URLSearchParams({ ...params, access_token: TOKEN });
  const res = await fetch(`${API}${url}${method === 'GET' ? '?' + qs : ''}`, method === 'GET' ? {} : { method, body: qs });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`${method} ${url}: ${j.error?.message || res.status}`);
  return j;
}

// Buat kontainer lalu terbitkan; tunggu sampai kontainer siap (wajib untuk gambar)
async function publish(fields) {
  if (DRY) { const id = 'dry-' + Math.random().toString(36).slice(2, 8); console.log('[DRY] publish', JSON.stringify(fields).slice(0, 120)); return id; }
  const c = await call('POST', '/me/threads', fields);
  for (let i = 0; i < 20; i++) {
    const s = await call('GET', `/${c.id}`, { fields: 'status,error_message' });
    if (s.status === 'FINISHED') break;
    if (s.status === 'ERROR' || s.status === 'EXPIRED') throw new Error('Kontainer gagal: ' + (s.error_message || s.status));
    await sleep(3000);
  }
  const p = await call('POST', '/me/threads_publish', { creation_id: c.id });
  return p.id;
}

function checkLength() {
  for (const p of jadwal.posts) for (const b of p.bagian) {
    const n = [...b.teks].length;
    if (n > 500) throw new Error(`Teks ${p.id} terlalu panjang: ${n} karakter (maks. 500)`);
  }
}

async function runPosts() {
  for (const p of jadwal.posts) {
    if (p.aktif === false || state.posted[p.id]) continue;
    const t = new Date(p.waktu);
    if (NOW < t) continue;
    if ((NOW - t) / 36e5 > LATE_LIMIT_HOURS) { summary.push(`⚠️ ${p.id} terlewat lebih dari ${LATE_LIMIT_HOURS} jam, tidak diterbitkan. Jalankan manual kalau masih mau.`); continue; }
    let parent = null; const ids = [];
    for (const b of p.bagian) {
      const f = { text: b.teks, media_type: b.gambar ? 'IMAGE' : 'TEXT' };
      if (b.gambar) f.image_url = `${SITE}/promo/${b.gambar}`;
      if (parent) f.reply_to_id = parent;
      parent = await publish(f); ids.push(parent);
      if (p.bagian.length > 1) await sleep(jitter(4000, 9000));
    }
    state.posted[p.id] = { media: ids[0], semua: ids, waktu: NOW.toISOString() };
    summary.push(`✅ Terbit: ${p.id} (${ids.length} bagian)`);
  }
}

function keywordOf(text) {
  const t = (text || '').toUpperCase();
  if (/\bBUKU\b|\bEBOOK\b/.test(t)) return 'BUKU';
  if (/\bCUAN\b/.test(t)) return 'CUAN';
  return null;
}

async function runReplies() {
  let sent = 0;
  for (const [pid, info] of Object.entries(state.posted)) {
    if ((NOW - new Date(info.waktu)) / 864e5 > REPLY_WINDOW_DAYS || String(info.media).startsWith('dry-')) continue;
    let conv;
    try { conv = await call('GET', `/${info.media}/conversation`, { fields: 'id,text,timestamp,is_reply_owned_by_me,replied_to', reverse: 'false' }); }
    catch (e) { summary.push(`⚠️ Gagal membaca komentar ${pid}: ${e.message}`); continue; }
    const items = conv.data || [];
    const answered = new Set(items.filter(x => x.is_reply_owned_by_me && x.replied_to).map(x => x.replied_to.id));
    for (const c of items) {
      if (sent >= MAX_REPLIES_PER_RUN) break;
      if (c.is_reply_owned_by_me || replied.has(c.id) || answered.has(c.id)) continue;
      const kw = keywordOf(c.text);
      if (!kw) continue;
      const pool = jadwal.balasan[kw];
      const text = pool[Math.floor(Math.random() * pool.length)];
      try {
        await publish({ media_type: 'TEXT', text, reply_to_id: c.id });
        replied.add(c.id); sent++;
        await sleep(jitter(8000, 25000)); // jeda acak supaya tidak terlihat seperti bot
      } catch (e) { summary.push(`⚠️ Gagal membalas komentar di ${pid}: ${e.message}`); break; }
    }
  }
  summary.push(`💬 Balasan terkirim putaran ini: ${sent}`);
}

async function report() {
  const rows = [];
  for (const [pid, info] of Object.entries(state.posted)) {
    if (String(info.media).startsWith('dry-')) continue;
    try {
      const r = await call('GET', `/${info.media}/insights`, { metric: 'views,likes,replies,reposts,quotes' });
      const m = Object.fromEntries((r.data || []).map(d => [d.name, d.values?.[0]?.value ?? d.total_value?.value ?? 0]));
      rows.push(`| ${pid} | ${m.views ?? '-'} | ${m.likes ?? '-'} | ${m.replies ?? '-'} | ${m.reposts ?? '-'} |`);
    } catch (e) { rows.push(`| ${pid} | gagal: ${e.message} | | | |`); }
  }
  if (rows.length) summary.push('\n| Post | Tayangan | Suka | Komentar | Repost |\n| --- | --- | --- | --- | --- |\n' + rows.join('\n'));
}

async function main() {
  checkLength();
  if (!TOKEN && !DRY) { console.log('THREADS_TOKEN belum diisi. Otomasi dilewati.'); return; }
  if (!DRY) {
    const me = await call('GET', '/me', { fields: 'username' });
    summary.push(`🔑 Token aktif untuk akun @${me.username}`);
  }
  await runPosts();
  await runReplies();
  await report();
  state.replied = [...replied].slice(-5000);
  if (!DRY) fs.writeFileSync(statePath, JSON.stringify(state, null, 2) + '\n');
  const out = `## Otomasi Threads ${NOW.toISOString()}\n\n` + summary.join('\n');
  console.log(out);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, out + '\n');
}

main().catch(e => { console.error(e); process.exit(1); });
