---
title: "Red Hat CSAF advisories and VEX"
nav: "Red Hat CSAF"
description: "Red Hat security, bug-fix and enhancement advisories plus per-CVE VEX statements from Red Hat's CSAF 2.0 trees, with fixed RPMs per product."
order: 312
group: "Linux distributions"
sources: ["processors.json@7c297161", "https://security.access.redhat.com/data/csaf/v2/"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "31 Dec 2026"
recommendedSchedule: "30 13 * * *"
rawEndpoint: "none"
---
`redhat-csaf-processor` loads Red Hat's machine-readable advisories (RHSA, RHBA, RHEA) and its per-CVE VEX statements, so the API can say which Red Hat products and RPM builds fix a CVE and which products Red Hat declares not affected.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `redhat-csaf-processor` |
| Image | `go-processors:redhat-csaf-processor-<commit>` from your registry |
| Acquisition | csaf |
| Published schedule | `30 13 * * *` UTC, daily at 13:30 |
| CPU and memory | 0.25 vCPU, 1 GiB (request and limit) |
| Run time | about 240 min expected; stopped after 960 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Red Hat Product Security publishes two CSAF 2.0 trees under [security.access.redhat.com/data/csaf/v2](https://security.access.redhat.com/data/csaf/v2/): `advisories/` (one document per erratum, often several CVEs) and `vex/` (one document per CVE). Each has a `changes.csv` and a full `index.txt`. Errata ship every working day and VEX is revised continuously; the history is tens of thousands of documents per tree.

Egress: `security.access.redhat.com` over HTTPS, about three requests per second. Nothing is cloned.

## Licence and passthrough

Red Hat publishes its security data, including CSAF and VEX, under Creative Commons Attribution 4.0. Advisory content is served as published, tagged `redhat`; only the AI-inferred CWE, ATT&CK, affected-code and tree-sitter fields are Vulnesis-derived. If you redistribute API output, the attribution duty to Red Hat travels with it.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `document.tracking.id` (RHSA, RHBA, RHEA id) | `cveMetadata.cveId`, `rhsaId` | `/v2/vuln/{identifier}`, `/v2/redhat/archive/{month}` |
| `vulnerabilities[].cve` | alias of the advisory; `cveAliases` | `/v2/vuln/{identifier}`, `/v2/redhat/archive/{month}` |
| `document.title` | `containers.cna.title`, `title` | `/v2/vuln/{identifier}`, `/v2/redhat/archive/{month}` |
| `vulnerabilities[].notes`, `document.notes` | `containers.cna.descriptions[].value` | `/v2/vuln/{identifier}` |
| `scores[].cvss_v4` / `cvss_v3` / `cvss_v2` | `containers.cna.metrics[]` | `/v2/vuln/{identifier}` |
| `vulnerabilities[].cwes` | `containers.cna.problemTypes` | `/v2/vuln/{identifier}` |
| `product_tree` names, `product_status` | `containers.cna.affected[].product`, `versions[].status` | `/v2/vuln/{identifier}/affected` |
| `references[]`, `remediations[].url` | `containers.cna.references[].url` | `/v2/vuln/{identifier}`, `/v2/vuln/{identifier}/fixes/distributions` |
| `tracking.initial_release_date`, `current_release_date` | `cveMetadata.datePublished`, `dateUpdated` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- An advisory is stored under its own id; each CVE it fixes becomes an alias, and content from all its vulnerabilities is merged into the one record.
- Statuses are normalised: `known_affected` to affected, `fixed` and `first_fixed` to fixed, `known_not_affected` and the not-present or not-in-execute-path flags to not affected. Flag labels survive only in the archived document.
- A VEX document updates the statuses of matching stored advisories. With no match it becomes a CVE-keyed record, deleted once an advisory for that CVE arrives.
- Each run reads the documents listed in `changes.csv` that changed since they were last read, newest change first, so a run that reaches its deadline is continued by the next. VEX documents are read once no advisory is left. Unchanged advisories are not written again, and storing an advisory makes the VEX documents of its CVEs due again, so their statuses reach the new record.
- A document that cannot be read or stored is tried again on the next run, then after 2, 4, 8 and 16 days, then every 30, without holding up the others.
- The published CronJob reads `changes.csv`, not `index.txt`. A full history load needs a one-off run with the `-mode backfill` argument, which has no time limit.
- A first run with tens of thousands of advisories to fetch can be stopped at the task's memory limit. Progress is kept, and the next scheduled run continues and completes at the same limit.
- Each advisory is also counted under `redhat-hardened` in `/v2/alpine/registries`.
- With AI configured, each stored advisory is queued for CWE, ATT&CK, affected-code and tree-sitter inference, which runs after both trees in the time left.
- Fixed builds are encoded in product names and version branches, so versions read as RPM NEVRA strings, not ranges.
- One CVE often appears under several advisories (RHEL 8, RHEL 9, OpenShift).

## API endpoints

- `/v2/vuln/{identifier}` with an RHSA, RHBA or RHEA id returns the advisory record (`source` `redhat`); CVE ids reach it through aliases.
- `/v2/vuln/{identifier}/fixes/distributions` lists `distro=redhat` entries from the errata references.
- `/v2/vuln/{identifier}/remediation-plan` includes `redhatAdvisories` and `redhatFixAvailable`.
- `/v2/redhat/archives` and `/v2/redhat/archive/{month}` list advisories per month. The `csafUrl` field links the CSAF document. With `PUBLIC_BASE_URL` set (onprem-k3s sets it to your API hostname), these links point at `/v2/archive-files/...` on your own API, served from your bucket.

**Raw endpoint:** none: upstream CSAF and VEX files are archived to the object store but not served by the API.

## Scheduling

Daily at `30 13 * * *` UTC matches Red Hat's working-day cadence; the published schedule is right. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. A run stops taking documents at its soft deadline and reports how many are left in each tree; a run with nothing due ends early, so extra runs cost little.

`--queue-mb` (default 64) bounds the fetched documents that wait to be stored; see [Memory](/onprem/components/processors/#memory).

## Hardware

The published CPU and memory fit daily runs. Kernel advisories are several megabytes and five are parsed at once, so raise memory to 1 GiB if a backfill is killed. Scratch use is small; `/tmp` must be writable. A daily run downloads hundreds of documents; a backfill takes several hours.

## Depends on and feeds

- No upstream processor is required. [`rhsa-rss-processor`](/onprem/processors/rhsa-rss-processor/) covers the same errata as CVE-keyed records and arrives sooner.
- [`summary-processor`](/onprem/processors/summary-processor/) must run for `/v2/redhat/archives` and `/v2/redhat/archive/{month}` to answer; without it they return 503.

## Use cases

- `vulnesis vdb fixes` and `vulnesis vdb remediation plan` against your vdb-api with `VULNESIS_API_URL` show the Red Hat erratum and fixed build for a CVE.
- `vulnesis triage` and `vulnesis vdb affected` use the not-affected VEX statuses to drop findings on Red Hat products that do not ship the vulnerable code.
- In Vulnesis's hosted Resolve Platform, the same data fills the fix panels on vulnerability pages.
