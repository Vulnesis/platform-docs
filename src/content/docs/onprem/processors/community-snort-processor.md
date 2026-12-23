---
title: "Community Snort rulesets on GitHub"
nav: "Community Snort"
description: "Snort IDS rules from community GitHub rulesets that reference a CVE, CNVD or GHSA id, linked to those vulnerabilities."
order: 805
group: "Exploits and detection content"
sources: ["processors.json@7c297161", "https://github.com/travisbgreen/hunting-rules", "https://github.com/thereisnotime/Snort-Rules"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 9 * * 1"
rawEndpoint: "none"
---
This processor downloads a fixed set of community Snort rule files from GitHub, keeps the rules that reference a vulnerability, and links each rule to the CVE, CNVD or GHSA ids it names, so a vulnerability can answer "is there a network signature for this?".

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `community-snort-processor` |
| Image | `go-processors:community-snort-processor-<commit>` from your registry |
| Acquisition | snort |
| Published schedule | `0 9 * * *` UTC, daily at 09:00 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 15 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Two GitHub repositories publish plain-text Snort 2.x rule files: `travisbgreen/hunting-rules` (one `hunting.rules` file) and `thereisnotime/Snort-Rules` (15 category files such as `server-samba.rules`, `file-pdf.rules`, `exploit-kit.rules` and three `so_rules` files). Both change rarely; months can pass without a commit. Only a few thousand rules in these files carry a vulnerability reference.

The processor downloads the 16 files on every run over HTTPS from `raw.githubusercontent.com`; no GitHub credential is used and nothing is cloned to the scratch volume.

## Licence and passthrough

The rule text is served as published, tagged `community-snort`. Neither repository's licence is documented in Vulnesis's licensing appendix. The `thereisnotime` files follow the category layout of the Cisco Talos Snort rule set; if they are copies of Talos rules, the Talos rule licence terms apply. Check each repository's terms before redistributing. Derived by Vulnesis: the parsed fields (protocol, ports, MITRE ids from rule metadata) and the vulnerability links. If you redistribute API output that includes `rawText`, you carry the upstream terms with it.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `sid`, `rev` | `snortId`, `rev` | `/v2/vuln/{identifier}/snort-rules`, `/v2/snort-rules` |
| `msg` | `msg` | same |
| rule header (action, protocol, addresses, ports, direction) | `action`, `protocol`, `srcIp`, `srcPort`, `direction`, `dstIp`, `dstPort` | same |
| `flow`, `classtype` | `flow`, `classtype` | same |
| `reference:cve`, CNVD and GHSA references | the vulnerability the rule is listed under | same |
| `metadata` `confidence`, `signature_severity`, `affected_product`, `attack_target`, `tag`, `mitre_technique_id`, `mitre_tactic_id` | `confidence`, `signatureSeverity`, `affectedProducts`, `attackTargets`, `tags`, `mitreTechIds`, `mitreTacticIds` | same |
| `metadata` `created_at`, `updated_at` | `datePublished`, `dateUpdated` | same |
| full rule line; other options | `rawText`; `bodyOptions` | same (Pro fields) |
| `sid`, `msg`, `classtype` | exploit entry `exploitId`, `title`, `category`, `originalUrl` | `/v2/exploits/{identifier}` |

## Processing conditions and source shortcomings

- Only rules with at least one CVE, CNVD or GHSA reference are kept; the rest are discarded.
- Commented-out rules (`#alert ...`) are kept and marked `disabled`; the exploit entry title gets a `[disabled]` suffix.
- For each CVE reference, an empty per-source vulnerability record tagged `community-snort` is created if needed so the link can be stored. It has no title or dates.
- A rule is skipped only when the stored revision is at least the published one, so a rule its author revised (a new `rev`) is stored again. A run that reaches its time limit reports `truncated` with the number of rules left, and the next run continues because stored rules are skipped. Rules deleted upstream stay.
- A file that fails to download is skipped and the run continues; the run fails only when all 16 files fail.
- The URL list is fixed in the image. New files added to either repository are not collected.
- Community rules rarely carry `metadata` fields, so `confidence`, `signatureSeverity` and MITRE ids are often empty compared with Emerging Threats rules.

## API endpoints

- `/v2/vuln/{identifier}/snort-rules`: rules with `source` `community-snort`.
- `/v2/snort-rules`: search, filter with `source=community-snort`.
- `/v2/vuln/{identifier}/remediation-plan`: Snort rules listed as a mitigation.
- `/v2/exploits/{identifier}`: one exploit entry per rule with `source` `community-snort`.
- `/v2/vulnetix-kev`: an enabled rule contributes the `snort_rule` reason once the [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/) processor runs.

**Raw endpoint:** none: each stored rule's text is archived to the object store but not served by the API.

## Scheduling

Recommended `0 9 * * 1`: weekly is enough for repositories that change a few times a year. The published daily schedule also works and costs little, because a run with nothing new downloads a few megabytes and skips every stored rule at its current revision. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap.

## Hardware

The published CPU and memory fit with room to spare; files are parsed in memory. Writable `/tmp` is enough. Network per run is a few megabytes. The first run stores a few thousand rules; later runs store only new ones. Database growth is a few thousand rule and exploit records in total.

## Depends on and feeds

- No processor must run first; CVE records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) fill in titles for the linked vulnerabilities.
- Feeds the [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/) `snort_rule` reason.
- Related rulesets: [Community Suricata](/onprem/processors/community-suricata-snort-processor/) and [Emerging Threats](/onprem/processors/emergingthreats-snort-processor/).

## Use cases

- Find a deployable network signature for an unpatched CVE with `vulnesis vdb snort-rules` and `VULNESIS_API_URL` pointing at your vdb-api.
- Include IDS rules in remediation plans from `vulnesis vdb remediation plan` and `vulnesis triage`.
- In Vulnesis's hosted Resolve Platform, the same rules fill the Lookup traffic-filter panel.
