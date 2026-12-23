---
title: "Community Suricata rulesets on GitHub"
nav: "Community Suricata"
description: "Suricata IDS rules from community GitHub feeds that reference CVE, CNVD or GHSA ids, including per-year CVE and CNVD rule files."
order: 806
group: "Exploits and detection content"
sources: ["processors.json@7c297161", "https://github.com/daffainfo/suricata-rules", "https://github.com/quadrantsec/suricata-rules"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 10 * * 1"
rawEndpoint: "none"
---
This processor downloads community Suricata rule files from GitHub, keeps the rules that reference a vulnerability, and links each to its CVE, CNVD or GHSA ids. It is the main source of network signatures linked to CNVD (China National Vulnerability Database) identifiers.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `community-suricata-snort-processor` |
| Image | `go-processors:community-suricata-snort-processor-<commit>` from your registry |
| Acquisition | snort |
| Published schedule | `0 10 * * *` UTC, daily at 10:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Two GitHub repositories publish Suricata rules, whose syntax the Snort 2.x parser reads:

- `quadrantsec/suricata-rules`: one file, `quadrant-suricata.rules`.
- `daffainfo/suricata-rules`: HTTP rules filed per year, `http/cves/<year>/CVE-<year>.rules` for 2000 to the current year and `http/cnvd/<year>/CNVD-<year>.rules` for 2018 to the current year.

The URL list is built from the current year on each run, so a new year's file is picked up without an image update. Both repositories change occasionally, a few times a month at most. Volume is under a thousand vulnerability-bearing rules.

Outbound host: `raw.githubusercontent.com` over HTTPS. About 37 small files per run, no credential, nothing cloned to the scratch volume.

## Licence and passthrough

The rule text is served as published, tagged `community-suricata`. Neither repository's licence is documented in Vulnesis's licensing appendix; check each repository's terms before redistributing. Derived by Vulnesis: the parsed fields and the vulnerability links. If you redistribute API output that includes `rawText`, the upstream terms travel with it.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `sid`, `rev` | `snortId`, `rev` | `/v2/vuln/{identifier}/snort-rules`, `/v2/snort-rules` |
| `msg` | `msg` | same |
| rule header (action, protocol, addresses, ports, direction) | `action`, `protocol`, `srcIp`, `srcPort`, `direction`, `dstIp`, `dstPort` | same |
| `flow`, `classtype` | `flow`, `classtype` | same |
| `reference:cve`, CNVD and GHSA references | the vulnerability the rule is listed under | same |
| `metadata` `confidence`, `signature_severity`, `affected_product`, `tag`, `mitre_technique_id` | `confidence`, `signatureSeverity`, `affectedProducts`, `tags`, `mitreTechIds` | same |
| `metadata` `created_at`, `updated_at` | `datePublished`, `dateUpdated` | same |
| full rule line; other options | `rawText`; `bodyOptions` | same (Pro fields) |
| `sid`, `msg`, `classtype` | exploit entry `exploitId`, `title`, `category`, `originalUrl` | `/v2/exploits/{identifier}` |

## Processing conditions and source shortcomings

- Only rules with a CVE, CNVD or GHSA reference are kept. Commented-out rules are kept and marked `disabled`.
- A year with no file answers 404; that is expected and skipped without an error.
- CVE references get an empty per-source vulnerability record tagged `community-suricata` so the link can be stored, and an exploit link. CNVD and GHSA ids are linked to the rule only, so a CNVD-only rule appears in the Snort rule routes but not in the exploit routes.
- A rule is skipped only when the stored revision is at least the published one, so a rule its author revised (a new `rev`) is stored again. A run that reaches its time limit reports `truncated` with the number of rules left, and the next run continues because stored rules are skipped. Rules deleted upstream stay.
- Unlike the Snort sibling, a run where every download fails finishes without an error and stores nothing. Watch the run logs for fetch failures.
- The daffainfo rules are mostly simple HTTP URI matches written per CVE, without `metadata`, so `confidence`, `signatureSeverity` and MITRE ids are usually empty and false positive rates are not stated.
- The CNVD series links to identifiers that often have no English description elsewhere in the database unless the CNVD processor runs.

## API endpoints

- `/v2/vuln/{identifier}/snort-rules`: rules with `source` `community-suricata`, for CVE and CNVD identifiers.
- `/v2/snort-rules`: search, filter with `source=community-suricata`.
- `/v2/vuln/{identifier}/remediation-plan`: rules listed as a mitigation.
- `/v2/exploits/{identifier}`: one exploit entry per CVE-bearing rule.
- `/v2/vulnetix-kev`: enabled rules contribute the `snort_rule` reason through the [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/) processor.

**Raw endpoint:** none: each stored rule's text is archived to the object store but not served by the API.

## Scheduling

Recommended `0 10 * * 1`: weekly matches how often the repositories change. The published daily schedule is also cheap, because unchanged rules are skipped and the downloads are small. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit with room to spare. Writable `/tmp` is enough. Network per run is a few megabytes at most. The first run stores several hundred rules; later runs store only new ones.

## Depends on and feeds

- No processor must run first. [CNVD](/onprem/processors/cnvd-git-processor/) and [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) supply the vulnerability records the rules link to.
- Feeds the [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/) `snort_rule` reason.
- Related rulesets: [Community Snort](/onprem/processors/community-snort-processor/) and [Emerging Threats](/onprem/processors/emergingthreats-snort-processor/).

## Use cases

- Find a Suricata signature for a CVE or CNVD id with `vulnesis vdb snort-rules` and `VULNESIS_API_URL` pointing at your vdb-api.
- Add IDS mitigations to remediation plans from `vulnesis vdb remediation plan`.
- In Vulnesis's hosted Resolve Platform, the same rules fill the Lookup traffic-filter panel.
