/* Shared by the website and the resume editor: data, saving, and the PDF maker. */
const Resume = (() => {
const API = 'https://imjngegqjojfwfupghjj.supabase.co';
const KEY = 'sb_publishable_kkuQ575QNT7UVxIBRgohCQ_Z99yCgWs'; // public by design; database rules protect the data
const LIB = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js';
const SRI = 'sha384-en/ztfPSRkGfME4KIm05joYXynqzUgbsG5nMrj/xEFAHXkeZfO3yMK8QQ+mP7p1/';

/* Used until the first save, and if the database can't be reached */
const START = {
  name: 'Vivek Kalariya', title: 'Software Engineer', onePage: true,
  contacts: [
    {text: 'kalariya@duck.com', url: 'mailto:kalariya@duck.com', hidden: false},
    {text: 'vivek-kalariya.vercel.app', url: 'https://vivek-kalariya.vercel.app', hidden: false},
    {text: 'LinkedIn', url: 'https://www.linkedin.com/in/vivek-kalariya-265904236', hidden: false},
    {text: 'Ahmedabad, India', url: '', hidden: false}
  ],
  sections: [
    {title: 'Summary', kind: 'text', hidden: false, text: 'Web developer who started with Core PHP and progressed into Magento e-commerce and Python web scraping. Skilled in building scalable web applications using clean code, MVC architecture and optimized database design. Strong focus on performance, usability and problem-solving, with experience in team coordination and timely project delivery.'},
    {title: 'Experience', kind: 'entries', hidden: false, items: [
      {title: 'Software Developer', sub: 'Cybercom Creation, Ahmedabad', date: '01/2024 – Present', points: 'Magento and PHP e-commerce development, and Python web scraping.'},
      {title: 'Software Developer Intern', sub: 'Highsense, Surat', date: '07/2023 – 08/2023', points: ''}
    ]},
    {title: 'Projects', kind: 'entries', hidden: false, items: [
      {title: '1StopBedrooms', sub: 'Magento 1.9, Core PHP, jQuery, MySQL', date: '', points: 'U.S.-based e-commerce platform with automated inventory sync, order management, auto-split shipments, express freight and merchant reports.\nBuilt a complete bundle product creation system that generates bundle SKUs from simple products with full attribute mapping.\nBuilt a centralized system to manage manufacturer product data and automate reporting, reducing manual effort for the data team.\nDeveloped modules for brand-wise sales, order management and merchant analytics.\nPlayed a lead role in performance tuning and database management.'},
      {title: 'Web Scraping Framework', sub: 'Python, BeautifulSoup, cURL, urllib', date: '', points: 'Designed a scalable framework to extract and normalize structured product data from multi-level websites.\nRoutes extraction logic based on page type and HTML patterns, with adaptive parsers for multiple data formats.\nImplemented pagination strategies, bulk-fetch optimization, retry mechanisms and failure handling.'},
      {title: 'E-commerce Web Application', sub: 'Core PHP, MySQL, MVC, jQuery, Ajax', date: '', points: 'Shopping platform with product listing, categories, cart, authentication and checkout with Ajax updates.\nAdmin panel for product and order management.'}
    ]},
    {title: 'Skills', kind: 'tags', hidden: false, tags: 'PHP (Core), Python, JavaScript, Magento, MySQL, DBMS, jQuery, E-commerce, Debugging, Problem solving, Team coordination, Project management, Team leadership'},
    {title: 'Education', kind: 'entries', hidden: false, items: [
      {title: 'Bachelor of Engineering', sub: 'Gujarat Technological University (GTU)', date: '09/2020 – 09/2024', points: ''},
      {title: 'Python Bootcamp', sub: 'IIT Bombay, 7-day virtual program', date: '2023', points: ''}
    ]},
    {title: 'Leadership', kind: 'entries', hidden: false, items: [
      {title: 'Co-Leader, Management Team', sub: 'Techno Club', date: '2022 – 2023', points: 'Co-led end-to-end event management: planning, registrations, permissions, logistics and cross-team coordination.'}
    ]}
  ]
};

const copy = x => JSON.parse(JSON.stringify(x));
const str = v => typeof v === 'string' ? v : '';
/* Make whatever was stored safe to use */
function tidy(d) {
  d = d && typeof d === 'object' ? d : {};
  const arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
  return {
    name: str(d.name), title: str(d.title), onePage: d.onePage !== false,
    contacts: arr(d.contacts).map(c => ({text: str(c.text), url: str(c.url), hidden: !!c.hidden})),
    sections: arr(d.sections).map(s => {
      const o = {title: str(s.title), kind: ['text', 'entries', 'tags'].includes(s.kind) ? s.kind : 'text', hidden: !!s.hidden};
      if (o.kind === 'text') o.text = str(s.text);
      if (o.kind === 'tags') o.tags = str(s.tags);
      if (o.kind === 'entries') o.items = arr(s.items).map(i => ({title: str(i.title), sub: str(i.sub), date: str(i.date), points: str(i.points)}));
      return o;
    })
  };
}
/* The version visitors get: hidden parts are removed, not just marked */
function publicVersion(d) {
  d = tidy(d); d.contacts = d.contacts.filter(c => !c.hidden); d.sections = d.sections.filter(s => !s.hidden); return d;
}

/* ---------- Database ---------- */
async function call(path, {token, ...o} = {}) {
  const r = await fetch(API + path, {...o, signal: AbortSignal.timeout(12000), headers: {apikey: KEY, 'Content-Type': 'application/json', ...(token ? {Authorization: 'Bearer ' + token} : {}), ...o.headers}});
  const body = await r.text(); let j = null; try { j = JSON.parse(body); } catch {}
  if (!r.ok) { const e = new Error(j?.msg || j?.message || j?.error_description || 'Request failed'); e.status = r.status; throw e; }
  return j;
}
async function load(id = 'public', token) {
  const rows = await call(`/rest/v1/resume?id=eq.${id}&select=data`, {token});
  return rows && rows[0] ? tidy(rows[0].data) : null;
}
async function save(d, token) {
  const now = new Date().toISOString();
  const rows = await call('/rest/v1/resume', {token, method: 'POST', headers: {Prefer: 'resolution=merge-duplicates,return=representation'},
    body: JSON.stringify([{id: 'full', data: tidy(d), updated_at: now}, {id: 'public', data: publicVersion(d), updated_at: now}])});
  if (!rows || rows.length !== 2) throw new Error('The database did not confirm the save');
}

/* ---------- PDF ---------- */
let lib;
function engine() {
  if (window.jspdf) return Promise.resolve();
  return lib ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = LIB; s.integrity = SRI; s.crossOrigin = 'anonymous';
    s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(new Error('The PDF tool could not load')); };
    document.head.append(s);
  });
}
const ODD = /[^\n\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu;
const clean = s => str(s).replace(/\r/g, '').replace(/₹\s*/g, 'Rs. ').replace(/[\u2010\u2011]/g, '-').replace(/\u2212/g, '-').replace(/[\t\u2000-\u200A\u202F]/g, ' ').replace(/[\u200B-\u200D\uFEFF\uFE0F]/g, '');
const unsupported = d => [...new Set(clean(JSON.stringify(tidy(d))).match(ODD) || [])];
const link = u => /^(https?:\/\/|mailto:|tel:)/i.test(str(u).trim()) ? u.trim() : '';
const PW = 595.28, PH = 841.89;

/* Works out where everything goes. The preview and the PDF both draw this same result. */
function layout(doc, d, k) {
  const M = 48, W = PW - 2 * M, pages = [[]]; let y = 50;
  const INK = '#15171b', SOFT = '#5b606b', T = s => clean(s).replace(ODD, '?').trim();
  const font = (size, bold) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size * k); };
  const width = (s, size, bold) => { font(size, bold); return doc.getTextWidth(s); };
  const wrap = (s, size, bold, w) => { font(size, bold); return doc.splitTextToSize(s, w); };
  const put = (s, x, size, bold, color, url) => pages[pages.length - 1].push({s, x, y, size: size * k, bold, color, url, w: width(s, size, bold)});
  const need = h => { if (y + h * k > PH - 44) { pages.push([]); y = 54; } };
  const para = (s, size, color, x = M, w = W) => { for (const l of wrap(s, size, false, w)) { need(size * 1.4); y += size * 1.12 * k; put(l, x, size, false, color); y += size * .3 * k; } };

  pages[0].push({bar: 1, x: M, y: 34, w: W, h: 3});
  y += 24 * k; if (T(d.name)) for (const l of wrap(T(d.name), 27, false, W)) { put(l, M, 27, false, INK); y += 17 * k; }
  if (T(d.title)) { put(T(d.title), M, 12, false, SOFT); y += 17 * k; }
  let x = M;
  for (const c of d.contacts) {
    const s = T(c.text); if (!s) continue;
    const w = width(s, 9.5); if (x > M && x + w > PW - M) { x = M; y += 13 * k; }
    put(s, x, 9.5, false, INK, link(c.url)); x += w + 18 * k;
  }
  y += 6 * k;
  for (const s of d.sections) {
    const items = s.kind === 'entries' ? s.items.filter(i => T(i.title + i.sub + i.points + i.date)) : null;
    if (!(items ? items.length : T(s.kind === 'text' ? s.text : s.tags))) continue;
    need(62); y += 23 * k; put(T(s.title), M, 13, true, INK); y += 6 * k;
    pages[pages.length - 1].push({rule: 1, x: M, y, w: W}); y += 4 * k;
    if (s.kind === 'text') T(s.text).split('\n').forEach(p => p.trim() && para(p.trim(), 10, INK));
    if (s.kind === 'tags') para(T(s.tags).split(/[,\n]/).map(t => t.trim()).filter(Boolean).join(', '), 10, INK);
    (items || []).forEach((i, n) => {
      need(40); y += (n ? 17 : 13) * k;
      const date = T(i.date), dw = date ? width(date, 9.5) : 0;
      if (date) { const keep = y; put(date, PW - M - dw, 9.5, false, SOFT); y = keep; }
      const ls = wrap(T(i.title) || ' ', 10.5, true, W - dw - 14);
      ls.forEach((l, q) => { if (q) y += 13 * k; put(l, M, 10.5, true, INK); });
      if (T(i.sub)) wrap(T(i.sub), 9.5, false, W).forEach(l => { need(13); y += 12.5 * k; put(l, M, 9.5, false, SOFT); });
      y += 2.5 * k;
      T(i.points).split('\n').map(p => p.replace(/^\s*[•*-]\s+/, '').trim()).filter(Boolean).forEach(p => {
        wrap(p, 9.8, false, W - 12 * k).forEach((l, q) => { need(14); y += 11.4 * k; if (!q) put('•', M, 9.8, false, SOFT); put(l, M + 12 * k, 9.8, false, INK); y += 1.7 * k; });
        y += 1 * k;
      });
    });
  }
  return pages;
}
function fit(doc, d) {
  let p = layout(doc, d, 1);
  if (d.onePage && p.length > 1) for (let k = .97; k >= .8; k -= .03) { const q = layout(doc, d, k); if (q.length === 1) return q; }
  return p;
}
const newDoc = () => new window.jspdf.jsPDF({unit: 'pt', format: 'a4', compress: true});
const BAR = [[214, 47, 85], [255, 122, 77], [255, 210, 160], [92, 195, 255], [33, 80, 216]];
const barColor = t => { const p = Math.min(.9999, t) * (BAR.length - 1), i = Math.floor(p), f = p - i; return BAR[i].map((c, n) => Math.round(c + (BAR[i + 1][n] - c) * f)); };

async function pdf(d) {
  await engine(); d = tidy(d); const doc = newDoc(), pages = fit(doc, d);
  doc.setProperties({title: `${d.name} resume`, author: d.name});
  pages.forEach((ops, n) => {
    if (n) doc.addPage();
    for (const o of ops) {
      if (o.bar) { for (let i = 0; i < 80; i++) { doc.setFillColor(...barColor(i / 79)); doc.rect(o.x + o.w * i / 80, o.y, o.w / 80 + (i < 79 ? .4 : 0), o.h, 'F'); } continue; }
      if (o.rule) { doc.setDrawColor('#d3d5da'); doc.setLineWidth(.6); doc.line(o.x, o.y, o.x + o.w, o.y); continue; }
      doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.size); doc.setTextColor(o.color); doc.text(o.s, o.x, o.y);
      if (o.url) { doc.setDrawColor('#9a9faa'); doc.setLineWidth(.4); doc.line(o.x, o.y + 1.8, o.x + o.w, o.y + 1.8); doc.link(o.x, o.y - o.size, o.w, o.size * 1.3, {url: o.url}); }
    }
  });
  return doc;
}
async function preview(d, box) {
  await engine(); const pages = fit(newDoc(), tidy(d)), NS = 'http://www.w3.org/2000/svg';
  const make = (tag, at, par) => { const n = document.createElementNS(NS, tag); for (const a in at) n.setAttribute(a, at[a]); par.append(n); return n; };
  const out = pages.map(ops => {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${PW} ${PH}`);
    for (const o of ops) {
      if (o.bar) { for (let i = 0; i < 80; i++) make('rect', {x: o.x + o.w * i / 80, y: o.y, width: o.w / 80 + .4, height: o.h, fill: `rgb(${barColor(i / 79)})`}, svg); continue; }
      if (o.rule) { make('line', {x1: o.x, x2: o.x + o.w, y1: o.y, y2: o.y, stroke: '#d3d5da', 'stroke-width': .6}, svg); continue; }
      const t = make('text', {x: o.x, y: o.y, 'font-size': o.size, 'font-weight': o.bold ? 700 : 400, fill: o.color, textLength: Math.max(.1, o.w), lengthAdjust: 'spacingAndGlyphs', 'text-decoration': o.url ? 'underline' : 'none'}, svg); t.textContent = o.s;
    }
    return svg;
  });
  box.replaceChildren(...out); return pages.length;
}
async function download(d) {
  const doc = await pdf(d);
  doc.save((clean(d.name).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'My') + '-Resume.pdf');
}
/* Visitors: newest saved version, or the starting one if the database can't be reached */
async function downloadPublic() { let d = null; try { d = await load(); } catch {} await download(d || publicVersion(START)); }

return {START, copy, tidy, publicVersion, call, load, save, engine, pdf, preview, download, downloadPublic, unsupported};
})();
