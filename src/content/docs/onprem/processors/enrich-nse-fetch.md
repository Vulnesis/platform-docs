---
title: "Nmap NSE scripts on GitHub"
nav: "Nmap NSE scripts"
description: "Finds Nmap NSE scripts on GitHub that name a vulnerability id and stores each one as an archived exploit record linked to those ids."
order: 810
group: "Exploits and detection content"
sources: ["processors.json@7c297161", "https://docs.github.com/en/rest/search/search#search-code"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 3 * * *"
rawEndpoint: "`/v2/exploits/{exploitUuid}/archive`"
---
This processor searches public GitHub code for Nmap Scripting Engine (`.nse`) files that mention a vulnerability id, downloads each script, and records it as a network exploit linked to every id it names.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `enrich-nse-fetch` |
| Image | `go-processors:enrich-nse-fetch-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 3 * * *` UTC, daily at 03:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 50 min expected; stopped after 200 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | `GITHUB_APP_ACCOUNT` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

There is no curated feed. The source is GitHub code search over every public repository, queried as `extension:nse` plus an id prefix and year (for example `CVE-2026-`), for the prefixes `CVE-`, `GHSA-`, `CNVD-`, `BDU-` and `OSEC-` and every year from 1999 to next year. GHSA ids carry no year, so `GHSA-` gets a single query. A query with more than 1,000 results is split in two by file size, as often as needed, and the split is remembered. New scripts appear a few times a month; the total is in the low thousands. For each hit the processor reads the file through the contents API and looks up the file's first commit for a publication date.

Outbound host: `api.github.com`. No git clone. GitHub credentials are required because code search does not work anonymously; the published manifest supplies a GitHub App (`GITHUB_APP_ID`, `APP_PRIVATE_KEY`).

## Licence and passthrough

Each script keeps the licence of the repository it came from, which is often none. Scripts shipped with Nmap itself are under the Nmap Public Source License, but this processor mostly finds third-party scripts. The body, title and author are passed through as written, tagged `source` `nmap-nse`; the id extraction and links are Vulnesis-derived. GitHub API use falls under GitHub's terms for your App. If you redistribute API output, treat archived script bodies as third-party code with unknown licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `owner/repo/path` of the file | `poc.originalUrl`, `poc.sourceArchiveUrl` (raw file URL) | `/v2/exploits/{identifier}` |
| Script `description = [[...]]` (or file name) | `title` | `/v2/exploits/{identifier}`, `/v2/vuln/{identifier}/exploits` |
| Script `author` field | `poc.author` | `/v2/exploits/{identifier}` |
| First commit date of the file | `poc.datePublished` | `/v2/exploits/{identifier}` |
| Ids matched in the script text | `poc.cveIds` | `/v2/exploits/{identifier}` |
| Script body | `archiveUrl`, `fileSize`, `bodyContentHash` | `/v2/vuln/{identifier}/exploits` |

## Processing conditions and source shortcomings

- GitHub ignores sort order on code search, so every query is read to its end. Queries read longest ago go first, alternating the current year with the rest, and each is marked only when read to its end, so a run cut short reports `truncated` with the number of queries left and the next run continues.
- A file is marked processed only when its handling succeeded; a failure is retried the next time its query comes round. A file GitHub lists but no longer serves (404) is marked as gone.
- Files that mention `vulners` are skipped: those scripts query an online vulnerability list and name hundreds of CVEs without exploiting any.
- Files that name no plausible id are skipped. Ids are canonicalised; implausible ones are dropped.
- Every record gets `type` `exploit`, `poc.platform` `network` and `poc.category` `exploit`.
- A CVE id not yet in your VDB gets a minimal reserved record so the link is kept; the [MITRE CVE processor](/onprem/processors/mitre-cve-json-processor/) fills it in when the CVE is published.
- Code search allows 10 requests a minute. The run sleeps to the reset, or ends when the reset falls after its deadline. It leaves 1,000 calls of the hourly API budget to other users of the same credential.
- Copies of one script in several repositories become separate exploit records, so a CVE can show many near-identical NSE entries.
- A script that merely mentions a CVE in a comment is linked the same way as one that exploits it. The text match cannot tell a check from an exploit.

## API endpoints

- `/v2/exploits/{identifier}`: entries with `source` `nmap-nse` and `type` `exploit`.
- `/v2/vuln/{identifier}/exploits`: the archived scripts.
- `/v2/exploits?source=nmap-nse`: vulnerabilities that have an NSE script.
- `/v2/vulnetix-kev`: the `nse_script` reason, once [Vulnetix KEV](/onprem/processors/vulnetix-kev-processor/) runs.

**Raw endpoint:** `/v2/exploits/{exploitUuid}/archive` (and `/meta`) serves the archived script. Pro plan or above.

## Scheduling

Daily at 03:00 UTC, as published. NSE scripts appear slowly, and each run reads the queries read longest ago, so every query is read again over successive runs. A lock makes a second run exit at once if another started less than eight minutes earlier, and Kubernetes `Forbid` stops overlapping jobs. Running more often spends more of GitHub's code search limit for little gain. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. Only `/tmp` is used. The first run reads the whole result set and can hit its time budget; it continues on the next run. Later runs move a few megabytes. Database growth is a few thousand exploit records, and object store growth is small (scripts are a few kilobytes each).

onprem-k3s keeps this CronJob suspended until both GitHub App credentials are present. The binary also accepts a personal token in `GITHUB_PAT` or `GITHUB_TOKEN`, but the published manifest does not pass either, so a fork that prefers a token must add it.

## Depends on and feeds

Runs independently. Links are richer when CVE records already exist from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/). Feeds [Vulnetix KEV](/onprem/processors/vulnetix-kev-processor/), [exploit embeddings](/onprem/processors/enrich-exploit-embed/) and [AI defence authoring](/onprem/processors/aienrich-defence-processor/).

## Use cases

- Find network checks you can run with Nmap against your own hosts for a given CVE.
- Weigh CVEs with public network exploit scripts higher in triage; `vulnesis vdb exploits` lists and downloads them when `VULNESIS_API_URL` points at your vdb-api.
- Contribute the `nse_script` signal to the Vulnetix KEV catalogue served to `vulnesis vdb kev`.
