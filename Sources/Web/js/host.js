// Pont avec l'hôte Windows (WebView2). Dans un navigateur (site web), les mêmes appels sont simulés :
// les fichiers sont téléchargés au lieu d'être écrits sur le disque.
const wv = globalThis.chrome?.webview; let seq = 0; const pend = new Map();
export const isApp = !!wv;
wv?.addEventListener('message', e => { const m = e.data, p = pend.get(m.id); if (!p) return; pend.delete(m.id); m.ok ? p.res(m.r) : p.rej(new Error(m.r)); });

export const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const join = (...p) => p.join('\\');
const base = p => String(p).split(/[\\/]/).pop();

export function download(name, bytes) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes])); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const WEB = {
  info: () => ({ data: '', exports: '', web: true }),
  save: a => a.name,
  write: a => { download(base(a.path), a.b64 ? unb64(a.data) : new TextEncoder().encode(a.data)); return true; },
  reveal: () => true, dirty: () => true, list: () => [], smokeDone: () => true,
};
export const call = (cmd, args = {}) => new Promise((res, rej) => {
  if (!wv) { const f = WEB[cmd]; return f ? res(f(args)) : rej(new Error('Fonction disponible uniquement dans l\'application Windows.')); }
  const id = ++seq; pend.set(id, { res, rej }); wv.postMessage({ id, cmd, ...args });
});
export const writeBytes = (path, bytes) => wv ? call('write', { path, data: b64(bytes), b64: true }) : Promise.resolve(download(base(path), bytes));

// Archive .zip sans compression (les .nxtheme sont déjà compressés).
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(files) {
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  for (const [name, data] of Object.entries(files)) {
    const n = enc.encode(name), crc = crc32(data), lh = new Uint8Array(30 + n.length), v = new DataView(lh.buffer);
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x800, true); v.setUint16(12, 0x21, true);
    v.setUint32(14, crc, true); v.setUint32(18, data.length, true); v.setUint32(22, data.length, true); v.setUint16(26, n.length, true); lh.set(n, 30);
    const ch = new Uint8Array(46 + n.length), w = new DataView(ch.buffer);
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x800, true); w.setUint16(14, 0x21, true);
    w.setUint32(16, crc, true); w.setUint32(20, data.length, true); w.setUint32(24, data.length, true); w.setUint16(28, n.length, true); w.setUint32(42, off, true); ch.set(n, 46);
    parts.push(lh, data); cd.push(ch); off += lh.length + data.length;
  }
  const size = cd.reduce((s, c) => s + c.length, 0), end = new Uint8Array(22), e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, cd.length, true); e.setUint16(10, cd.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  const out = new Uint8Array(off + size + 22); let p = 0; for (const x of [...parts, ...cd, end]) { out.set(x, p); p += x.length; }
  return out;
}
