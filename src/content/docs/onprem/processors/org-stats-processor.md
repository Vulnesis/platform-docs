---
title: "Organisation findings dashboard statistics"
nav: "Org dashboard stats"
description: "Precomputes per-organisation and per-repository findings counts (open, fixable, exploitable, malware, EOL, triage state) for a findings dashboard."
order: 953
group: "Derived and organisation data"
sources: ["processors.json@7c297161"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "*/15 * * * *"
rawEndpoint: "none"
---
This processor fetches nothing. For each organisation with findings it counts open, fixable, exploitable, malware, end-of-life, aged and triaged findings, organisation-wide and per repository, and stores the result for a findings dashboard. On a self-hosted install no vdb-api route reads these counts; see Use cases.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `org-stats-processor` |
| Image | `go-processors:org-stats-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `*/15 * * * *` UTC, every 15 minutes |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 40 min expected; stopped after 160 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The input is your own database: findings your organisations uploaded through the CLI's `/v2/cli.*` routes (Community-plan uploads are not persisted), their triage decisions, suppressions and reachability results, and the per-vulnerability facts written by [dashboard facts](/onprem/processors/cve-dashboard-facts-processor/).

Outbound hosts: none. Only the database.

## Licence and passthrough

No upstream content is added. The counts are derived from your own findings and are not served by the API, so redistribution does not arise.

## Data mapping

The counts are stored for dashboards and not returned by any vdb-api route.

| Upstream field | API field | Route |
|---|---|---|
| Latest finding per repository, package and id, not resolved, fixed, not affected, false positive or suppressed | not served (stored count: total open) | none |
| Finding fix version, or a fix in the catalogue facts | not served (stored counts: fixable, unfixable) | none |
| Finding KEV date, weaponised exploit intelligence, or catalogue exploit or KEV fact | not served (stored count: exploitable) | none |
| Finding malicious flag, or catalogue malicious fact | not served (stored count: malware) | none |
| Package version matched to an end-of-life release | not served (stored count: EOL) | none |
| CLI reachability verdict `DIRECT`, `TRANSITIVE` or `SEMANTIC` | not served (stored count: reachable) | none |
| Open for more than 30 days | not served (stored count: aged) | none |
| CVE with no Snort or YARA rule | not served (stored count: detection blind) | none |
| Triage state, custom CVSS or CWSS score, suppression, test-suite flag | not served (stored counts: resolved, not affected, false positive, untriaged, org scored, suppressed, test code) | none |

## Processing conditions and source shortcomings

- Organisations are taken oldest-computed first, up to the published batch size (`DASHBOARD_ORG_BATCH_SIZE`) per run, and only when due. Stats stay valid for 20 times the time they took to compute, up to two hours, plus 20 minutes, and are due when 20 minutes are left: an organisation computed in two seconds is refreshed on every run, one that takes 90 seconds about every half hour.
- Each run first computes the facts that findings from the last three hours still lack (at most 500 vulnerability ids), so new findings do not wait for the hourly [dashboard facts](/onprem/processors/cve-dashboard-facts-processor/) run. An organisation is skipped while more than 1% of its findings lack a fact, because a missing fact would count as no fix and not exploitable; the run names it in its log. An organisation that fails is reported without stopping the others.
- Findings with no repository count in the organisation total but get no repository entry.
- A lighter copy of each payload is also stored with the catalogue-dependent counts (fixable, unfixable, exploitable) zeroed.
- The EOL match compares version prefixes by text, so packages whose version scheme differs from the release cycle name are missed.

## API endpoints

- None. The hosted Resolve Platform's findings metrics are served by its own service, which is not part of the self-hosted stack. `/v2/packages/org-stats` is unrelated: it is computed live from scan dependencies.

**Raw endpoint:** none: this processor archives nothing.

## Scheduling

Recommended `*/15 * * * *`, the published schedule: each organisation is recomputed only when its stats are due, so frequent runs cost little and count new findings sooner. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap; the processor also holds a database session lock.

## Hardware

The published CPU and memory fit. No scratch disk. The load is on the database: one aggregate query per organisation over all of its findings, which grows with the estate. Keep the published `READ_STATEMENT_TIMEOUT`. Database growth is one row per organisation and repository.

## Depends on and feeds

- Needs facts from [dashboard facts](/onprem/processors/cve-dashboard-facts-processor/) for at least 99% of an organisation's findings, and CLI uploads.
- Uses end-of-life data from [EOL](/onprem/processors/eol-json-processor/) and rules from the Snort and YARA processors for the EOL and detection-blind counts.

## Use cases

- Only useful if you query your database directly for per-repository findings dashboards.
- vdb-api and the CLI do not read these counts; build gates use `/v2/cli.*` routes, which work from findings directly.
