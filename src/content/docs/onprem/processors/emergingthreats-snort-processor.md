---
title: "Emerging Threats Open ruleset"
nav: "Emerging Threats"
description: "CVE-referencing Snort rules from the Proofpoint Emerging Threats Open ruleset, linked to the vulnerabilities they detect."
order: 807
group: "Exploits and detection content"
sources: ["processors.json@7c297161", "https://rules.emergingthreats.net/open/snort-2.9.0/emerging-all.rules"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 8 * * *"
rawEndpoint: "none"
---
This processor downloads the Emerging Threats Open ruleset for Snort 2.9, keeps the rules that reference a vulnerability, and links each rule to the CVE ids it names. It is the largest and best-annotated source of network signatures in the database.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `emergingthreats-snort-processor` |
| Image | `go-processors:emergingthreats-snort-processor-<commit>` from your registry |
| Acquisition | snort |
| Published schedule | `0 8 * * *` UTC, daily at 08:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 30 min expected; stopped after 120 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Proofpoint publishes ET Open, a free community ruleset for Snort and Suricata, at `rules.emergingthreats.net`. The processor reads the single concatenated file `open/snort-2.9.0/emerging-all.rules`, roughly 45 MB and tens of thousands of rules, of which several thousand carry a `reference:cve`. ET publishes ruleset updates most days.

Outbound host: `rules.emergingthreats.net` over HTTPS, no credential. The file is streamed and parsed as it arrives; nothing is written to the scratch volume.

## Licence and passthrough

ET Open rules with SIDs 2000000 to 2099999 are under a BSD licence; SIDs 2100000 to 2103999 (rules derived from older GPL Snort rules) are under the GPL. Both permit redistribution with the licence notice. The rule text is served as published, tagged `emergingthreats`. Derived by Vulnesis: the parsed fields and the vulnerability links. If you redistribute `rawText` from the API, keep the ET licence notice and the GPL terms for the GPL SID range.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `sid`, `rev` | `snortId`, `rev` | `/v2/vuln/{identifier}/snort-rules`, `/v2/snort-rules` |
| `msg` | `msg` | same |
| rule header (action, protocol, addresses, ports, direction) | `action`, `protocol`, `srcIp`, `srcPort`, `direction`, `dstIp`, `dstPort` | same |
| `flow`, `classtype` | `flow`, `classtype` | same |
| `reference:cve` (also CNVD and GHSA references) | the vulnerability the rule is listed under | same |
| `metadata` `confidence`, `signature_severity` | `confidence`, `signatureSeverity` | same |
| `metadata` `affected_product`, `attack_target`, `tag` | `affectedProducts`, `attackTargets`, `tags` | same |
| `metadata` `mitre_technique_id`, `mitre_tactic_id` | `mitreTechIds`, `mitreTacticIds` | same, and `/v2/vuln/{identifier}/remediation-plan` |
| `metadata` `created_at`, `updated_at` | `datePublished`, `dateUpdated` | same |
| full rule line; other options | `rawText`; `bodyOptions` | same (Pro fields) |
| `sid`, `msg`, `classtype` | exploit entry `exploitId`, `title`, `category`, `originalUrl` | `/v2/exploits/{identifier}` |

## Processing conditions and source shortcomings

- Only rules with a CVE, CNVD or GHSA reference are kept; the rest of the ruleset is discarded while streaming.
- Commented-out rules are kept and marked `disabled`. ET ships many rules disabled by default, so check `disabled` before deploying.
- Each CVE reference gets an empty per-source vulnerability record tagged `emergingthreats` if needed, so the link can be stored. It has no title or dates.
- A rule is skipped only when the stored revision is at least the published one, so a rule its author revised (a new `rev`) is stored again. A run that reaches its time limit reports `truncated` with the number of rules left, and the next run continues because stored rules are skipped. ET revises rules often, so each run stores the revised ones; rules ET retires stay.
- A download failure (after three attempts) fails the run.
- Only the Snort 2.9 file is read. Suricata-only ET rules and the Snort 3 ruleset are not collected.
- ET references CVEs selectively; many rules for an exploited product carry only a URL reference and are dropped.

## API endpoints

- `/v2/vuln/{identifier}/snort-rules`: rules with `source` `emergingthreats`.
- `/v2/snort-rules`: search, filter with `source=emergingthreats`, `severity`, `protocol`, `classtype`, `technique`.
- `/v2/vuln/{identifier}/remediation-plan`: rules listed as a mitigation.
- `/v2/exploits/{identifier}`: one exploit entry per rule with `source` `emergingthreats`.
- `/v2/vulnetix-kev`: enabled rules contribute the `snort_rule` reason through the [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/) processor.

**Raw endpoint:** none: each stored rule's text is archived to the object store but not served by the API.

## Scheduling

Recommended `0 8 * * *`: daily matches the ET release cadence, and the published schedule is already right. Each run downloads the whole file even when nothing is new, so running more often than daily costs bandwidth for no gain. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit; the file is streamed and only vulnerability-bearing rules are held in memory. Writable `/tmp` is enough. Network per run is about 45 MB. The first run stores several thousand rules and takes longest; later runs store only new and revised rules and finish in minutes. Database growth is several thousand rule and exploit records.

## Depends on and feeds

- No processor must run first. [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) supplies titles for the linked vulnerabilities.
- Feeds the [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/) `snort_rule` reason.
- Related rulesets: [Community Snort](/onprem/processors/community-snort-processor/) and [Community Suricata](/onprem/processors/community-suricata-snort-processor/).

## Use cases

- Get a deployable IDS signature for an unpatched CVE with `vulnesis vdb snort-rules` and `VULNESIS_API_URL` pointing at your vdb-api.
- Include network mitigations, with ATT&CK technique ids, in `vulnesis vdb remediation plan` and `vulnesis triage` output.
- In Vulnesis's hosted Resolve Platform, the same rules fill the Lookup traffic-filter panel.
