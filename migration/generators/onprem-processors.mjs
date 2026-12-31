#!/usr/bin/env node
// onprem-processors.mjs: the parts of the self-hosted docs that come from
// vdb-manager's published processors.json. That file changes with every
// vdb-manager commit, so the pages quote the commit pinned in
// onprem-processors.json and link to the live file for the current values.
//
// Writes, from the manifest:
//   - the "At a glance" table of each src/content/docs/onprem/processors/<task>.md,
//     between the processors-json markers (the prose around them is hand-written)
//   - the whole of src/content/docs/onprem/reference/processor-catalogue.md
//   - the run-load totals in src/content/docs/onprem/get-started/hardware.md,
//     between the same markers
//
//   node migration/generators/onprem-processors.mjs                    pinned commit, fetched
//   node migration/generators/onprem-processors.mjs --manifest FILE    a local processors.json
//   node migration/generators/onprem-processors.mjs --check            exit 1 when a page would change
//
// To move to a newer manifest, set "commit" in onprem-processors.json to a
// vdb-manager commit whose processors.json is published, run this, and commit
// the pages with the pin.

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const DOCS = join(ROOT, 'src/content/docs/onprem');
const PIN = JSON.parse(readFileSync(new URL('./onprem-processors.json', import.meta.url), 'utf8'));
export const MANIFEST_BASE = 'https://vulnes.is/marketing/downloads/onprem-k3s/processors';
export const LIVE_URL = `${MANIFEST_BASE}/main.json`;
const START = '<!-- processors-json:generated -->';
const END = '<!-- /processors-json:generated -->';

// ── cron ─────────────────────────────────────────────────────────────────────
const DOW = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function field(spec, min, max, names = {}) {
  const out = new Set();
  for (const part of spec.split(',')) {
    const [range, stepS] = part.split('/');
    const step = stepS ? Number(stepS) : 1;
    let lo, hi;
    if (range === '*') { lo = min; hi = max; }
    else if (range.includes('-')) { [lo, hi] = range.split('-').map((v) => names[v] ?? Number(v)); }
    else { lo = names[range] ?? Number(range); hi = stepS ? max : lo; }
    for (let v = lo; v <= hi; v += step) out.add(v === 7 && max === 6 ? 0 : v);
  }
  return [...out].sort((a, b) => a - b);
}

export function parseCron(expr) {
  const [m, h, dom, mon, dow] = expr.trim().split(/\s+/);
  return { m: field(m, 0, 59), h: field(h, 0, 23), dom, mon, dow: field(dow, 0, 6, DOW) };
}

// Minutes of a week (0 = Sunday 00:00 UTC) at which a schedule starts a run.
export function weekStarts(expr) {
  const c = parseCron(expr);
  const out = [];
  for (const d of c.dow) for (const h of c.h) for (const m of c.m) out.push(d * 1440 + h * 60 + m);
  return out.sort((a, b) => a - b);
}

const pad = (n) => String(n).padStart(2, '0');
export function cronWords(expr) {
  const [m, h, , , dow] = expr.trim().split(/\s+/);
  const c = parseCron(expr);
  const days = dow === '*' ? null : c.dow.map((d) => DAY_NAMES[d]).join(', ');
  const on = days ? ` on ${days}` : '';
  if (h === '*' && /^(\*|0)\/\d+$/.test(m)) return `every ${m.split('/')[1]} minutes`;
  if (h === '*' && /^\d+$/.test(m)) return `hourly at :${pad(Number(m))}${on}`;
  if (/^(\*|\d+)\/\d+$/.test(h) && /^\d+$/.test(m)) {
    return `every ${h.split('/')[1]} hours from ${pad(c.h[0])}:${pad(Number(m))}${on}`;
  }
  if (c.h.length === 1 && c.m.length === 1) return `${days ? `weekly${on}` : 'daily'} at ${pad(c.h[0])}:${pad(c.m[0])}`;
  return expr;
}

// ── manifest ─────────────────────────────────────────────────────────────────
const TYPES = ['json', 'git', 'rss', 'fetch', 'csaf', 'cvrf', 'csv', 'gsheet', 'snort'];
export function acquisition(name) {
  const t = name.replace(/-processor$/, '').split('-').reverse().find((p) => TYPES.includes(p));
  return t ?? 'derived (reads the database)';
}
const AI_KEYS = /^(AI_GATEWAY_TOKEN|CF_AIG_TOKEN|SYSTEMONE_API_KEY|EMBED_API_KEY|TYPESAFE_API_KEY|AI_MODELS_API_KEY_)/;
const hardStop = (t) => Math.max(t.expectedMinutes * 4, 60);
const mem = (mib) => (mib >= 1024 && mib % 1024 === 0 ? `${mib / 1024} GiB` : `${mib} MiB`);
const cpu = (m) => `${m / 1000} vCPU`;
const code = (s) => `\`${s}\``;

function credentials(t) {
  const req = t.secrets.filter((s) => !s.optional).map((s) => s.key);
  const opt = t.secrets.filter((s) => s.optional && !AI_KEYS.test(s.key)).map((s) => s.key);
  const aiKeys = t.secrets.filter((s) => AI_KEYS.test(s.key)).map((s) => s.key);
  const aiSettings = (t.platformEnv ?? []).filter((k) => /^(AI_GATEWAY_|EMBED_|SYSTEMONE_|TYPESAFE_|JEV_)/.test(k));
  return { req, opt, aiKeys, aiSettings };
}

function glance(t, commit) {
  const { req, opt, aiKeys, aiSettings } = credentials(t);
  const has = (re) => aiSettings.some((k) => re.test(k)) || aiKeys.some((k) => re.test(k));
  const parts = [has(/^AI_GATEWAY_/) && 'LLM gateway', has(/^(SYSTEMONE_|TYPESAFE_|JEV_)/) && 'decision model', has(/^EMBED_/) && 'embeddings'].filter(Boolean);
  const ai = parts.length ? `receives the ${parts.join(', ')} settings and keys, all optional; see [AI](/onprem/components/ai/)` : 'not used';
  const rows = [
    ['Task', code(t.name)],
    ['Image', `${code(`go-processors:${t.name}-<commit>`)} from your registry`],
    ['Acquisition', acquisition(t.name)],
    ['Published schedule', `${code(t.schedule)} UTC, ${cronWords(t.schedule)}`],
    ['CPU and memory', `${cpu(t.cpuMillis)}, ${mem(t.memoryMiB)} (request and limit)`],
    ['Run time', `about ${t.expectedMinutes} min expected; stopped after ${hardStop(t)} min`],
    ['Required credentials', req.length ? req.map(code).join(', ') : 'none'],
    ['Optional credentials', opt.map(code).join(', ') || 'none'],
    ['AI', ai],
    ['Runs as', t.runAsRoot ? 'root (uid 0)' : 'uid 65532, non-root'],
  ];
  return [
    '| | |',
    '|---|---|',
    ...rows.map(([k, v]) => `| ${k} | ${v} |`),
    '',
    `Current at vdb-manager ${code(commit.slice(0, 12))}. The values change with each release: read the task's entry in the live [processors.json](${LIVE_URL}) for the current ones.`,
  ].join('\n');
}

// ── pages ────────────────────────────────────────────────────────────────────
// The few scalar front matter keys the catalogue reads. The CI job that runs
// this has no node_modules, so no YAML library.
export function frontMatter(text) {
  const out = {};
  for (const line of text.match(/^---\n([\s\S]*?)\n---/)[1].split('\n')) {
    const m = line.match(/^(title|group|order|recommendedSchedule|rawEndpoint): (.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if (/^".*"$/.test(v)) v = JSON.parse(v);
    else if (/^'.*'$/.test(v)) v = v.slice(1, -1).replace(/''/g, "'");
    out[m[1]] = m[1] === 'order' ? Number(v) : v;
  }
  return out;
}

function replaceBlock(text, body, file) {
  const a = text.indexOf(START), b = text.indexOf(END);
  if (a < 0 || b < a) throw new Error(`${file}: no ${START} ... ${END} block`);
  return `${text.slice(0, a + START.length)}\n${body}\n${text.slice(b)}`;
}

function loadSimulation(tasks) {
  const WEEK = 7 * 1440;
  const cpuAt = new Float64Array(WEEK), memAt = new Float64Array(WEEK);
  let cpuMinutes = 0, runs = 0;
  for (const t of tasks) {
    // A task never overlaps itself (the next start waits), so a run lasts at
    // most until its next start.
    const starts = weekStarts(t.schedule);
    starts.forEach((s, k) => {
      const gap = ((starts[(k + 1) % starts.length] - s + WEEK) % WEEK) || WEEK;
      const d = Math.min(t.expectedMinutes, gap);
      runs++;
      cpuMinutes += (t.cpuMillis / 1000) * d;
      for (let i = 0; i < d; i++) {
        cpuAt[(s + i) % WEEK] += t.cpuMillis / 1000;
        memAt[(s + i) % WEEK] += t.memoryMiB;
      }
    });
  }
  let peakCpu = 0, peakMem = 0, peakAt = 0;
  for (let i = 0; i < WEEK; i++) {
    if (cpuAt[i] > peakCpu) { peakCpu = cpuAt[i]; peakAt = i; }
    if (memAt[i] > peakMem) peakMem = memAt[i];
  }
  const sorted = [...cpuAt].sort((a, b) => a - b);
  return {
    runsPerDay: runs / 7, cpuHoursPerDay: cpuMinutes / 60 / 7, peakCpu, peakMem,
    p95Cpu: sorted[Math.floor(WEEK * 0.95)],
    peakWhen: `${DAY_NAMES[Math.floor(peakAt / 1440)]} ${pad(Math.floor((peakAt % 1440) / 60))}:${pad(peakAt % 60)} UTC`,
    largestCpu: Math.max(...tasks.map((t) => t.cpuMillis)) / 1000,
    largestMem: Math.max(...tasks.map((t) => t.memoryMiB)),
  };
}

function hardwareBlock(tasks, commit) {
  const l = loadSimulation(tasks);
  const r1 = (n) => (Math.round(n * 10) / 10).toString();
  return [
    `All ${tasks.length} enabled processors on their published schedules. These are upper bounds: they assume every run takes its full expected time, while most runs finish early because their source has not changed.`,
    '',
    '| Measure | Value |',
    '|---|---|',
    `| Runs per day | ${Math.round(l.runsPerDay)} |`,
    `| CPU time per day, at most | ${r1(l.cpuHoursPerDay)} vCPU-hours (${r1(l.cpuHoursPerDay / 24)} vCPU on average) |`,
    `| Peak concurrent CPU requests | ${r1(l.peakCpu)} vCPU (${l.peakWhen}) |`,
    `| CPU requests at the 95th percentile minute | ${r1(l.p95Cpu)} vCPU |`,
    `| Peak concurrent memory requests | ${r1(l.peakMem / 1024)} GiB |`,
    `| Largest single task | ${r1(l.largestCpu)} vCPU, ${mem(l.largestMem)} |`,
    '',
    `Current at vdb-manager ${code(commit.slice(0, 12))}; the live values are in [processors.json](${LIVE_URL}). A processor budget below the peak is safe: runs that do not fit wait for capacity, as long as the budget is at least the largest single task.`,
  ].join('\n');
}

function catalogue(tasks, commit, pages) {
  const byGroup = new Map();
  for (const t of tasks) {
    // scheduleOf: the same processor on a second schedule, documented on its page.
    const p = pages.get(t.name) ?? (t.scheduleOf && { ...pages.get(t.scheduleOf), recommendedSchedule: undefined });
    const g = p?.group ?? 'Not yet documented';
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push({ t, p });
  }
  const groups = [...byGroup.entries()].sort((a, b) => Math.min(...a[1].map((x) => x.p?.order ?? 1e9)) - Math.min(...b[1].map((x) => x.p?.order ?? 1e9)));
  const lines = [
    '---',
    'title: "Processor catalogue"',
    'nav: "Catalogue"',
    `description: "Every processor in processors.json, with its published and recommended schedule, CPU, memory, credentials and raw API endpoint."`,
    'order: 1',
    `sources: ["processors.json@${commit.slice(0, 8)}"]`,
    `checked: ["vdb-manager@${commit.slice(0, 8)}"]`,
    'generated: true',
    '---',
    `This catalogue lists the ${tasks.length} enabled processors in vdb-manager's processors.json at ${code(commit.slice(0, 12))}. Schedules are cron in UTC. Recommended schedules come from each processor's page, where the reasoning is given. The live list, with current images, schedules and resources, is [processors.json](${LIVE_URL}); a pinned deployment reads \`${MANIFEST_BASE}/<vdb-manager commit>.json\`.`,
    '',
    'Credentials are those a task cannot run without; a task missing one is applied suspended. Optional credentials and AI settings are on each page. A raw endpoint is the route that returns a source record as fetched; see [object store](/onprem/components/object-store/#raw-routes).',
  ];
  for (const [g, rows] of groups) {
    rows.sort((a, b) => (a.p?.order ?? 1e9) - (b.p?.order ?? 1e9) || a.t.name.localeCompare(b.t.name));
    lines.push('', `## ${g}`, '', '| Processor | Published | Recommended | CPU, memory | Minutes | Credentials | Raw endpoint |', '|---|---|---|---|---|---|---|');
    for (const { t, p } of rows) {
      const name = p?.title ? `[${p.title}](/onprem/processors/${t.scheduleOf ?? t.name}/)<br>${code(t.name)}` : code(t.name);
      const { req } = credentials(t);
      lines.push(`| ${name} | ${code(t.schedule)} | ${p?.recommendedSchedule ? code(p.recommendedSchedule) : 'as published'} | ${cpu(t.cpuMillis)}, ${mem(t.memoryMiB)} | ${t.expectedMinutes} | ${req.length ? req.map(code).join(', ') : 'none'} | ${p?.rawEndpoint ?? 'none'} |`);
    }
  }
  return lines.join('\n') + '\n';
}

async function loadManifest(args) {
  const i = args.indexOf('--manifest');
  if (i >= 0) return JSON.parse(readFileSync(args[i + 1], 'utf8'));
  const res = await fetch(`${MANIFEST_BASE}/${PIN.commit}.json`);
  if (!res.ok) throw new Error(`processors.json for ${PIN.commit}: HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const manifest = await loadManifest(args);
  const commit = manifest.source.commit;
  if (!args.includes('--manifest') && commit !== PIN.commit) throw new Error(`manifest is ${commit}, pin is ${PIN.commit}`);
  const tasks = manifest.tasks.filter((t) => t.enabled && !t.kms);
  const changed = [];
  const write = (file, text) => {
    const old = existsSync(file) ? readFileSync(file, 'utf8') : '';
    if (old === text) return;
    changed.push(file.slice(ROOT.length));
    if (!check) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); }
  };

  const pdir = join(DOCS, 'processors');
  const pages = new Map();
  for (const t of tasks) {
    const file = join(pdir, `${t.name}.md`);
    if (!existsSync(file)) continue;
    const text = readFileSync(file, 'utf8');
    pages.set(t.name, frontMatter(text));
    write(file, replaceBlock(text, glance(t, commit), file));
  }
  const known = new Set(tasks.map((t) => t.name));
  const stale = readdirSync(pdir).filter((f) => f.endsWith('.md') && !known.has(f.replace(/\.md$/, '')));
  const missing = tasks.filter((t) => !pages.has(t.scheduleOf ?? t.name)).map((t) => t.name);

  write(join(DOCS, 'reference/processor-catalogue.md'), catalogue(tasks, commit, pages));
  const hw = join(DOCS, 'get-started/hardware.md');
  write(hw, replaceBlock(readFileSync(hw, 'utf8'), hardwareBlock(tasks, commit), hw));

  if (missing.length) console.warn(`no page yet for ${missing.length} enabled processors: ${missing.join(' ')}`);
  if (stale.length) console.warn(`pages for processors no longer enabled: ${stale.join(' ')}`);
  if (check && changed.length) {
    console.error(`out of date (run without --check):\n  ${changed.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`${check ? 'checked' : 'wrote'} ${pages.size} processor pages, the catalogue and the hardware totals from vdb-manager ${commit.slice(0, 12)}${changed.length && !check ? ` (${changed.length} changed)` : ''}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
