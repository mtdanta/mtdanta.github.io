/* Decide adónde lleva mtdanta.github.io/mcg/ :
   1) al enlace de arXiv (o DOI) escrito en arxiv.txt, si lo hay;
   2) si no, a Symmetric_mapping_class_groups.pdf, si está subido;
   3) si no, a ninguna parte (null). */
async function destinoMCG() {
  const opt = { cache: 'no-store' };
  const [txt, pdf] = await Promise.all([
    fetch('/mcg/arxiv.txt', opt).then(r => r.ok ? r.text() : '').catch(() => ''),
    fetch('/mcg/Symmetric_mapping_class_groups.pdf', { method: 'HEAD', cache: 'no-store' }).then(r => r.ok).catch(() => false)
  ]);
  const m = txt.match(/https?:\/\/(?:www\.)?(?:arxiv\.org|doi\.org)\/\S+/i);
  if (m) return { url: m[0].replace(/^http:/i, 'https:'), label: /arxiv/i.test(m[0]) ? 'arXiv' : 'DOI' };
  return pdf ? { url: '/mcg/Symmetric_mapping_class_groups.pdf', label: 'PDF' } : null;
}
