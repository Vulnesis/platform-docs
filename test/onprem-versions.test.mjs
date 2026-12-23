import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { page, validate, day } from '../scripts/gen-onprem-versions.mjs';

const c = (n) => String(n).padStart(40, '0');
const d = (n) => `sha256:${String(n).padStart(64, '0')}`;
const rel = (version, date, n, extra = {}) => ({
  version, date, vdbApi: { commit: c(n), digest: d(n) }, notify: { commit: c(n + 1), digest: d(n + 1) },
  processors: { commit: c(n + 2), sha256: '0'.repeat(64), images: 160 }, onpremK3sCommit: c(n + 3), ...extra,
});
const one = { schemaVersion: 1, channels: { latest: '1.0.0', '1.0': '1.0.0' }, releases: [rel('1.0.0', '2027-01-04', 10)] };
const two = {
  schemaVersion: 1, channels: { latest: '2.4.1', 2.4: '2.4.1', stable: '1.9.3' },
  releases: [rel('2.4.1', '2027-06-01', 10), rel('2.4.0', '2027-05-01', 20, { removed: '2027-06-20' }), rel('1.9.3', '2027-03-01', 30)],
};

test('one major: no stable row, and the page says when there will be one', () => {
  const p = page(one);
  assert.match(p, /\| `latest` \| the newest version \| 1\.0\.0 \|/);
  assert.match(p, /\| `1\.0` \|/);
  assert.doesNotMatch(p, /\| `stable` \|/);
  assert.match(p, /published with the second major version/);
  assert.match(p, /when 2\.5\.0 is released, 2\.4 and every 2\.4 version are withdrawn/);
});

test('two majors: stable is listed and a withdrawn version is not', () => {
  const p = page(two);
  assert.match(p, /\| `stable` \| the newest version of the previous major \| 1\.9\.3 \|/);
  assert.match(p, /updated: "20 Jun 2027"/);
  assert.doesNotMatch(p, /2\.4\.0/);
});

test('page rules: short description, no em-dash, no fenced code', () => {
  const p = page(two);
  assert.ok(p.match(/description: "(.*)"/)[1].length <= 160);
  assert.doesNotMatch(p, /\u2014|```/);
  assert.equal(day('2026-12-05'), '5 Dec 2026');
});

test('a list of another shape is refused', () => {
  const bad = (f) => { const l = structuredClone(two); f(l); assert.throws(() => validate(l)); };
  bad((l) => { l.schemaVersion = 2; });
  bad((l) => { l.releases[0].version = '2.4.1 | <script>'; });
  bad((l) => { l.channels.latest = '2.4.0'; });
  bad((l) => { l.channels['<b>'] = '2.4.1'; });
  bad((l) => { l.releases[0].vdbApi.digest = 'x'; });
  bad((l) => { l.releases = []; });
});

test('the committed page matches the committed list', { skip: !existsSync('scripts/onprem-releases.json') }, () => {
  assert.equal(readFileSync('src/content/docs/onprem/reference/versions.md', 'utf8'), page(JSON.parse(readFileSync('scripts/onprem-releases.json', 'utf8'))));
});
