#!/usr/bin/env node
// gen-onprem-versions.mjs: the self-hosted versions page,
// src/content/docs/onprem/reference/versions.md, from the public release list
// that Vulnesis/vdb-manager's "On-prem release" workflow publishes. The page
// quotes the list committed in scripts/onprem-releases.json and links to the
// live one.
//
//   node scripts/gen-onprem-versions.mjs            write the page from the committed list
//   node scripts/gen-onprem-versions.mjs --fetch    take the live list first
//   node scripts/gen-onprem-versions.mjs --check    exit 1 when the page is stale
//
// Until the first version is released there is no list and no page.
// .github/workflows/onprem-versions.yml runs --fetch once a day.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const LIVE_URL = 'https://vulnes.is/marketing/downloads/onprem-k3s/releases.json';
const LIST = fileURLToPath(new URL('./onprem-releases.json', import.meta.url));
const PAGE = fileURLToPath(new URL('../src/content/docs/onprem/reference/versions.md', import.meta.url));

const VERSION = /^\d+\.\d+\.\d+$/;
const COMMIT = /^[0-9a-f]{40}$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const code = (s) => `\`${s}\``;

/** The list is data from the network that ends up in a page: accept only the known shape. */
export function validate(list) {
  const fail = (m) => { throw new Error(`releases.json: ${m}`); };
  if (list?.schemaVersion !== 1) fail('unknown schema version');
  if (!Array.isArray(list.releases) || !list.releases.length) fail('no releases');
  const seen = new Set();
  for (const r of list.releases) {
    if (!VERSION.test(r.version) || seen.has(r.version)) fail(`bad or repeated version ${r.version}`);
    seen.add(r.version);
    if (!DATE.test(r.date) || (r.removed && !DATE.test(r.removed))) fail(`${r.version}: bad date`);
    for (const c of [r.vdbApi?.commit, r.notify?.commit, r.processors?.commit, r.onpremK3sCommit]) if (!COMMIT.test(c)) fail(`${r.version}: bad commit`);
    for (const d of [r.vdbApi.digest, r.notify.digest]) if (!DIGEST.test(d)) fail(`${r.version}: bad digest`);
    if (!Number.isInteger(r.processors.images)) fail(`${r.version}: bad image count`);
  }
  for (const [name, v] of Object.entries(list.channels ?? {})) {
    if (!/^(latest|stable|\d+\.\d+)$/.test(name)) fail(`unknown name ${name}`);
    if (!list.releases.some((r) => r.version === v && !r.removed)) fail(`${name} names ${v}, which is not available`);
  }
  if (!list.channels?.latest) fail('no latest');
  return list;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function day(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function page(list) {
  const { channels, releases } = validate(list);
  const get = (v) => releases.find((r) => r.version === v);
  const latest = get(channels.latest);
  const minor = Object.keys(channels).find((n) => /^\d/.test(n));
  const named = new Set(Object.values(channels));
  const updated = releases.flatMap((r) => [r.date, r.removed ?? '']).sort().at(-1);
  const rows = [
    [code('latest'), 'the newest version', latest],
    minor && [code(minor), `the newest ${minor} version`, get(channels[minor])],
    [code(latest.version), 'this exact version', latest],
    channels.stable && [code('stable'), 'the newest version of the previous major', get(channels.stable)],
    channels.stable && [code(channels.stable), 'this exact version', get(channels.stable)],
  ].filter(Boolean);
  const kept = releases.filter((r) => named.has(r.version));
  return [
    '---',
    'title: "Versions"',
    'description: "The self-hosted versions you can install, what each contains, the settings that select one, and how long a version stays available."',
    'order: 2',
    `sources: ["releases.json@${latest.version}"]`,
    `checked: ["vdb-manager@${latest.processors.commit.slice(0, 8)}", "onprem-k3s@${latest.onpremK3sCommit.slice(0, 7)}"]`,
    `updated: "${day(updated)}"`,
    'generated: true',
    '---',
    `A self-hosted version is one tested set: the VDB API, the processors, the notification service and the deployment repository. The current version is **${latest.version}**, released ${day(latest.date)}.`,
    '',
    '## Choose a version',
    '',
    '| Name | Follows | Now |',
    '|---|---|---|',
    ...rows.map(([n, what, r]) => `| ${n} | ${what} | ${r.version} |`),
    '',
    'An exact version never changes. The other names move when a version is released.' +
      (channels.stable ? '' : ' `stable` is the newest version of the previous major, and is published with the second major version.'),
    '',
    'Set all three to the same name:',
    '',
    '| NixOS option | Variable |',
    '|---|---|',
    '| `onprem.images.vdbApiTag` | `VDB_API_TAG` |',
    '| `onprem.images.processorsTag` | `PROCESSORS_TAG` |',
    '| `onprem.images.notifyTag` | `NOTIFY_TAG` |',
    '',
    'Settings: [Customisation](/onprem/administer/customisation/#images-and-registry). Credentials: [Images and releases](/onprem/install/images/).',
    '',
    '## What a version number means',
    '',
    '| Change | Means |',
    '|---|---|',
    '| Major | an upgrade step for you, such as a schema or settings change |',
    '| Minor | new features |',
    '| Patch | fixes |',
    '',
    '## Available versions',
    '',
    '| Version | Released | VDB API | Notify | Processors | onprem-k3s |',
    '|---|---|---|---|---|---|',
    ...kept.map((r) => `| ${r.version} | ${day(r.date)} | ${code(r.vdbApi.commit.slice(0, 12))} | ${code(r.notify.commit.slice(0, 12))} | ${code(r.processors.commit.slice(0, 12))}, ${r.processors.images} images | ${code(r.onpremK3sCommit.slice(0, 12))} |`),
    '',
    'Each part is shown by its commit. Digests, to verify a pull:',
    '',
    '| Image | Digest |',
    '|---|---|',
    ...kept.flatMap((r) => [`| ${code(`vdb-api:${r.version}`)} | ${code(r.vdbApi.digest)} |`, `| ${code(`notify:${r.version}`)} | ${code(r.notify.digest)} |`]),
    '',
    '## How long a version stays',
    '',
    'The newest version of the current major and the newest version of the previous major stay available. Every other version is withdrawn as soon as a newer one replaces it, without a grace period. For example, when 2.5.0 is released, 2.4 and every 2.4 version are withdrawn: an install pinned to one of them must move to a newer version, or pull from its own mirror. To mirror the images, see [Access](/onprem/get-started/access/#pulling-the-images).',
    '',
    `Current at ${latest.version}. The live list is [releases.json](${LIVE_URL}).`,
    '',
  ].join('\n');
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--fetch')) {
    const res = await fetch(LIVE_URL, { headers: { 'cache-control': 'no-cache' } });
    if (res.status === 404 && !existsSync(LIST)) return console.log('no version has been released yet');
    if (!res.ok) throw new Error(`releases.json: HTTP ${res.status}`);
    const list = validate(await res.json());
    writeFileSync(LIST, JSON.stringify(list, null, 2) + '\n');
  }
  if (!existsSync(LIST)) return console.log('no version has been released yet');
  const text = page(JSON.parse(readFileSync(LIST, 'utf8')));
  const old = existsSync(PAGE) ? readFileSync(PAGE, 'utf8') : '';
  if (args.includes('--check')) {
    if (old !== text) { console.error('onprem/reference/versions.md is stale: run node scripts/gen-onprem-versions.mjs'); process.exit(1); }
    return;
  }
  if (old !== text) writeFileSync(PAGE, text);
  console.log(old === text ? 'versions page unchanged' : 'versions page written');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
