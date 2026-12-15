---
title: "GitHub proof-of-concept discovery"
nav: "GitHub PoCs"
description: "Finds public proof-of-concept exploits and Nuclei templates on GitHub for CVE and GHSA ids, archiving file contents for download."
order: 802
group: "Exploits and detection content"
sources: ["processors.json@20b53560", "https://github.com/nomi-sec/PoC-in-GitHub"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 4 * * *"
rawEndpoint: "`/v2/exploits/{exploitUuid}/archive`"
---
`github-poc-processor` searches GitHub for public proof-of-concept code and Nuclei templates that name a vulnerability, stores each as an exploit entry linked to its CVE or GHSA, and archives file contents so you can download them from your own API.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `github-poc-processor` |
| Image | `go-processors:github-poc-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `0 4 * * *` UTC, daily at 04:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 90 min expected; stopped after 360 min |
| Required credentials | `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

GitHub hosts most public proof-of-concept code. The processor runs four passes in order, sharing one rate-limit budget:

1. [nomi-sec/PoC-in-GitHub](https://github.com/nomi-sec/PoC-in-GitHub): one JSON file per CVE listing PoC repositories, updated several times a day.
2. [projectdiscovery/nuclei-templates](https://github.com/projectdiscovery/nuclei-templates): CVE templates, updated daily.
3. GitHub repository search for repositories named or described with `CVE-<year>-` or `GHSA-` ids, years 2015 to next year.
4. GitHub code search, sharded by year, id prefix and file extension so each query stays under GitHub's 1,000-result cap.

Outbound hosts: `api.github.com` and `raw.githubusercontent.com`. Nothing is cloned. It needs a GitHub App of your own (`GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`) installed on any account; onprem-k3s applies the task suspended until both are set. Code search is rate-limited by GitHub to 30 requests a minute, which sets the run length.

## Licence and passthrough

Each PoC repository carries its own licence, and many carry none, which reserves all rights to the author. nuclei-templates is MIT licensed. The PoC-in-GitHub index states no licence; the Vulnesis licensing appendix lists GitHub PoC repositories under implicit or no stated licence. Check the publisher's terms. File contents and repository metadata are served as-is with `source` `github-poc`, `github-poc-repo` or `nuclei-template`; the link from file to vulnerability is Vulnesis-derived from id matching. If you redistribute API output, archived PoC files keep their authors' licences, so passing them on without a licence check carries risk.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| PoC-in-GitHub `html_url` | `originalUrl`, `exploitId` | `/v2/exploits/{identifier}` |
| PoC-in-GitHub `description` (or `full_name`) | `title` | `/v2/exploits/{identifier}` |
| file name in PoC-in-GitHub or nuclei-templates | `cveId`, `cveIds` | `/v2/exploits/{identifier}` |
| code search hit `owner/repo@path` | `exploitId`, `originalUrl` | `/v2/exploits/{identifier}`, `/v2/vuln/{identifier}/exploits` |
| file contents (code search, template) | archive file, `bodyContentHash`, `fileSize` | `/v2/exploits/{exploitUuid}/archive` |
| CVE, GHSA, CNVD, OSEC ids in a file | `cveIds` | `/v2/exploits/{identifier}` |

## Processing conditions and source shortcomings

- Ids taken from file names must look like real ids; malformed ones (wrong digit count, impossible years) are skipped.
- Code search hits in test suites (`test/`, `__tests__/`, `*_test.go`, `node_modules/` and similar) are skipped, because scanners' own unit tests are full of CVE ids. A PoC shipped as a test file is lost as a result.
- Files with no vulnerability id are skipped. Each file's git blob hash is recorded so unchanged files are not fetched again.
- Entries link only to vulnerabilities already in your database.
- A lock stops a second run from starting while one is active, in addition to your scheduler's no-overlap rule.
- When AI enrichment is configured, new exploits go through the shared AI passes (CWE and ATT&CK inference), and linked GHSA advisories get the GHSA proof-of-concept pass; work left at the time budget waits for the next run.
- Opinion: GitHub PoC repositories are of very mixed quality. Many are placeholders, scanners or fakes that carry malware; treat `github-poc` entries as unverified until you inspect the file.
- Opinion: repository-search and PoC-in-GitHub entries store only the repository link, not its contents, so they have no archive to download.

## API endpoints

- `/v2/exploits/{identifier}` lists every entry with its `source` and `type` `poc`; archived entries carry `isArchive` and `archiveUrl`, the others the `originalUrl` link.
- `/v2/vuln/{identifier}/exploits` lists the archived files with `archiveUrl` and `archiveMetaUrl`.
- The `/v2/exploits` search filters `source=github` and `source=poc` match any vulnerability with a linked exploit entry, these included; they do not isolate GitHub-sourced entries.

**Raw endpoint:** `/v2/exploits/{exploitUuid}/archive` serves archived code-search files and Nuclei templates (Pro and above). PoC-in-GitHub JSON files are archived to the object store but not served by the API.

## Scheduling

Recommended: `0 4 * * *`. Code search is slow under GitHub's rate limits, and new PoCs appearing within a day is enough for triage; the published schedule is right. To change it in a fork of onprem-k3s, edit where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap. Each run walks all passes until it reaches its time budget; unchanged files are skipped by hash, so running more often mostly spends your GitHub App's rate limit.

## Hardware

The published CPU and memory fit. No scratch disk beyond a writable `/tmp`. Network volume is a few thousand GitHub API calls and raw file downloads per run. The first run backfills tens of thousands of exploit entries and takes several runs to finish; later runs add tens to hundreds.

## Depends on and feeds

- Run after the CVE and GHSA record processors, for example [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and [ghsa-git-processor](/onprem/processors/ghsa-git-processor/).
- [exploit-cve-relink-processor](/onprem/processors/exploit-cve-relink-processor/) links entries whose vulnerability arrived later.
- [vulnetix-kev-processor](/onprem/processors/vulnetix-kev-processor/) uses Nuclei templates as exploitation evidence; [enrich-exploit-embed](/onprem/processors/enrich-exploit-embed/) and [aienrich-defence-processor](/onprem/processors/aienrich-defence-processor/) read archived files.

## Use cases

- Download PoC files and Nuclei templates with `vulnesis vdb exploits`, pointed at your vdb-api with `VULNESIS_API_URL`.
- Use exploit availability in `cli.sca` scan enrichment and triage to rank findings.
