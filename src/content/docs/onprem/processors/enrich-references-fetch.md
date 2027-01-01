---
title: "Reference URL classification and exploit capture"
nav: "Reference enrichment"
description: "Classifies stored reference URLs as exploit, sighting, fix, advisory or discussion and archives Exploit-DB and GitHub PoC bodies."
order: 907
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@7c297161", "https://www.exploit-db.com"]
checked: ["vdb-manager@4dd32ad8", "vdb-api@eb3f16f"]
updated: "01 Jan 2027"
recommendedSchedule: "*/15 * * * *"
rawEndpoint: "`/v2/exploits/{exploitUuid}/archive`"
---
This processor walks the reference URLs that other processors already stored for each vulnerability, labels each one by what it points at, and turns exploit and sighting links into exploit records, downloading the exploit body where it can.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `enrich-references-fetch` |
| Image | `go-processors:enrich-references-fetch-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `*/15 * * * *` UTC, every 15 minutes |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `4dd32ad8d2a2`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

There is no single upstream feed. The input is the reference list your VDB already holds (from NVD, MITRE CVE, GHSA, OSV and similar sources). For a subset of those links the processor fetches the target:

- [Exploit-DB](https://www.exploit-db.com) raw exploit text, for links to an Exploit-DB entry, and the catalogue Exploit-DB publishes (`files_exploits.csv`, one row per exploit), downloaded once per run at the first Exploit-DB link.
- Vulnerability Lab pages, for the document title and author.
- GitHub: raw files, blob URLs rewritten to raw files, and gists (API for the gist title and content). Commit and pull request links are looked up through the GitHub API.

Each run takes 50 vulnerabilities: ones never processed first (newest `CVE-` identifiers first, then `GHSA-`, `MAL-`, `GO-`, `PYSEC-`, `RUSTSEC-`, `ALBA-`, `ALSA-`, `DSA-`, `DLA-`, `USN-`, `MGASA-`), then the least recently processed for a refresh. Outbound hosts: `www.exploit-db.com`, `gitlab.com` (the Exploit-DB catalogue), `www.vulnerability-lab.com`, `api.github.com`, `raw.githubusercontent.com`. No git clone.

## Licence and passthrough

Reference URLs and the labels on them are passed through, tagged with the source that supplied the reference. The classification (`type`, `referenceSource`) is Vulnesis-derived. Archived bodies keep their authors' terms: Exploit-DB's website terms prohibit reproducing its content without written permission, and GitHub code carries each repository's own licence (often none). GitHub calls use your own GitHub App (`GITHUB_APP_ID`, `APP_PRIVATE_KEY`) under GitHub's terms. If you redistribute API output, exclude archived exploit bodies unless you hold the rights.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Reference URL host and path | `type` (`exploit`, `sighting`, `fix`, `advisory`, `discussion`), `referenceSource` | `/v2/exploits/{identifier}` |
| Exploit-DB catalogue title | `title` | `/v2/vuln/{identifier}/exploits`, `/v2/exploits/{identifier}` |
| Exploit-DB catalogue author, date, platform, type; the raw exploit's headers fill only what it lacks, never the date | `datePublished`, `platform`, `category` | `/v2/vuln/{identifier}/exploits` |
| Exploit-DB raw body, GitHub raw file or gist | `fileSize`, `bodyContentHash`, `archiveUrl` | `/v2/vuln/{identifier}/exploits`, `/v2/exploits/{exploitUuid}/archive` |
| Original link | `originalUrl` | `/v2/vuln/{identifier}/exploits` |
| Vulnerability Lab `Document Title` | `title` | `/v2/exploits/{identifier}` |
| Gist description | `title` | `/v2/exploits/{identifier}` |

## Processing conditions and source shortcomings

- The processor never adds references; it only labels ones that exist. A vulnerability with no references gets nothing.
- Metasploit, Packet Storm, AttackerKB, Vulners, 0day.today and Seebug links become `exploit`; Shadowserver, SANS ISC, Shodan, GreyNoise and CrowdSec links become `sighting`. Both get a minimal exploit record (URL and a synthesised title).
- CERT, CISA, Microsoft, Apple, Gentoo, Red Hat, Ubuntu and Debian links become `advisory`. GitHub commit, pull request and release links become `fix`; issues become `discussion`.
- GitHub repositories whose name contains exploit, poc or cve, plus nuclei-templates and PoC-in-GitHub, are treated as exploits. Only links to a single file or a gist are downloaded and archived.
- Without a GitHub token, links are still labelled but commit, pull request and gist lookups and gist titles are skipped.
- One reference is archived up to 16 MiB; a larger one is recorded by its address only. A gist's files are joined in order, and a gist stored in part is logged.
- An Exploit-DB date is the publication date Exploit-DB gives, not the date written in the exploit's header. Without one the field stays empty until a later run fills it.
- Bodies are archived only when an object store bucket is configured. A vulnerability that failed or was interrupted, including a failed Exploit-DB or Vulnerability Lab fetch, is tried again on later runs, up to three attempts, using at most a fifth of each batch; after that it waits for its normal refresh. If the Exploit-DB catalogue cannot be read, the run goes on with the exploit headers alone.
- The repository-name rule is coarse. A repository called "cve-tracker" is labelled an exploit, and a real PoC in a neutrally named repository is missed unless the link points at a file.
- Most exploit records created here carry nothing but a URL. Counting them as exploit evidence overstates maturity compared with archived PoC code.

## API endpoints

- `/v2/exploits/{identifier}`: reference-based exploit and sighting entries with `type`, `referenceSource` and `title`.
- `/v2/vuln/{identifier}/exploits`: archived files from this processor (`source` `exploit-db` or `github`).

**Raw endpoint:** `/v2/exploits/{exploitUuid}/archive` (and `/meta`) serves archived Exploit-DB and GitHub bodies. Pro plan or above.

## Scheduling

Every 15 minutes, as published. Each run takes 50 vulnerabilities, newest unprocessed first, so a new CVE is reached within a few runs. A lock, refreshed every five minutes, makes a run exit at once while another is working. A run that reaches its soft deadline reports truncated with the number left. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Running more often speeds up the first full pass but multiplies GitHub and Exploit-DB requests.

## Hardware

The published CPU and memory fit; the run is network bound and stops before its expected duration. Only `/tmp` is needed. Network volume is a few megabytes per run. A full pass over several hundred thousand vulnerabilities takes months at 50 per run; expect object store growth from archived exploit bodies in the low gigabytes.

## Depends on and feeds

Needs references from record processors first, such as [NVD modified](/onprem/processors/nist-nvd-modified-json-processor/), [MITRE CVE](/onprem/processors/mitre-cve-json-processor/), [GHSA](/onprem/processors/ghsa-git-processor/) and [OSV](/onprem/processors/osv-json-processor/). Archived bodies feed [AI defence authoring](/onprem/processors/aienrich-defence-processor/) and exploit trends in [summaries](/onprem/processors/summary-processor/).

## Use cases

- See which vulnerabilities have public exploit code and download it for detection engineering, with `vulnesis vdb exploits` when `VULNESIS_API_URL` points at your vdb-api.
- Separate exploit links from vendor advisories and fixes in a vulnerability's references.
- In Vulnesis's hosted Resolve Platform, the same records appear in the Exploit Database.
