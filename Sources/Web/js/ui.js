// Petits utilitaires DOM (aucune bibliothèque externe).
export const h = (t, a = {}, ...c) => {
  const e = document.createElement(t);
  for (const k in a) {
    const v = a[k];
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'cls') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const x of c.flat(9)) if (x != null && x !== false) e.append(x);
  return e;
};
export const btn = (label, onclick, cls = '', title = '') => h('button', { cls: 'btn ' + cls, onclick, title }, label);
export function toast(msg, type = '') {
  const t = h('div', { cls: 'toast ' + type }, msg);
  (document.getElementById('toasts') || document.body).append(t); setTimeout(() => t.remove(), 4500);
}
export const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast(e.message || String(e), 'err'); } };
// Fenêtre modale : build(close) retourne le contenu ; résout avec la valeur passée à close().
export const modal = (title, build) => new Promise(res => {
  const close = v => { ov.remove(); res(v); };
  const ov = h('div', { cls: 'ov', onpointerdown: e => e.target === ov && close(null) }, h('div', { cls: 'modal' }, h('h3', {}, title), build(close)));
  document.body.append(ov); ov.querySelector('input,textarea')?.focus();
});
export const confirmBox = (title, msg, yes = 'Confirmer') => modal(title, close => [h('p', {}, msg), h('div', { cls: 'row end' }, btn('Annuler', () => close(false)), btn(yes, () => close(true), 'pri'))]);
export const ask = (title, fields) => modal(title, close => { // fields : [[clé, libellé, valeur]]
  const ins = fields.map(([k, l, v]) => [k, h('input', { value: v || '', placeholder: l })]);
  const ok = () => close(Object.fromEntries(ins.map(([k, i]) => [k, i.value.trim()])));
  return [ins.map(([, i], n) => h('label', { cls: 'f' }, h('span', {}, fields[n][1]), i)), h('div', { cls: 'row end', onkeydown: e => e.key === 'Enter' && ok() }, btn('Annuler', () => close(null)), btn('OK', ok, 'pri'))];
});
