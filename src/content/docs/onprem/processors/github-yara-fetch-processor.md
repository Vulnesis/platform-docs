---
title: "YARA rules from GitHub"
nav: "GitHub YARA"
description: "YARA detection rules found on public GitHub that name a CVE, GHSA, CNVD, BDU or OSEC id, stored per rule and linked to those vulnerabilities."
order: 808
group: "Exploits and detection content"
sources: ["processors.json@7c297161", "https://docs.github.com/en/rest/search/search#search-code"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 6 * * *"
rawEndpoint: "`/v2/exploits/{exploitUuid}/archive`"
---
This processor searches public GitHub for `.yar` and `.yara` files that mention a vulnerability id, parses every rule in each file, and links the rules to those vulnerabilities. It gives the database host and file level detection content to sit beside the network signatures from the Snort processors.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `github-yara-fetch-processor` |
| Image | `go-processors:github-yara-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 6 * * *` UTC, daily at 06:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 50 min expected; stopped after 200 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | `GITHUB_APP_ACCOUNT` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

There is no single publisher. The source is GitHub Code Search over all public repositories, queried with one search per year (1999 to next year) and extension (`yar`, `yara`) for `CVE-`, and one per extension for `GHSA-`, whose ids carry no year. A search with more than 1,000 results is split in two by file size, as often as needed, and the split is remembered. GitHub ignores sort order on code search, so each search is read to its end, up to 10 pages of 100. New and edited rule files appear daily across a few hundred repositories; the hosted corpus holds several thousand rules.

Outbound host: `api.github.com` (code search, file contents, commit history). Nothing is cloned to the scratch volume.

It authenticates as a GitHub App you create and install: `GITHUB_APP_ID` and the private key (credential `APP_PRIVATE_KEY`). `GITHUB_APP_ACCOUNT` is optional: when it is unset and the App has exactly one installation, that installation is used.

## Licence and passthrough

Each repository carries its own licence, and many carry none, which means all rights reserved by the author. The rule text is served as found, with `source` set to `github-yara:<owner>/<repo>` and `sourceUrl` pointing at the file, so the origin of every rule is visible. Your use of GitHub's API is under GitHub's terms. Derived by Vulnesis: the vulnerability links, the parsed fields and the dates. Before redistributing `rawText`, check the licence of the repository named in `source`.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `rule` name | `ruleName` | `/v2/vuln/{identifier}/yara-rules`, `/v2/yara-rules` |
| `meta` `author`, `description`, `reference`; all `meta` | `author`, `description`, `reference`; `meta` | same |
| `strings` section, `condition`, rule tags, `import` lines | `strings`, `condition`, `tags`, `imports` | same (`strings`, `condition` and `rawText` are Pro fields) |
| full rule text | `rawText`, `fileSize` | same |
| repository and file path | `source`, `sourceUrl`, `sourceFilePath` | same |
| date of the file's first commit | `datePublished`, `dateUpdated` | same |
| vulnerability ids in the rule (or in the file when the rule has none) | the vulnerability the rule is listed under | same |
| whole file | exploit entry with `platform` `yara`, `category` `detection` | `/v2/vuln/{identifier}/exploits`, `/v2/exploits/{exploitUuid}/archive` |

## Processing conditions and source shortcomings

- A file that mentions none of `CVE-`, `GHSA-`, `CNVD-`, `BDU-`, `OSEC-` is skipped. Only `CVE-` and `GHSA-` drive the searches; the other prefixes are picked up from files those searches return.
- Each rule is linked to the ids in its own text; a rule with none inherits the ids of its file.
- A file whose blob is unchanged since it was processed is not re-read. Searches read longest ago go first, alternating the current year with the rest, and each is marked only when read to its end, so a run cut short reports `truncated` with the number of searches left and the next run continues.
- A file that yields no parseable rule is recorded and skipped; failures are counted and reported at the end of the run. A file whose contents or storage failed is not marked processed and is retried the next time its search comes round; a search that fails is read again by a later run. The walk leaves 1,000 calls of the hourly API budget to other users of the same credential.
- The per-file exploit entry is linked only to CVEs, minting a `RESERVED` record for a well-formed CVE id with no record. GHSA, CNVD, BDU and OSEC ids are linked to the rules only.
- A vulnerability id in a comment or reference URL is treated as what the rule detects. Some links are therefore context, not detection.
- GitHub Code Search indexes only default branches, so coverage is partial. `dateUpdated` repeats the first commit date and does not show later edits.

## API endpoints

- `/v2/vuln/{identifier}/yara-rules`: rules for a vulnerability.
- `/v2/yara-rules`: search by `ruleName`, `author`, `tag`, `q`, `matchString` (Pro). The `source` filter needs the full `github-yara:<owner>/<repo>` value.
- `/v2/vuln/{identifier}/exploits` and `/v2/exploits/{identifier}`: the file as an archived exploit with `source` `github-yara`.
- `/v2/vulnetix-kev`: contributes the `yara_rule` reason through the [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/) processor.

**Raw endpoint:** `/v2/exploits/{exploitUuid}/archive` (Pro) serves the original rule file archived to the object store.

## Scheduling

Recommended `0 6 * * *`: daily, and the published schedule is already right. GitHub's code search rate limit sets the pace, so more frequent runs mostly wait. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap, and a database lock also stops a second copy. A run stops cleanly at its soft deadline, or when a rate limit outlasts it, and the next run continues with the searches not yet read to the end.

## Hardware

The published CPU and memory fit. Writable `/tmp` is enough. Network is many small API calls, a few megabytes per run. The first run may not cover every search before it stops; the next runs continue, and later runs skip unchanged files by blob hash. Database growth is thousands of rules and archived files.

## Depends on and feeds

- Vulnerability records from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) give the linked CVEs their content.
- Feeds the [Vulnesis KEV](/onprem/processors/vulnetix-kev-processor/) `yara_rule` reason and [exploit relink](/onprem/processors/exploit-cve-relink-processor/).

## Use cases

- Hunt for exploitation artefacts on hosts with `vulnesis vdb yara-rules` and `VULNESIS_API_URL` pointing at your vdb-api.
- Download a rule file for your scanner with `vulnesis vdb exploits download`.
- In Vulnesis's hosted Resolve Platform, the same rules fill the Lookup YARA panel.
