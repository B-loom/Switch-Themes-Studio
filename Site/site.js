// Commun aux pages du site : langue (EN par défaut / FR), barre de navigation, version, rendu Markdown minimal.
(() => {
  let L = 'en'; try { L = localStorage.getItem('sts-lang') || 'en'; } catch { }
  document.documentElement.dataset.lang = L; document.documentElement.lang = L;
  const REPO = 'B-loom/Switch-Themes-Studio';
  window.STS = { lang: L, repo: REPO, setup: `https://github.com/${REPO}/releases/latest/download/SwitchThemeStudio-Setup.exe`, portable: `https://github.com/${REPO}/releases/latest/download/SwitchThemeStudio.exe` };
  const setLang = l => { try { localStorage.setItem('sts-lang', l); } catch { } location.reload(); };

  addEventListener('DOMContentLoaded', () => {
    const nav = document.getElementById('nav');
    if (nav) {
      const page = location.pathname.split('/').pop() || 'index.html';
      const a = (href, en, fr) => `<a href="${href}" class="${page === href ? 'on' : ''}"><span lang="en">${en}</span><span lang="fr">${fr}</span></a>`;
      nav.innerHTML = `<a class="brand" href="index.html"><img src="img/icon.png" alt=""><b>Switch Themes Studio</b></a>
        <nav>${a('index.html', 'Home', 'Accueil')}${a('create.html', 'Create a theme', 'Créer un thème')}${a('docs.html', 'Docs', 'Docs')}<a href="https://github.com/${REPO}" target="_blank" rel="noopener">GitHub</a></nav>
        <div class="lang"><button data-l="en">EN</button><button data-l="fr">FR</button></div>`;
      nav.querySelectorAll('[data-l]').forEach(b => { b.classList.toggle('on', b.dataset.l === L); b.onclick = () => b.dataset.l !== L && setLang(b.dataset.l); });
    }
    document.querySelectorAll('[data-dl=setup]').forEach(e => e.href = STS.setup);
    document.querySelectorAll('[data-dl=portable]').forEach(e => e.href = STS.portable);
    fetch('VERSION').then(r => r.text()).then(v => document.querySelectorAll('[data-version]').forEach(e => e.textContent = v.trim())).catch(() => { });
  });

  // Markdown minimal : titres, listes, tableaux, code, gras, liens.
  window.md = src => {
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inl = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    const out = [], lines = src.replace(/\r/g, '').split('\n'); let list = null, code = null, para = [];
    const endPara = () => { if (para.length) { out.push('<p>' + inl(para.join(' ')) + '</p>'); para = []; } };
    const endList = () => { if (list) { out.push(`</${list}>`); list = null; } };
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]; let m;
      if (code) { if (l.startsWith('```')) { out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>'); code = null; } else code.push(l); continue; }
      if (l.startsWith('```')) { endPara(); endList(); code = []; continue; }
      if ((m = l.match(/^(#{1,4})\s+(.*)/))) { endPara(); endList(); out.push(`<h${m[1].length + 1}>${inl(m[2])}</h${m[1].length + 1}>`); continue; }
      if (/^\|.*\|\s*$/.test(l)) {
        endPara(); endList(); const rows = []; while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++]); i--;
        const cells = r => r.trim().slice(1, -1).split('|').map(c => c.trim());
        out.push('<div class="tbl"><table><tr>' + cells(rows[0]).map(c => `<th>${inl(c)}</th>`).join('') + '</tr>' + rows.slice(2).map(r => '<tr>' + cells(r).map(c => `<td>${inl(c)}</td>`).join('') + '</tr>').join('') + '</table></div>');
        continue;
      }
      if ((m = l.match(/^\s*([-*]|\d+\.)\s+(.*)/))) { endPara(); const t = /\d/.test(m[1]) ? 'ol' : 'ul'; if (list !== t) { endList(); out.push(`<${t}>`); list = t; } out.push(`<li>${inl(m[2])}</li>`); continue; }
      if (!l.trim()) { endPara(); endList(); continue; }
      if (list && /^\s+\S/.test(l)) { out[out.length - 1] = out[out.length - 1].replace(/<\/li>$/, ' ' + inl(l.trim()) + '</li>'); continue; }
      endList(); para.push(l.trim());
    }
    endPara(); endList(); return out.join('\n');
  };
})();
