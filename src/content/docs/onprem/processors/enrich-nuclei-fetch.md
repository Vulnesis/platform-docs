---
title: "Nuclei templates and Exploit-DB lookup"
nav: "Nuclei and Exploit-DB"
description: "Checks each CVE for a ProjectDiscovery Nuclei template and Exploit-DB entries, and records them as exploit records with archived bodies."
order: 809
group: "Exploits and detection content"
sources: ["processors.json@7c297161", "https://github.com/projectdiscovery/nuclei-templates"]
checked: ["vdb-manager@98949aae", "vdb-api@0eee17f"]
updated: "24 Dec 2026"
recommendedSchedule: "0 * * * *"
rawEndpoint: "`/v2/exploits/{exploitUuid}/archive`"
---
This processor walks the CVEs already in your VDB and asks two places whether a weaponised check exists: the ProjectDiscovery Nuclei template repository and Exploit-DB. Each hit becomes an exploit record linked to the CVE, with the template or exploit text archived to your object store.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `enrich-nuclei-fetch` |
| Image | `go-processors:enrich-nuclei-fetch-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `0 * * * *` UTC, hourly at :00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 45 min expected; stopped after 180 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

- [ProjectDiscovery nuclei-templates](https://github.com/projectdiscovery/nuclei-templates): a git repository of YAML detection templates, updated several times a week, with several thousand CVE templates. The processor does not clone it; it probes the expected file path for each CVE on `raw.githubusercontent.com`.
- [Exploit-DB](https://www.exploit-db.com), run by OffSec: a searchable archive of public exploits, a few new entries a week. The processor queries its search by CVE and downloads the raw exploit text.

Outbound hosts: `raw.githubusercontent.com`, `www.exploit-db.com`. No git clone and no credential is needed.

## Licence and passthrough

Nuclei templates are MIT licensed; keep the copyright notice if you redistribute them. Exploit-DB's website terms prohibit reproducing, duplicating or reselling its content without written permission from OffSec. The processor stores the upstream URL, title and archived body as published, tagged with `source` `nuclei` or `exploit-db`. The link to the CVE is Vulnesis-derived. If you redistribute API output, drop Exploit-DB bodies unless you have OffSec's permission.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Template path `{http,network,javascript}/cves/{year}/{CVE}.yaml` | `poc.originalUrl`, `title` (`Nuclei Template: <CVE>`) | `/v2/exploits/{identifier}` |
| Template YAML body | `archiveUrl`, `fileSize` | `/v2/vuln/{identifier}/exploits`, `/v2/exploits/{exploitUuid}/archive` |
| Exploit-DB search result `id` | `poc.originalUrl` (`https://www.exploit-db.com/exploits/<id>`) | `/v2/exploits/{identifier}` |
| Exploit-DB raw header `Title`, `Author`, `Date`, `Platform`, `Type` | `title`, `poc.author`, `poc.datePublished`, `poc.platform`, `poc.category` | `/v2/exploits/{identifier}` |
| Exploit-DB raw text | `archiveUrl` | `/v2/vuln/{identifier}/exploits`, `/v2/exploits/{exploitUuid}/archive` |

## Processing conditions and source shortcomings

- Each run takes up to 1,000 vulnerability ids: never-checked `CVE-` ids first (newest id first), then `GHSA-` ids, then the least recently checked for a refresh. An id is marked when work on it starts; ids the run did not reach stay unprocessed, and the run reports truncated with their number.
- The Nuclei check runs only for `CVE-` ids with a year between 2000 and 2099, and only under the `http`, `network` and `javascript` directories. Templates filed elsewhere in the repository (for example `code`, `file`, `dns` or `ssl`) are not found. `GHSA-` ids get only the Exploit-DB search.
- The template is matched by file name only; it is not parsed, so no severity, tags or matcher details are stored.
- An Exploit-DB answer that is not the expected JSON (such as a bot challenge page), or a search or file fetch that fails, fails that id. Failed ids are tried again on later runs, up to three attempts, using at most a fifth of each batch.
- Exploit-DB entries keep the title, type, platform, author, date, port and verified flag from the search answer; the raw file's header fills only what the answer lacks.
- Exploit records that other processors already wrote for the CVE are linked to it as well.
- Bodies are archived only when an object store bucket is configured; otherwise the record holds the URL alone.
- Exploit-DB hits fill the reference's `exploitDb*` columns (id, author, date, platform, type, port, verified), so they appear in the `exploitdb` filter on `/v2/exploits` and the `exploitDb` block of `/v2/exploits/{identifier}`. A Nuclei hit is stored as a `NUCLEI` reference with the template URL and as an exploit record; the `/v2/vuln/{identifier}/nuclei` route and the `nuclei` filter on `/v2/exploits` read a template path column that this processor leaves empty, so read Nuclei hits from the exploit records on `/v2/exploits/{identifier}`.
- Path probing misses templates that ProjectDiscovery files under another protocol directory or renames.

## API endpoints

- `/v2/exploits/{identifier}`: entries with `source` `nuclei` (`type` `exploit`) and `exploit-db`.
- `/v2/vuln/{identifier}/exploits`: the archived template and exploit files.
- `/v2/vulnetix-kev`: a Nuclei template counts towards the `nuclei_template` reason once [Vulnetix KEV](/onprem/processors/vulnetix-kev-processor/) runs.

**Raw endpoint:** `/v2/exploits/{exploitUuid}/archive` (and `/meta`) serves the archived template or exploit text. Pro plan or above.

## Scheduling

Hourly, as published. New Nuclei templates land several times a week and the queue reaches new CVE ids first. A lock makes a second run exit at once if another started less than eight minutes earlier, and Kubernetes `Forbid` stops overlapping jobs. Each run stops at its time budget, so running more often mainly raises request volume to GitHub and Exploit-DB. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit; the work is network bound. Only `/tmp` is used. Each run makes up to four requests per id, a few thousand small requests in total, a few megabytes. A first pass over around 300,000 CVEs takes about two weeks of hourly runs. Database growth is a few thousand exploit records; object store growth is in the tens of megabytes.

## Depends on and feeds

Needs CVE records first, from [MITRE CVE](/onprem/processors/mitre-cve-json-processor/) or [NVD](/onprem/processors/nist-nvd-modified-json-processor/). Feeds [Vulnetix KEV](/onprem/processors/vulnetix-kev-processor/), [exploit embeddings](/onprem/processors/enrich-exploit-embed/) and [AI defence authoring](/onprem/processors/aienrich-defence-processor/).

## Use cases

- See which CVEs have a ready-made Nuclei scan check, and pull the template to test your own estate.
- Raise priority for CVEs with public Exploit-DB code; `vulnesis vdb exploits` lists and downloads them when `VULNESIS_API_URL` points at your vdb-api.
- Feed weaponisation signals into the Vulnetix KEV catalogue used by `vulnesis vdb kev` and triage.
