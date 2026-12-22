// Renders README.md and every SVG in assets/ from public GitHub data.
// Which projects are featured follows the repositories pinned on the GitHub
// profile: change the pins and this README follows on the next run.
// Run locally with: node scripts/update-profile.mjs (needs an authenticated gh CLI)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const login = process.env.PROFILE_USER || 'LeonardSEO';

const c = {
  bg: '#1a1b27', deep: '#15161f', line: '#2f344d', dim: '#565f89', soft: '#9aa5ce',
  text: '#c0caf5', blue: '#7aa2f7', purple: '#bb9af7', cyan: '#7dcfff', green: '#9ece6a',
};
const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const sans = '-apple-system, BlinkMacSystemFont, Segoe UI, Helvetica, Arial, sans-serif';

// -------------------------------------------------- curated art and copy
// Any pinned repository without an entry here still gets a card, drawn from
// its live GitHub description. Entries only add hand-made art and sharper copy.
const registry = {
  arrakit: { accent: c.cyan, art: artArrakit,
    lines: ['A React starter that checks what your coding', 'agent changed and proves it in the browser.'] },
  switchyard: { accent: c.green, art: artSwitchyard,
    lines: ['A subscription-aware router that sends each', 'coding task to a capable, cheaper model.'] },
  'liquid-glass-react': { accent: c.blue, art: artGlass,
    lines: ['Apple-style glass that bends what is', 'behind it. No WebGL.'] },
  'wearable5.0': { accent: c.cyan, art: artWearable,
    lines: ['A reverse-engineered protocol library for', 'the WHOOP 5.0 / MG band.'] },
  'ESP32-BlueJammer': { accent: c.green, art: artBoard,
    lines: ['Open-hardware 2.4 GHz carrier board with', 'KiCad, Gerbers, BOM/CPL and a printable case.'] },
  'performance-engineering': { accent: c.purple, art: artPerformance,
    lines: ['Skills that make coding agents measure', 'a bottleneck before and after the fix.'] },
  'pstack-for-codex': { accent: c.cyan, art: artPstack,
    lines: ['Investigate, implement, review and verify', 'workflows for OpenAI Codex.'] },
  AIRL: { accent: c.purple, art: artAirl,
    lines: ['A draft licence: sell software freely, but', 'share the model if you train on the code.'] },
  'riemann-xi-zero-detection': { accent: c.blue, art: () => artPaper(false),
    lines: ['Exact zero-detection theorems for the', 'Riemann xi function. A preprint.'] },
  'fhe-quadratic-ckks': { accent: c.green, art: artPaper,
    lines: ['A compiler pass for cheaper encrypted', 'inference, with proofs checked in Lean.'] },
};

// Shown in Research. Skipped automatically when the repo is also pinned.
const research = [
  ['fhe-quadratic-ckks', 'Quadratic scores for CKKS', 'makes encrypted inference cheaper without changing the score. The proofs are checked in Lean.', 'https://doi.org/10.5281/zenodo.23474352', 'Paper and data'],
  ['riemann-xi-zero-detection', 'Zero detection for the Riemann xi function', 'is a preprint with reproducible certificates.', 'https://doi.org/10.5281/zenodo.23295277', 'Paper'],
];

// -------------------------------------------------- data

const query = `query($login: String!) {
  user(login: $login) {
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes { ... on Repository {
        name url description stargazerCount
        primaryLanguage { name } latestRelease { tagName }
      } }
    }
    contributionsCollection {
      totalPullRequestContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false,
                 orderBy: { field: STARGAZERS, direction: DESC }) {
      totalCount
      nodes { name url stargazerCount primaryLanguage { name } latestRelease { tagName publishedAt url } }
    }
  }
}`;

function fetchUser() {
  const out = execFileSync('gh', ['api', 'graphql', '-f', `query=${query}`, '-F', `login=${login}`], { encoding: 'utf8' });
  const { data, errors } = JSON.parse(out);
  if (errors?.length || !data?.user) throw new Error(`GitHub query failed: ${JSON.stringify(errors)}`);
  return data.user;
}

// -------------------------------------------------- svg helpers

const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const num = (n) => n.toLocaleString('en-US');
const text = (x, y, value, { size = 13, fill = c.text, font = sans, weight = 400, anchor = 'start' } = {}) =>
  `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${esc(value)}</text>`;
const rect = (x, y, w, h, fill, rx = 0, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
const path = (d, stroke, width = 2, extra = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

function panel(w, h, title, body, head = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<defs><clipPath id="panel"><rect width="${w}" height="${h}" rx="10"/></clipPath></defs>
${head}
<g clip-path="url(#panel)">${rect(0, 0, w, h, c.bg)}
${body}</g>
${rect(0.5, 0.5, w - 1, h - 1, 'none', 9.5, `stroke="${c.line}"`)}
</svg>
`;
}

function wrap(value, limit = 44) {
  const lines = []; let cur = '';
  for (const word of String(value || '').split(/\s+/).filter(Boolean)) {
    if (`${cur} ${word}`.trim().length > limit) { if (cur) lines.push(cur.trim()); cur = word; } else cur += ` ${word}`;
  }
  if (cur.trim()) lines.push(cur.trim());
  if (lines.length > 2) { lines.length = 2; lines[1] = `${lines[1].replace(/[.,;:]?$/, '')}…`; }
  while (lines.length < 2) lines.push('');
  return lines;
}

// -------------------------------------------------- header

// The portrait is coloured like source code: each band of character density
// gets one palette colour and is drawn as its own layer.
const bands = [
  { chars: '.,:;', fill: c.dim },
  { chars: 'irs', fill: c.blue },
  { chars: 'XA25', fill: c.purple },
  { chars: '3hMH', fill: c.cyan },
  { chars: 'GS#9B&@', fill: c.text },
];

function portrait(x, y, fontSize, leading) {
  const rows = readFileSync(join(root, 'scripts/portrait.txt'), 'utf8').trimEnd().split('\n');
  return bands.map(({ chars, fill }, i) => {
    const lines = rows.map((row, r) => {
      const kept = [...row].map((ch) => (chars.includes(ch) ? ch : ' ')).join('').trimEnd();
      return kept ? `<text x="${x}" y="${(y + r * leading).toFixed(1)}" xml:space="preserve">${esc(kept)}</text>` : '';
    }).join('');
    return `<g class="band" style="animation-delay:${(i * 0.22).toFixed(2)}s" fill="${fill}" font-family="${mono}" font-size="${fontSize}">${lines}</g>`;
  }).join('\n');
}

const headerStyle = `<style>
.band{animation:resolve .7s ease-out both}
@keyframes resolve{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.band{animation:none}}
</style>`;
const headerTitle = 'Leonard van Hemert. AI engineer, software developer, open source.';
const role = 'AI Engineer · Software Developer · Open Source';

function header() {
  const x = 438;
  return panel(860, 368, headerTitle, [
    rect(0, 0, 410, 368, c.deep),
    portrait(15, 25, 8.6, 8.2),
    text(x, 138, 'Leonard', { size: 54, font: mono, weight: 700 }),
    text(x, 196, 'van Hemert', { size: 54, font: mono, weight: 700, fill: c.blue }),
    text(x, 244, role, { size: 14, font: mono, fill: c.purple }),
    text(x, 286, 'I build tools that make coding agents', { size: 16, fill: c.soft }),
    text(x, 309, 'prove their work.', { size: 16, fill: c.soft }),
  ].join('\n'), headerStyle);
}

function headerMobile() {
  return panel(420, 540, headerTitle, [
    rect(0, 0, 420, 366, c.deep),
    portrait(19, 25, 8.6, 8.2),
    text(24, 420, 'Leonard', { size: 42, font: mono, weight: 700 }),
    text(24, 464, 'van Hemert', { size: 42, font: mono, weight: 700, fill: c.blue }),
    text(24, 506, role, { size: 13, font: mono, fill: c.purple }),
  ].join('\n'), headerStyle);
}

// -------------------------------------------------- project art (420 x 112)

function artArrakit() {
  const box = (x, stroke) => rect(x, 24, 118, 64, c.bg, 6, `stroke="${stroke}" stroke-width="1.5"`)
    + rect(x + 14, 40, 52, 5, stroke, 2.5) + rect(x + 14, 53, 84, 5, c.line, 2.5) + rect(x + 14, 66, 68, 5, c.line, 2.5);
  return box(48, c.cyan) + box(254, c.blue)
    + path('M210 14V98', c.dim, 2, 'stroke-dasharray="1 7"')
    + path('M170 56H198', c.purple) + path('M204 50l12 12m0-12l-12 12', c.purple, 2.5)
    + path('M344 76l6 6 11-13', c.green, 3);
}

function artSwitchyard() {
  // One task enters; the router sends it to one of several models.
  const nodes = [[348, 30, c.dim], [348, 56, c.green], [348, 82, c.dim]];
  return rect(40, 44, 26, 24, c.bg, 5, `stroke="${c.soft}" stroke-width="1.5"`)
    + path('M66 56H150', c.soft, 2)
    + `<path d="M150 36h44a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8h-44a8 8 0 0 1-8-8V44a8 8 0 0 1 8-8z" fill="${c.bg}" stroke="${c.green}" stroke-width="1.5"/>`
    + path('M158 52h28M158 60h20', c.green, 2)
    + nodes.map(([x, y, col], i) => path(`M202 56C250 56 250 ${y} ${x - 14} ${y}`, i === 1 ? c.green : c.line, i === 1 ? 2.5 : 1.5)).join('')
    + nodes.map(([x, y, col]) => `<circle cx="${x}" cy="${y}" r="7" fill="${col}"/>`).join('');
}

function artGlass() {
  const cx = 210, cy = 56, r = 42;
  let out = '';
  for (let x = 40; x <= 380; x += 17) {
    const d = Math.abs(x - cx);
    if (d >= r) { out += path(`M${x} 0V112`, c.line, 2); continue; }
    const half = Math.sqrt(r * r - d * d);
    const inner = cx + (x - cx) * 0.52;
    out += path(`M${x} 0V${(cy - half).toFixed(1)}M${x} ${(cy + half).toFixed(1)}V112`, c.line, 2)
      + path(`M${x} ${(cy - half).toFixed(1)}Q${inner} ${cy} ${x} ${(cy + half).toFixed(1)}`, c.cyan, 2.5);
  }
  return out + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c.blue}" fill-opacity=".12" stroke="${c.blue}" stroke-width="2"/>`
    + path('M181 38A34 34 0 0 1 200 24', c.text, 3);
}

function artWearable() {
  // A pulse, decoded into bytes.
  let bytes = '';
  for (let i = 0; i < 24; i += 1) {
    bytes += rect(250 + (i % 8) * 16, 30 + Math.floor(i / 8) * 19, 12, 14, [c.cyan, c.line, c.blue, c.line, c.line, c.green, c.line][(i * 5) % 7], 2);
  }
  return path('M40 56H92l10-14 12 14h14l12-36 16 66 12-30h52', c.cyan, 2.5) + bytes;
}

function artBoard() {
  // A two-layer carrier board: two module footprints, traces and pads.
  const mod = (x, stroke) => rect(x, 30, 72, 52, c.bg, 4, `stroke="${stroke}" stroke-width="1.5"`)
    + [0, 1, 2, 3, 4, 5].map((k) => rect(x + 6 + k * 11, 24, 5, 8, stroke, 1.5)).join('')
    + text(x + 36, 60, '◎', { size: 16, fill: stroke, anchor: 'middle' });
  let traces = '';
  for (let k = 0; k < 4; k += 1) traces += path(`M120 ${40 + k * 10}H196`, c.green, 1.5, 'stroke-opacity=".55"');
  const pads = [[300, 40], [328, 40], [356, 40], [300, 72], [328, 72], [356, 72]]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${c.bg}" stroke="${c.cyan}" stroke-width="1.5"/>`).join('');
  return rect(28, 16, 364, 80, 'none', 6, `stroke="${c.line}" stroke-width="1.5"`)
    + mod(40, c.cyan) + mod(200, c.green) + traces + pads;
}

function artPerformance() {
  const row = (y, parts) => { let x = 48; return parts.map(([w, f]) => { const s = rect(x, y, w, 16, f, 3); x += w + 3; return s; }).join(''); };
  return row(28, [[46, c.blue], [196, c.purple], [72, c.cyan]]) + row(68, [[30, c.blue], [12, c.purple], [16, c.cyan]])
    + path('M112 62V98', c.green, 2) + path('M368 22V98', c.dim, 2, 'stroke-dasharray="1 7"')
    + path('M358 80H128', c.green, 1.5) + path('M136 73l-9 7 9 7', c.green);
}

function artPstack() {
  // Four workflow stages; the last is verified.
  const palette = [c.dim, c.blue, c.purple, c.green];
  return palette.map((col, i) => rect(70, 22 + i * 19, 220, 14, col, 3, `fill-opacity="${i === 3 ? 1 : 0.5}"`)).join('')
    + path('M300 85l7 7 13-16', c.green, 3)
    + path('M48 29h8M48 48h8M48 67h8M48 86h8', c.dim, 2);
}

function artAirl() {
  return rect(70, 32, 76, 48, c.bg, 6, `stroke="${c.blue}" stroke-width="1.5"`)
    + path('M96 48l-9 8 9 8M120 48l9 8-9 8', c.blue)
    + path('M166 44C196 26 226 26 252 42', c.purple) + path('M243 33l10 9-13 3', c.purple)
    + path('M252 70C226 88 196 88 166 70', c.green) + path('M175 79l-10-9 13-3', c.green)
    + [[286, 40], [286, 72], [318, 28], [318, 56], [318, 84], [350, 56]].map(([x, y], i, a) =>
      (i < 2 ? a.slice(2, 5).map(([p, q]) => path(`M${x} ${y}L${p} ${q}`, c.line, 1.5)).join('')
        : i < 5 ? path(`M${x} ${y}L350 56`, c.line, 1.5) : '')).join('')
    + [[286, 40], [286, 72], [318, 28], [318, 56], [318, 84], [350, 56]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${c.purple}"/>`).join('');
}

function artPaper(verified = true) {
  // A manuscript page; the check mark is only for fully machine-checked proofs.
  const page = rect(150, 18, 120, 80, c.bg, 4, `stroke="${c.soft}" stroke-width="1.5"`);
  let lines = '';
  const w = [60, 92, 74, 88, 50];
  for (let i = 0; i < 5; i += 1) lines += rect(164, 32 + i * 13, w[i], 4, i === 0 ? c.blue : c.line, 2);
  const mark = `<circle cx="150" cy="86" r="15" fill="${c.bg}" stroke="${c.green}" stroke-width="2"/>`
    + path('M143 86l5 5 9-11', c.green, 2.5);
  return page + lines + (verified ? mark : '')
    + path('M286 40h8M286 56h8M286 72h8', c.dim, 2);
}

function artDefault(accent) {
  // Fallback glyph for a pinned repo without curated art.
  return `<path d="M168 40l-22 16 22 16M252 40l22 16-22 16" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
    + path('M196 80l28-48', accent, 3)
    + [40, 56, 72].map((y) => rect(300, y - 4, 80, 8, c.line, 3)).join('');
}

// -------------------------------------------------- cards

function projectCard(repo) {
  const meta = registry[repo.name] || {};
  const accent = meta.accent || c.blue;
  const lines = meta.lines || wrap(repo.description || 'No description provided.');
  const art = meta.art ? meta.art() : artDefault(accent);
  const bits = [repo.primaryLanguage?.name, repo.stargazerCount > 1 ? `★ ${num(repo.stargazerCount)}` : null, repo.latestRelease?.tagName].filter(Boolean);
  const title = repo.name === 'ESP32-BlueJammer' ? 'ESP32-BlueJammer' : (meta.title || repo.name);
  return panel(420, 230, `${title}. ${lines.join(' ')}`, [
    rect(0, 0, 420, 112, c.deep), art,
    text(24, 145, title, { size: 18, font: mono, weight: 700, fill: accent }),
    text(24, 170, lines[0], { size: 14 }), text(24, 189, lines[1], { size: 14 }),
    text(24, 215, bits.join('\u00a0\u00a0\u00a0'), { size: 12, font: mono, fill: c.soft }),
  ].join('\n'));
}

function statistics(user) {
  const repos = user.repositories.nodes;
  const rows = [
    ['Contributions, last 12 months', user.contributionsCollection.contributionCalendar.totalContributions, c.blue],
    ['Pull requests, last 12 months', user.contributionsCollection.totalPullRequestContributions, c.purple],
    ['Public repositories, without forks', user.repositories.totalCount, c.cyan],
    ['Repositories with a release', repos.filter((r) => r.latestRelease).length, c.green],
    ['Stars', repos.reduce((n, r) => n + r.stargazerCount, 0), c.text],
  ];
  return panel(420, 220, `GitHub statistics. ${rows.map(([l, v]) => `${l}: ${num(v)}`).join('. ')}`, [
    text(24, 38, 'Statistics', { size: 16, font: mono, weight: 700 }),
    ...rows.map(([label, value, fill], i) => text(24, 74 + i * 30, label, { size: 14, fill: c.soft })
      + text(396, 74 + i * 30, num(value), { size: 16, font: mono, weight: 700, fill, anchor: 'end' })),
  ].join('\n'));
}

function languages(user) {
  const counts = new Map();
  for (const { primaryLanguage: l } of user.repositories.nodes) if (l) counts.set(l.name, (counts.get(l.name) || 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);
  const fills = [c.blue, c.purple, c.cyan, c.green, c.text];
  return panel(420, 220, `Main language by number of repositories. ${top.map(([n, v]) => `${n}: ${v}`).join(', ')}`, [
    text(24, 38, 'Languages', { size: 16, font: mono, weight: 700 }),
    text(396, 38, 'repositories', { size: 12, fill: c.soft, anchor: 'end' }),
    ...top.map(([name, value], i) => {
      const y = 74 + i * 30;
      return text(24, y, name, { size: 14, fill: c.soft }) + rect(150, y - 10, 200, 10, c.deep, 3)
        + rect(150, y - 10, Math.max(4, (200 * value) / top[0][1]).toFixed(1), 10, fills[i], 3)
        + text(396, y, value, { size: 14, font: mono, weight: 700, anchor: 'end' });
    }),
  ].join('\n'));
}

function streak(days) {
  let longest = 0, run = 0;
  for (const d of days) { run = d.contributionCount ? run + 1 : 0; longest = Math.max(longest, run); }
  let i = days.length - 1, current = 0;
  if (!days[i].contributionCount) i -= 1;
  for (; i >= 0 && days[i].contributionCount; i -= 1) current += 1;
  const active = days.filter((d) => d.contributionCount).length;
  const recent = days.slice(-28);
  const max = Math.max(1, ...recent.map((d) => d.contributionCount));
  const cols = [['Current streak', current, c.green], ['Longest this year', longest, c.cyan], ['Active days', active, c.purple]];
  return panel(420, 150, `Contribution streak. ${cols.map(([l, v]) => `${l}: ${v} days`).join('. ')}`, [
    ...cols.map(([label, value, fill], k) => text(80 + k * 130, 52, value, { size: 30, font: mono, weight: 700, fill, anchor: 'middle' })
      + text(80 + k * 130, 75, label, { size: 13, fill: c.soft, anchor: 'middle' })),
    ...recent.map((d, k) => rect(24 + k * 13.4, 104, 10, 22, d.contributionCount ? c.green : c.line, 2,
      `fill-opacity="${d.contributionCount ? (0.35 + 0.65 * Math.sqrt(d.contributionCount / max)).toFixed(2) : 1}"`)),
  ].join('\n'));
}

function activity(allWeeks, w, count) {
  const weeks = allWeeks.slice(-count).map(({ contributionDays: d }) => ({ date: d[0].date, total: d.reduce((n, x) => n + x.contributionCount, 0) }));
  const max = Math.max(1, ...weeks.map((x) => x.total));
  const left = 24, base = 178, height = 104, step = (w - 48) / weeks.length;
  const peak = weeks.findIndex((x) => x.total === max);
  let lastLabel = -100, month = weeks[0].date.slice(0, 7);
  const body = weeks.map((x, i) => {
    const px = left + i * step, h = x.total ? Math.max(3, (height * x.total) / max) : 1.5;
    let out = rect(px.toFixed(1), (base - h).toFixed(1), (step - 3).toFixed(1), h.toFixed(1), i === peak ? c.cyan : x.total ? c.blue : c.line, 2);
    if (x.date.slice(0, 7) !== month) {
      month = x.date.slice(0, 7);
      if (px - lastLabel > 44 && px < w - 48) {
        out += text(px.toFixed(1), 201, new Date(`${x.date}T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }), { size: 12, fill: c.soft });
        lastLabel = px;
      }
    }
    return out;
  });
  const px = left + peak * step + (step - 3) / 2;
  const anchor = px < 60 ? 'start' : px > w - 60 ? 'end' : 'middle';
  return panel(w, 220, `Contributions per week over the last ${weeks.length} weeks. Busiest week: ${max}.`, [
    text(24, 38, 'Contributions per week', { size: 16, font: mono, weight: 700 }), ...body,
    text(px.toFixed(1), base - height - 8, max, { size: 13, font: mono, weight: 700, fill: c.cyan, anchor }),
  ].join('\n'));
}

// -------------------------------------------------- readme sections

function releases(repos) {
  const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return ['| Project | Version | Released |', '|:--|:--|:--|',
    ...repos.filter((r) => r.latestRelease)
      .sort((a, b) => b.latestRelease.publishedAt.localeCompare(a.latestRelease.publishedAt)).slice(0, 5)
      .map((r) => `| [${r.name}](${r.url}) | [${r.latestRelease.tagName.replaceAll('|', '\\|')}](${r.latestRelease.url}) | ${day(r.latestRelease.publishedAt)} |`),
  ].join('\n');
}

function researchList(pinnedNames) {
  const items = research.filter(([name]) => !pinnedNames.has(name));
  if (!items.length) return '';
  const url = (name) => `https://github.com/${login}/${name}`;
  return `## Research\n\n${items.map(([name, title, tail, doi, label]) =>
    `- [**${title}**](${url(name)}) ${tail} [${label}](${doi})`).join('\n')}\n`;
}

// -------------------------------------------------- build

const user = fetchUser();
const { weeks } = user.contributionsCollection.contributionCalendar;
const pinned = user.pinnedItems.nodes.filter(Boolean);
if (!pinned.length) throw new Error('No pinned repositories found; pin repositories on the GitHub profile.');
const pinnedNames = new Set(pinned.map((r) => r.name));

const files = {
  'assets/header.svg': header(),
  'assets/header-mobile.svg': headerMobile(),
  'assets/statistics.svg': statistics(user),
  'assets/languages.svg': languages(user),
  'assets/streak.svg': streak(weeks.flatMap((w) => w.contributionDays)),
  'assets/activity.svg': activity(weeks, 860, 53),
  'assets/activity-mobile.svg': activity(weeks, 420, 26),
};
const cards = pinned.map((repo) => {
  const file = `assets/project-${repo.name.toLowerCase()}.svg`;
  files[file] = projectCard(repo);
  const title = registry[repo.name]?.title || repo.name;
  const lines = registry[repo.name]?.lines || wrap(repo.description || '');
  return `<a href="${repo.url}"><img src="./${file}" width="410" alt="${esc(`${title}: ${lines.join(' ')}`)}"></a>`;
});

const slots = {
  PROJECTS: cards.join('\n'),
  RESEARCH: researchList(pinnedNames),
  RELEASES: releases(user.repositories.nodes),
};
files['README.md'] = readFileSync(join(root, 'README.template.md'), 'utf8')
  .replace(/\{\{(\w+)\}\}/g, (_, key) => { if (!(key in slots)) throw new Error(`Unknown slot: ${key}`); return slots[key]; })
  .replace(/\n{3,}/g, '\n\n');

// Render everything before writing, so a failed run changes nothing on disk.
mkdirSync(join(root, 'assets'), { recursive: true });
for (const [name, content] of Object.entries(files)) writeFileSync(join(root, name), content);
// Drop project cards for repositories that are no longer pinned.
const keep = new Set(Object.keys(files).map((f) => f.replace('assets/', '')));
for (const name of readdirSync(join(root, 'assets'))) {
  if (name.startsWith('project-') && !keep.has(name)) rmSync(join(root, 'assets', name));
}
console.log(`Wrote ${Object.keys(files).length} files; featured: ${pinned.map((r) => r.name).join(', ')}.`);
