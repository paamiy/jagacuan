// Penerima webhook Lynk.id. Tahap uji: memverifikasi tanda tangan dan mencatat isi notifikasi ke log Vercel.
const crypto = require('crypto');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).json({ ok: true, info: 'JagaCuan webhook Lynk aktif' });
  const body = typeof req.body === 'string' ? safeJson(req.body) : (req.body || {});
  const sig = req.headers['x-lynk-signature'] || '';
  const key = process.env.LYNK_MERCHANT_KEY || '';
  const data = body.data || body;
  const refId = String(pick(data, ['refId', 'ref_id']) ?? pick(body, ['refId', 'ref_id']) ?? '');
  const amount = String(pick(data, ['grandTotal', 'amount']) ?? pick(body, ['grandTotal', 'amount']) ?? '');
  const messageId = String(pick(body, ['message_id', 'messageId']) ?? pick(data, ['message_id', 'messageId']) ?? '');
  let valid = null;
  if (key && sig) {
    const calc = crypto.createHash('sha256').update(amount + refId + messageId + key).digest('hex');
    valid = calc === sig;
  }
  console.log('LYNK_WEBHOOK', JSON.stringify({ valid, hasKey: !!key, headers: { 'x-lynk-signature': sig ? 'ada' : 'tidak ada' }, body }));
  if (valid === false) return res.status(401).json({ ok: false });
  return res.status(200).json({ ok: true });
};

function safeJson(s) { try { return JSON.parse(s); } catch (e) { return { raw: s }; } }
function pick(o, keys) { if (!o || typeof o !== 'object') return undefined; for (const k of keys) if (o[k] != null) return o[k]; return undefined; }
