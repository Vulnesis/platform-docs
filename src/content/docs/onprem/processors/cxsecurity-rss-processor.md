---
title: "CXSecurity World Laboratory of Bugtraq"
nav: "CXSecurity"
description: "Collects CXSecurity WLB exploits, Google dorks and advisories from three RSS feeds, with each item's full text archived as a downloadable exploit file."
order: 801
group: "Exploits and detection content"
sources: ["processors.json@20b53560", "https://cxsecurity.com/wlb/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "40 9 * * *"
rawEndpoint: "`/v2/exploits/{exploitUuid}/archive`"
---
`cxsecurity-rss-processor` brings CXSecurity's exploit and dork postings into your VDB as exploit entries with downloadable text, and stores CXSecurity's advisory-only postings as per-source vulnerability records.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `cxsecurity-rss-processor` |
| Image | `go-processors:cxsecurity-rss-processor-<commit>` from your registry |
| Acquisition | rss |
| Published schedule | `40 9 * * *` UTC, daily at 09:40 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 60 min expected; stopped after 240 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

[CXSecurity](https://cxsecurity.com/wlb/) publishes the World Laboratory of Bugtraq (WLB), a long-running list of exploits, Google dorks and vulnerability advisories, each with a `WLB-YYYYMMNNN` id. The processor reads three RSS 2.0 feeds (`/wlb/rss/exploit/`, `/wlb/rss/dorks/`, `/wlb/rss/all/`) and then fetches each new item's plain-text page (`/ascii/WLB-...`), which carries ExploitDB-style `# Key: Value` headers and the exploit body. Several items are posted a day. The feeds carry only recent items, so history before your first run is not backfilled.

Outbound host: `cxsecurity.com`. No credential. The processor waits half a second between page fetches.

## Licence and passthrough

CXSecurity states no redistribution licence for its feeds or pages; the Vulnesis licensing appendix lists it under implicit or no stated licence. Exploit bodies are the work of their individual authors. Check the publisher's terms. Item text, title, author and headers are served as-is, tagged with source `cxsecurity`. If you redistribute API output, the exploit bodies remain the authors' content and the absence of a stated licence means you carry that risk.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| WLB id from `<link>` | `exploitId` | `/v2/exploits/{identifier}` |
| `<title>` | `title` | `/v2/exploits/{identifier}`, `/v2/vuln/{identifier}/exploits` |
| `<dc:creator>`, `# Exploit Author` | `author` | `/v2/exploits/{identifier}` |
| `<pubDate>` | `datePublished` | `/v2/exploits/{identifier}` |
| CVE ids in headers and body | `cveIds`, `cveId` | `/v2/exploits/{identifier}` |
| `# Vendor Homepage`, `# Version` | `affectedProducts` | `/v2/exploits/{identifier}` |
| `# Platform`, `# Category` | `platform`, `category` | `/v2/exploits/{identifier}` |
| plain-text page body | archive file, `bodyContentHash`, `fileSize` | `/v2/exploits/{exploitUuid}/archive` |
| advisory item text | `containers.cna.descriptions` | `/v2/vuln/{identifier}` |
| `# CVSS`, `# CWE` (advisory items) | `containers.cna.metrics`, `containers.cna.problemTypes` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Items are merged across feeds by WLB id with priority exploit, then dork, then advisory. Exploit and dork items become exploit entries (dorks with `category` `dork`).
- Advisory items without any CVE id are dropped. Advisory items with CVE ids become one per-source record per CVE, with the other CVEs in the item as aliases.
- A CVSS metric is stored only when a real vector is found in the headers; its version comes from the vector prefix.
- Already-stored WLB ids are skipped. Exploits link only to CVEs already in your database.
- When the site answers with its reCAPTCHA challenge instead of the page, the item is not stored and is retried; entries stored earlier with the challenge page instead of the exploit are re-fetched on each run until repaired.
- Opinion: affected product data is weak. The vendor is the raw homepage URL and the product is a trimmed title, so do not match on them.
- Opinion: CVE ids are pattern-matched from the whole body, so an exploit that mentions an unrelated CVE is linked to it too.

## API endpoints

- `/v2/exploits/{identifier}` and `/v2/vuln/{identifier}/exploits` list the exploit with `source` `cxsecurity`, `isArchive` true and an `archiveUrl`.
- `/v2/exploits` search includes the linked vulnerabilities.
- `/v2/vuln/{identifier}` returns the advisory-only items as per-source records with source `cxsecurity`.

**Raw endpoint:** `/v2/exploits/{exploitUuid}/archive` serves the stored plain-text page for exploit and dork items (Pro and above; `/meta` gives its size and hash first). Each parsed item is also archived to the object store as JSON, which the API does not serve.

## Scheduling

Recommended: `40 9 * * *`. The feeds cover more than a day of postings, so a daily run misses nothing; the published schedule is right. To change it in a fork of onprem-k3s, edit where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap. Items already stored are skipped before any page fetch, so extra runs cost three feed downloads. Do not run it much more often than daily: frequent fetching makes the reCAPTCHA challenge more likely.

## Hardware

The published CPU and memory fit. No scratch disk beyond a writable `/tmp`. Network volume is three feeds plus one small text page per new item. Database growth is a few entries a day.

## Depends on and feeds

- Run after the CVE record processors such as [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) so exploits can link.
- [exploit-cve-relink-processor](/onprem/processors/exploit-cve-relink-processor/) links exploits whose CVE arrived later.
- [aienrich-defence-processor](/onprem/processors/aienrich-defence-processor/) can derive virtual patches and countermeasures from archived exploits when AI is configured.

## Use cases

- Download exploit text for validation with `vulnesis vdb exploits`, pointed at your vdb-api with `VULNESIS_API_URL`.
- Raise priority on CVEs with public exploit code in your triage rules.
