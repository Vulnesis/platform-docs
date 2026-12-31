---
title: "Coalition Exploit Scoring System (ESS)"
nav: "Coalition ESS"
description: "Looks up Coalition ESS exploit usage probability, CVSS and exploit counts per CVE and adds them to the VDB as CESS scores and records."
order: 903
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@7c297161", "https://ess.coalitioninc.com/"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "29 Dec 2026"
recommendedSchedule: "*/30 * * * *"
rawEndpoint: "none"
---
This processor asks Coalition's Exploit Scoring System about each CVE in your VDB, 50 at a time, and stores the exploit usage probability as a CESS score next to EPSS, plus a small per-source record with Coalition's CVSS and exploit visibility.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `enrich-coalition-cess-json` |
| Image | `go-processors:enrich-coalition-cess-json-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `*/30 * * * *` UTC, every 30 minutes |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `6ca6c55edd09`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Coalition, Inc. (a cyber insurer) runs the [Exploit Scoring System](https://ess.coalitioninc.com/), which scores the probability that a CVE is used in attacks and publishes per-CVE data: description, CVSS, an EPSS figure, Exploit-DB and Metasploit exploit counts, GitHub repository counts, social media mentions, and visibility flags (CISA KEV, Coalition honeypots, Exploit-DB, Metasploit). The processor reads its JSON API one CVE per request. Coalition's update cadence is not documented upstream.

Outbound host: `ess-api.coalitioninc.com` (HTTPS), up to 50 requests per run, no key. Nothing is written to the scratch volume.

## Licence and passthrough

Coalition publishes ESS free to view; it does not state an open data licence. Check Coalition's terms before redistributing. The probability and its variation are stored as published. Vulnesis derives `x_cess.score` (the probability multiplied by 10) and appends Coalition's visibility flags and exploit count to the description text. Keep the Coalition attribution if you pass API output on.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `cess.probability_exploit_usage` | `x_cess.probabilityExploitUsage`; `x_cess.score` (value × 10) | `/v2/vuln/{identifier}` |
| fetch date | `x_cess.date` | `/v2/vuln/{identifier}` |
| `cve_id` | per-source record id `CESS-YYYY-NNNN`, alias of the CVE | `/v2/vuln/{identifier}` |
| `description` + `visibility` + `exploits` counts | `containers.cna.descriptions[].value` of the `coalition_cess` record | `/v2/vuln/{identifier}` |
| `cvss.vector_string`, `base_score`, `version` | `metrics[].cvssV3_1` / `cvssV3_0` / `cvssV4_0` | `/v2/vuln/{identifier}` |
| `publish_date` | `cveMetadata.datePublished` | `/v2/vuln/{identifier}` |
| `cess.*` per run | `cessScore` history points | `/v2/vuln/{identifier}/timeline` |

## Processing conditions and source shortcomings

- On a new install the first runs can fail a few times on malformed CVE ids. Each is dropped after three attempts, and nothing needs doing.
- Only `CVE-` ids are queued. CVEs that failed or were interrupted go first, up to three attempts and at most a fifth of each batch; then never-processed CVEs, newest id first; once all have been seen, the least recently processed are refreshed.
- A CVE that Coalition answers with 404 or 403 is skipped and not retried until its turn in the refresh cycle. A network error counts as a failure and is retried on a later run; after the third attempt it waits for its turn in the refresh cycle.
- CVSS is stored only when Coalition gives a vector string; a version other than 3.0, 3.1 or 4.x is filed as 3.1.
- Coalition's own `epss`, repository counts and mention counts are not stored.
- One score per CVE per day: a second fetch on the same day overwrites it.
- Each run stops at its time budget and reports `truncated` with the number left; CVEs it did not reach stay first in line for the next run. A run exits when another run began less than 8 minutes earlier.
- At 50 CVEs per run the first pass over a full CVE corpus (about 300,000 ids) takes months, and each CVE is then refreshed only once per cycle, so `x_cess.date` can be months old. Treat CESS as a slow-moving second opinion beside EPSS, not a daily signal.
- The appended "[Coalition visibility: ...]" text mixes data into the description, so search on description text will match those tags.

## API endpoints

- `/v2/vuln/{identifier}`: `x_cess` in the Vulnesis ADP container of each record, and a separate source record whose CNA is `coalition_cess`.
- `/v2/vuln/{identifier}/timeline`: CESS score points.
- `/v2/vuln/{identifier}/remediation-plan` (`cessScore`), `/v2/triage` (`cess` sort), `/v2/cli.sca` (a `cess` rating), `/v2/exploits`. See the [endpoint reference](/vdb-api/reference/endpoints/).

**Raw endpoint:** none: each upstream JSON answer is archived to the object store but not served by the API.

## Scheduling

Recommended: `*/30 * * * *`. Throughput is 50 CVEs per run, so the schedule sets how fast the corpus is covered; the published schedule is a reasonable balance against load on Coalition's free API. Running every 10 minutes triples coverage speed; do so only if Coalition's terms allow that request rate.

To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. There is no early exit: every run spends up to 50 requests, because it always has CVEs to refresh.

## Hardware

The published CPU and memory fit. No scratch disk beyond `/tmp`. Network volume is up to 50 small JSON answers per run. Each enriched CVE adds one score row per fetch day, one per-source record with its alias, and one archived object, so growth is roughly linear in CVE count (hundreds of thousands of records over a full pass).

## Depends on and feeds

- Needs CVE records first, from [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) or the NVD processors such as [nist-nvd-recent-json-processor](/onprem/processors/nist-nvd-recent-json-processor/).

## Use cases

- Compare Coalition's exploit usage probability with EPSS when ordering a backlog.
- `vulnesis scan` against your vdb-api (`VULNESIS_API_URL`) carries a `cess` rating beside `epss` through `/v2/cli.sca`, and `vulnesis vdb triage` reads `/v2/triage`, which can sort by CESS.
- In Vulnesis's hosted Resolve Platform, CESS appears beside EPSS on vulnerability pages.
