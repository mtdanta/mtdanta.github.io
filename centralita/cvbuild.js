/* Centralita · motor del CV y de la web académica.
   Genera, a partir de los mismos datos (cv.json), el CV en LaTeX (español e inglés)
   y las secciones de tu web. Se usa igual en la app (navegador) y en GitHub (Node). */
(function (g) {
  const MON = { en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], es: ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'] };
  const L10N = {
    en: { present: 'Present', presentWeb: 'present', expected: 'Expected' },
    es: { present: 'actualidad', presentWeb: 'actualidad', expected: 'previsto' }
  };
  const tx = (o, l) => (o && typeof o === 'object' ? (o[l] != null ? o[l] : '') : (o || ''));
  const oneDate = (s, l) => { if (!s) return ''; const [y, m] = String(s).split('-'); return m ? MON[l][+m - 1] + ' ' + y : y; };
  function dateText(e, l, web) {
    const over = tx(web ? e.webDate : null, l) || tx(e.dateTxt, l); if (over) return { main: over, note: '' };
    if (!e.start) return { main: '', note: '' };
    const a = oneDate(e.start, l);
    const b = e.end === 'now' ? (web ? L10N[l].presentWeb : L10N[l].present) : oneDate(e.end, l);
    return { main: b && b !== a ? a + '\u0001' + b : a, note: e.expected && !web ? L10N[l].expected : '' };
  }

  /* ---------- LaTeX (con la plantilla de tu CV) ---------- */
  const urlEsc = u => u.replace(/[\\{}\s]/g, c => encodeURIComponent(c)).replace(/([%#])/g, '\\$1');
  // caracteres que pdflatex no conoce con la plantilla: se traducen o se quitan para que el CV compile siempre
  const UNI = { '…': '\\ldots{}', '≤': '$\\leq$', '≥': '$\\geq$', '→': '$\\to$', '←': '$\\leftarrow$', '↔': '$\\leftrightarrow$', '×': '$\\times$', '·': '$\\cdot$', '±': '$\\pm$', '∞': '$\\infty$', '≈': '$\\approx$', '≠': '$\\neq$', '∈': '$\\in$', '–': '--', '—': '---', '“': '``', '”': "''", '‘': '`', '’': "'", '€': 'EUR', '\u00a0': '~' };
  const greek = 'αβγδεζηθικλμνξπρστυφχψωΓΔΘΛΞΠΣΦΨΩ'; const gname = ['alpha','beta','gamma','delta','epsilon','zeta','eta','theta','iota','kappa','lambda','mu','nu','xi','pi','rho','sigma','tau','upsilon','phi','chi','psi','omega','Gamma','Delta','Theta','Lambda','Xi','Pi','Sigma','Phi','Psi','Omega'];
  const uniFix = t => t.replace(/[\r\n]+/g, ' ').replace(/[^\x00-\x7F\u00A1-\u017F]/g, c => UNI[c] || (greek.includes(c) ? '$\\' + gname[greek.indexOf(c)] + '$' : ''));
  const texEsc0 = s => String(s).replace(/\\/g, '\u0000').replace(/([&%#_{}])/g, '\\$1').replace(/\$/g, '\\$').replace(/~/g, '\\~{}').replace(/\^/g, '\\textasciicircum{}').replace(/\u0000/g, '\\textbackslash{}');
  const texEsc = s => uniFix(texEsc0(s));
  // en las fórmulas, nada que lea/escriba ficheros o cambie el comportamiento de TeX
  const mathSafe = m => /\\(input|include|openin|openout|read|write|catcode|immediate|def|let|csname|usepackage|special|newcommand|renewcommand|loop|jobname)/i.test(m) || (m.match(/\{/g) || []).length !== (m.match(/\}/g) || []).length ? texEsc(m) : m;
  const BARE_URL = /(^|[\s(])((?:https?:\/\/|www\.)[^\s<>()\u0002\u0003]*[^\s<>()\u0002\u0003.,;:!?'"])/gi;
  /** Markdown ligero → LaTeX: **negrita**, *cursiva*, $matemáticas$, [texto](url) y correos enlazados */
  function mdTex(s, inLink) {
    if (!s) return '';
    return String(s).split(/(\$[^$]+\$)/).map((part, i) => {
      if (i % 2) return mathSafe(part.replace(/[\r\n]+/g, ' '));
      const links = [];
      const keep = (t, u) => { links.push([t, u]); return '\u0002' + (links.length - 1) + '\u0003'; };
      part = part.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => keep(t, u));
      // direcciones escritas tal cual (https://… o www.…) también se enlazan; el texto se queda como está escrito
      if (!inLink) part = part.replace(BARE_URL, (m, pre, u) => pre + keep(u, /^www\./i.test(u) ? 'https://' + u : u));
      if (!inLink) part = part.replace(/\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g, m => keep(m, 'mailto:' + m));
      let o = texEsc(part).replace(/\*\*(.+?)\*\*/g, '\\textbf{$1}').replace(/\*(.+?)\*/g, '\\textit{$1}');
      o = o.replace(/"([^"]+)"/g, '``$1\'\'').replace(/\u2026/g, '\\ldots{}').replace(/\bLaTeX\b/g, '\\LaTeX{}').replace(/\b(Dept|Dpto)\. /g, '$1.\\ ').replace(/ {2,}/g, ' \\quad ');
      return o.replace(/\u0002(\d+)\u0003/g, (_, k) => `\\href{${urlEsc(links[k][1])}}{${mdTex(links[k][0], true)}}`);
    }).join('');
  }
  const has = (e, l) => ['title', 'sub', 'desc', 'authors'].some(f => String(tx(e[f], l)).trim());
  function texDate(e, l) { const d = dateText(e, l, false); return d.main ? texEsc(d.main).replace('\u0001', ' -- ') + (d.note ? ` (${d.note})` : '') : ''; }
  /** Las líneas de una entrada como \item de tu lista */
  function texItems(e, l) {
    const out = []; const t = tx(e.title, l); const date = texDate(e, l);
    if (t || date) out.push(`\\entry{${mdTex(t)}}{${date}}`);
    if (tx(e.sub, l)) out.push(`\\item[] \\textit{${mdTex(tx(e.sub, l))}}`);
    let list = [];
    const flush = () => { if (!list.length) return; out.push(`\\setlength{\\columnsep}{0.5em}\\begin{multicols}{2}\\raggedright\\small\n\\begin{itemize}\n${list.map(x => '\\item ' + mdTex(x)).join('\n')}\n\\end{itemize}\n\\end{multicols}`); list = []; };
    for (const raw of String(tx(e.desc, l)).split('\n')) {
      const ln = raw.trim(); if (!ln) continue;
      if (/^[-•] /.test(ln)) { if (e.cols2) list.push(ln.slice(2)); else out.push('\\item ' + mdTex(ln.slice(2))); }
      else { flush(); out.push('\\item[] ' + mdTex(ln)); }
    }
    flush(); return out.join('\n');
  }
  function texPub(e, l) {
    const meta = tx(e.meta, l); const m = meta ? meta.charAt(0).toLowerCase() + meta.slice(1) : '';
    return `\\item[] ${mdTex(tx(e.authors, l))}, \\textit{${mdTex(tx(e.title, l))}}${m ? ', ' + mdTex(m) + '.' : '.'}${e.arxiv ? ` \\href{https://arxiv.org/abs/${e.arxiv}}{arXiv:${texEsc(e.arxiv)}}.` : ''}`;
  }
  function texRefs(es, l) {
    return `${es.length >= 4 ? '\\setlength{\\columnsep}{1em}\n' : ''}\\begin{multicols}{${es.length}}\n\\raggedcolumns${es.length >= 4 ? '\\footnotesize\\raggedright' : '\\small'}\n` + es.map(e => `\\begin{itemize}[leftmargin=0pt]\n\\item[] \\textbf{${mdTex(tx(e.title, l))}}\n\\item[] \\textit{${mdTex(tx(e.sub, l))}}\n${String(tx(e.desc, l)).split('\n').filter(x => x.trim()).map(x => '\\item[] ' + mdTex(x.trim())).join('\n')}\n\\end{itemize}`).join('\n\\columnbreak\n') + '\n\\end{multicols}';
  }
  const PREAMBLE = String.raw`\documentclass[11pt, a4paper]{article}
\usepackage[utf8]{inputenc}
\usepackage[T1]{fontenc}
\usepackage{palatino}
\usepackage{mathpazo}
\usepackage{amssymb}
\usepackage[margin=0.8in, top=0.6in, bottom=0.6in]{geometry}
\usepackage{hyperref}
\usepackage{titlesec}
\usepackage[dvipsnames]{xcolor}
\usepackage{microtype}
\usepackage{multicol}
\usepackage{textcomp}
\usepackage{enumitem}
\usepackage{needspace}
\definecolor{linkgreen}{HTML}{073528}
\hypersetup{colorlinks=true, linkcolor=linkgreen, urlcolor=linkgreen, citecolor=black}
\titleformat{\section}{\Large\bfseries\scshape\color{PineGreen}}{}{0em}{}[\color{PineGreen}\titlerule]
\titlespacing*{\section}{0pt}{8pt}{5pt}
\setlist[itemize]{topsep=3pt, itemsep=1pt, parsep=1pt}
\pagestyle{empty}
\newcommand{\entry}[2]{\item[] \textbf{#1} \hfill \textit{#2}}
\newcommand{\entrysep}{%
	\vspace{-3mm}
	\begin{center} \textperiodcentered \quad \textperiodcentered \quad \textperiodcentered \end{center}
	\vspace{-3mm}}`;
  function tex(cv, l) {
    const h = cv.header || {}; const H = k => tx(h[k], l);
    const lines = [];
    if (H('email')) lines.push(`\\href{mailto:${urlEsc(H('mail') || H('email').replace('[at]', '@'))}}{${texEsc(H('email'))}}`);
    if (H('linkedin')) lines.push(`\\href{https://www.linkedin.com/in/${urlEsc(H('linkedin'))}}{LinkedIn: ${texEsc(H('linkedin'))}}`);
    if (H('web')) lines.push(`\\href{${urlEsc(H('webUrl') || 'https://' + H('web') + '/')}}{Web: ${texEsc(H('web'))}}`);
    if (H('orcid')) lines.push(`\\href{https://orcid.org/${urlEsc(H('orcid'))}}{ORCID: ${texEsc(H('orcid'))}}`);
    if (H('city')) lines.push(texEsc(H('city')));
    const out = [`% CV generado por la Centralita a partir de cv.json (${l}). Para cambiarlo, edita los datos en la app y vuelve a publicar.`, PREAMBLE, '', '\\begin{document}', '',
      `{\\noindent\n{\\Huge \\bfseries ${texEsc(H('name'))}}\n\\hfill\n\\parbox[t]{.4\\textwidth}{\\raggedleft \\large\n${lines.join(' \\\\\n')}\n}\n}\n\\vspace{6mm}`, ''];
    for (const s of cv.sections || []) {
      if (s.cv === false) continue;
      const es = (s.entries || []).filter(e => e.cv !== false && has(e, l)); if (!es.length) continue;
      const title = tx(s.title, l); if (!title) continue;
      out.push(`\\section*{${mdTex(title)}}`);
      if (s.kind === 'refs') out.push(texRefs(es, l));
      else if (s.kind === 'pubs') out.push(`\\begin{itemize}\n${es.map(e => texPub(e, l)).join('\n')}\n\\end{itemize}`);
      else if (s.sep) out.push(es.map((e, i) => `${i ? '\\needspace{5\\baselineskip}\n' : ''}\\begin{itemize}\n${texItems(e, l)}\n\\end{itemize}`).join('\n\n\\entrysep\n\n'));
      else out.push(`\\begin{itemize}\n${es.map(e => texItems(e, l)).join('\n')}\n\\end{itemize}`);
      out.push('');
    }
    out.push('\\end{document}', '');
    return out.join('\n');
  }

  /* ---------- web (HTML) ---------- */
  const hEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  /** Markdown ligero → HTML, dejando pasar sub/sup/i/b/br, enlaces y entidades como &infin; */
  function mdHtml(s, me) {
    if (!s) return '';
    let o = hEsc(String(s).trim());
    o = o.replace(/&lt;(\/?)(sub|sup|i|b|em|strong|br)&gt;/g, '<$1$2>').replace(/&lt;a href=&quot;((?:#|https?:\/\/)[^&\s]+)&quot;&gt;(.*?)&lt;\/a&gt;/g, (_, u, t) => `<a href="${u}"${u[0] === '#' ? '' : ' target="_blank" rel="noopener noreferrer"'}>${t}</a>`);
    o = o.replace(/&amp;(\w+|#\d+);/g, '&$1;');
    o = o.replace(/\[([^\]]+)\]\(((?:#|https?:\/\/)[^)\s]+)\)/g, (_, t, u) => `<a href="${u}"${u[0] === '#' ? '' : ' target="_blank" rel="noopener noreferrer"'}>${t}</a>`);
    o = o.split(/(<a\b[^>]*>.*?<\/a>)/).map((x, i) => i % 2 ? x : x.replace(/(^|[\s(])((?:https?:\/\/|www\.)[^\s<>()"]*[^\s<>()".,;:!?'])/gi, (m, pre, u) => `${pre}<a href="${/^www\./i.test(u) ? 'https://' + u : u}" target="_blank" rel="noopener noreferrer">${u}</a>`)).join('');
    o = o.replace(/\*\*(.+?)\*\*/g, me ? '<span class="me">$1</span>' : '<b>$1</b>').replace(/\*(.+?)\*/g, '<i>$1</i>');
    o = o.replace(/\$([^$]+)\$/g, (_, m) => m.replace(/\\mathrm\{([^}]*)\}/g, '$1').replace(/_\{?([^}\s]+)\}?/g, '<sub><i>$1</i></sub>').replace(/\\infty/g, '&infin;'));
    return o.replace(/ -- /g, ' &ndash; ');
  }
  const LABEL = /^\*\*[^*]{1,40}:\*\*\s*/;
  const SUP = /^\*\*(Supervisor|Supervisora|Supervisores|Supervisors|Tutor|Tutora|Director|Directora|Advisor)s?:\*\*/i;
  function webEntry(s, e, l, I) {
    const d = dateText(e, l, true); const date = d.main ? hEsc(d.main).replace('\u0001', ' &ndash; ') : '';
    const t = tx(e.webTitle, l) || tx(e.title, l);
    const place = tx(e.webSub, l) === '-' ? '' : (tx(e.webSub, l) || tx(e.sub, l));
    let paras = [];
    if (tx(e.webDesc, l)) paras = String(tx(e.webDesc, l)).split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
    else if (!e.webNoDesc) paras = String(tx(e.desc, l)).split('\n').map(x => x.trim()).filter(x => x && !SUP.test(x) && !/^[-•] /.test(x)).map(x => x.replace(LABEL, ''));
    const sup = tx(e.webSup, l);
    const r = [`${I}<div class="entry">`, `${I}    <div class="entry-head">`, `${I}        <span class="entry-title">${s.italicTitle ? '<i>' + mdHtml(t) + '</i>' : mdHtml(t)}</span>`];
    if (date) r.push(`${I}        <span class="entry-date">${date}</span>`);
    r.push(`${I}    </div>`);
    if (place) r.push(`${I}    <div class="entry-place">${mdHtml(place)}</div>`);
    for (const p of paras) r.push(`${I}    <p>${mdHtml(p)}</p>`);
    if (sup) r.push(`${I}    <p class="supervisor">${mdHtml(sup)}</p>`);
    r.push(`${I}</div>`);
    return r.join('\n');
  }
  function webPub(e, l, I) {
    const meta = tx(e.meta, l); const r = [`${I}<li>`, `${I}    ${mdHtml(tx(e.authors, l) || e.authors || '', true)},`, `${I}    <span class="pub-title">${mdHtml(tx(e.title, l))}</span>.`];
    if (meta) r.push(`${I}    <span class="pub-meta">${mdHtml(meta)}.</span>`);
    if (e.arxiv) r.push(`${I}    <a href="https://arxiv.org/abs/${hEsc(e.arxiv)}" target="_blank" rel="noopener noreferrer">arXiv:${hEsc(e.arxiv)}</a>`);
    if (tx(e.webDesc, l)) r.push(`${I}    <br>`, `${I}    <span class="pub-meta">${mdHtml(String(tx(e.webDesc, l)).replace(/\s*\n\s*/g, ' '))}</span>`);
    r.push(`${I}</li>`);
    return r.join('\n');
  }
  /** Devuelve { idSeccionWeb: html } con lo que va dentro de cada sección de la web */
  function webSections(cv, l) {
    const by = {}; let k = 0;
    (cv.sections || []).forEach((s, si) => (s.entries || []).forEach((e, ei) => {
      const target = e.web === undefined ? s.web : e.web; if (!target || !(['title', 'webTitle', 'authors', 'webDesc'].some(f => String(tx(e[f], l)).trim()))) return;
      (by[target] = by[target] || []).push({ s, e, key: [e.wo == null ? 100 : e.wo, si, s.webReverse ? -ei : ei, k++] });
    }));
    const out = {};
    for (const [target, xs] of Object.entries(by)) {
      xs.sort((a, b) => { for (let i = 0; i < 4; i++) if (a.key[i] !== b.key[i]) return a.key[i] - b.key[i]; return 0; });
      const pubs = xs.filter(x => x.s.kind === 'pubs'), rest = xs.filter(x => x.s.kind !== 'pubs');
      const parts = [];
      if (pubs.length) parts.push(`        <ol class="pubs" reversed>\n${pubs.map(x => webPub(x.e, l, '            ')).join('\n')}\n        </ol>`);
      if (rest.length) parts.push(rest.map(x => webEntry(x.s, x.e, l, '        ')).join('\n\n'));
      out[target] = parts.join('\n\n');
    }
    return out;
  }
  /** Sustituye el contenido de cada <section id="…"> (tras su <h2>) por lo generado */
  function applyWeb(html, secs) {
    let changed = [];
    for (const [id, inner] of Object.entries(secs)) {
      const re = new RegExp(`(<section id="${id}">\\s*<h2>[\\s\\S]*?</h2>)([\\s\\S]*?)(\\n\\s*</section>)`);
      if (!re.test(html)) continue;
      html = html.replace(re, (_, a, __, c) => `${a}\n${inner}${c}`); changed.push(id);
    }
    return { html, changed };
  }
  const API = { tex, webSections, applyWeb, mdTex, mdHtml, dateText };
  g.CVBuild = API;
})(typeof window !== 'undefined' ? window : globalThis);
