// Yaz0 + SARC (little-endian, Switch). Sans dépendance : utilisable dans le navigateur et Node.
export function yaz0Decode(src) {
  if (String.fromCharCode(...src.subarray(0, 4)) !== 'Yaz0') throw new Error('En-tête Yaz0 absent');
  const n = new DataView(src.buffer, src.byteOffset).getUint32(4), out = new Uint8Array(n);
  let s = 16, d = 0;
  while (d < n) {
    let code = src[s++];
    for (let i = 0; i < 8 && d < n; i++, code <<= 1) {
      if (code & 0x80) out[d++] = src[s++];
      else {
        const b1 = src[s++], b2 = src[s++], dist = (((b1 & 15) << 8) | b2) + 1;
        let len = b1 >> 4; len = len ? len + 2 : src[s++] + 0x12;
        for (let k = 0; k < len && d < n; k++, d++) out[d] = out[d - dist];
      }
    }
  }
  return out;
}

export function yaz0Encode(src) {
  const n = src.length, out = new Uint8Array(16 + n + (n >> 3) + 16), tab = new Int32Array(65536).fill(-1);
  out.set([0x59, 0x61, 0x7a, 0x30]); new DataView(out.buffer).setUint32(4, n);
  let s = 0, o = 16;
  while (s < n) {
    const cp = o++; let code = 0;
    for (let i = 0; i < 8 && s < n; i++) {
      let len = 0, cand = -1;
      if (s + 2 < n) {
        const hsh = ((src[s] << 8) ^ (src[s + 1] << 4) ^ src[s + 2]) & 0xffff;
        cand = tab[hsh]; tab[hsh] = s;
        if (cand >= 0 && s - cand <= 0x1000) {
          const max = Math.min(0x111, n - s);
          while (len < max && src[cand + len] === src[s + len]) len++;
        }
      }
      if (len >= 3) {
        const dist = s - cand - 1;
        if (len < 0x12) { out[o++] = ((len - 2) << 4) | (dist >> 8); out[o++] = dist & 255; }
        else { out[o++] = dist >> 8; out[o++] = dist & 255; out[o++] = len - 0x12; }
        s += len;
      } else { code |= 0x80 >> i; out[o++] = src[s++]; }
    }
    out[cp] = code;
  }
  return out.slice(0, o);
}

const hash = name => { let r = 0; for (const c of new TextEncoder().encode(name)) r = (Math.imul(r, 0x65) + c) >>> 0; return r; };
const al = (v, a) => (v + a - 1) & ~(a - 1);

export function sarcPack(files) { // files : { nom: Uint8Array }
  const ents = Object.keys(files).map(n => ({ n, h: hash(n), d: files[n], nb: new TextEncoder().encode(n) })).sort((a, b) => a.h - b.h);
  let nameLen = 0; for (const e of ents) { e.no = nameLen; nameLen += al(e.nb.length + 1, 4); }
  const dataOff = al(0x14 + 0xc + ents.length * 16 + 8 + nameLen, 0x10);
  let p = 0; for (const e of ents) { p = al(p, 8); e.s = p; p += e.d.length; e.e = p; }
  const out = new Uint8Array(dataOff + p), dv = new DataView(out.buffer);
  out.set([0x53, 0x41, 0x52, 0x43]); dv.setUint16(4, 0x14, true); dv.setUint16(6, 0xfeff, true);
  dv.setUint32(8, out.length, true); dv.setUint32(12, dataOff, true); dv.setUint16(16, 0x100, true);
  let q = 0x14; out.set([0x53, 0x46, 0x41, 0x54], q); dv.setUint16(q + 4, 0xc, true); dv.setUint16(q + 6, ents.length, true); dv.setUint32(q + 8, 0x65, true); q += 0xc;
  for (const e of ents) { dv.setUint32(q, e.h, true); dv.setUint32(q + 4, 0x01000000 | (e.no / 4), true); dv.setUint32(q + 8, e.s, true); dv.setUint32(q + 12, e.e, true); q += 16; }
  out.set([0x53, 0x46, 0x4e, 0x54], q); dv.setUint16(q + 4, 8, true); q += 8;
  for (const e of ents) { out.set(e.nb, q + e.no); out.set(e.d, dataOff + e.s); }
  return out;
}

export function sarcUnpack(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), tag = o => String.fromCharCode(...buf.subarray(o, o + 4));
  if (tag(0) !== 'SARC') throw new Error('En-tête SARC absent');
  if (dv.getUint16(6, true) !== 0xfeff) throw new Error('SARC : ordre des octets inattendu');
  if (dv.getUint32(8, true) !== buf.length) throw new Error('SARC : taille incohérente');
  const dataOff = dv.getUint32(12, true); if (tag(0x14) !== 'SFAT') throw new Error('SFAT absent');
  const count = dv.getUint16(0x1a, true), names = 0x20 + count * 16 + 8, files = {};
  if (tag(names - 8) !== 'SFNT') throw new Error('SFNT absent');
  for (let i = 0; i < count; i++) {
    const q = 0x20 + i * 16; let no = names + (dv.getUint32(q + 4, true) & 0xffff) * 4, e = no;
    while (buf[e]) e++;
    const name = new TextDecoder().decode(buf.subarray(no, e));
    if (hash(name) !== dv.getUint32(q, true)) throw new Error('SARC : hash invalide pour ' + name);
    files[name] = buf.slice(dataOff + dv.getUint32(q + 8, true), dataOff + dv.getUint32(q + 12, true));
  }
  return files;
}
