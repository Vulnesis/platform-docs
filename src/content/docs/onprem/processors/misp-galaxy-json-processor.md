---
title: "MISP Galaxy threat actors"
nav: "MISP Galaxy"
description: "Links CVEs named in the MISP Galaxy threat-actor cluster to those actors, as threat-activity entries on each vulnerability."
order: 712
group: "Known exploited and threat activity"
sources: ["processors.json@20b53560", "https://github.com/MISP/misp-galaxy"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "30 3 * * *"
rawEndpoint: "none"
---
`misp-galaxy-json-processor` reads the MISP Project's public threat-actor catalogue and, for every actor whose profile names a CVE, records that actor against the vulnerability so you can see which named groups are known to use it.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `misp-galaxy-json-processor` |
| Image | `go-processors:misp-galaxy-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `30 3 * * *` UTC, daily at 03:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 10 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The MISP Project maintains [misp-galaxy](https://github.com/MISP/misp-galaxy), a git repository of knowledge-base clusters. This processor reads one file, `clusters/threat-actor.json`: a single JSON document of roughly a thousand threat actors with descriptions, synonyms, country and reference links. Only a small share of actors (tens, not hundreds) mention CVE ids. Upstream changes a few times a month.

The file is downloaded over HTTPS from `raw.githubusercontent.com`. No credential and no git clone are needed.

## Licence and passthrough

The misp-galaxy repository states that its JSON files are dual-licensed under CC0 1.0 and the 2-Clause BSD licence; check the repository for the current terms. The actor name and the upstream link are served as-is, tagged with source `misp-galaxy`. The actor-to-CVE link is Vulnesis-derived: it comes from a pattern match over the actor's text, not from a structured upstream field. Redistributing API output is unrestricted under CC0; crediting the MISP Project is good practice.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `values[].uuid` | `exploitId` | `/v2/exploits/{identifier}` |
| `values[].value` (actor name) | `title` | `/v2/exploits/{identifier}` |
| CVE ids found in `meta`, `description`, `synonyms` | `cveIds`, `cveId` | `/v2/exploits/{identifier}` |
| cluster file URL with the actor uuid as anchor | `originalUrl` | `/v2/exploits/{identifier}` |

## Processing conditions and source shortcomings

- Every string in an actor's `meta` block, its `description` and its `synonyms` is searched for CVE ids; matches are upper-cased and de-duplicated. Actors with no CVE id are skipped.
- An actor is linked only to CVEs already present in your database (from any source, or through an alias). CVEs not yet ingested are skipped silently and picked up on a later run once the file changes.
- The whole file is fetched on every run. If its content hash matches the last run and that run was within a day, the processor exits without writing.
- A run that hits its time budget leaves its progress unrecorded so the next run repeats the pass.
- The actor title is cut to 500 characters.
- Opinion: CVE mentions sit in free text and reference URLs, so a CVE named in passing (for example in a report about a different actor) is linked as if the actor used it. Treat the link as a lead, not attribution.
- Opinion: the API lists these entries among exploits with `type` `poc`, although they are actor profiles, not proof-of-concept code. Filter on `source` `misp-galaxy` when you count exploits.

## API endpoints

- `/v2/exploits/{identifier}` lists one entry per linked actor with `source` `misp-galaxy`, `title`, `originalUrl` and `cveIds`.
- Exploit maturity in the API treats a `misp-galaxy` entry as active exploitation, so a linked CVE ranks as actively exploited in exploit-maturity views.

**Raw endpoint:** none. Each matched actor entry is archived to the object store but not served by the API.

## Scheduling

Recommended: `30 3 * * *`. Upstream changes a few times a month, so daily is ample; the published schedule is right. To change it in a fork of onprem-k3s, edit where the fork renders the processor CronJobs (onprem-k3s has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off). In your own orchestration, set it in your scheduler. Runs never overlap. An unchanged file costs one download (a few megabytes) and exits.

## Hardware

The published CPU and memory fit with room to spare. No scratch disk beyond a writable `/tmp`. Network volume is one file of a few megabytes per run. Database growth is under a hundred entries and a few hundred links.

## Depends on and feeds

- Run after the CVE record processors, for example [mitre-cve-json-processor](/onprem/processors/mitre-cve-json-processor/) and [nist-nvd-recent-json-processor](/onprem/processors/nist-nvd-recent-json-processor/), so the CVEs exist to link to.
- [exploit-cve-relink-processor](/onprem/processors/exploit-cve-relink-processor/) repairs entries that were stored before their CVE existed.

## Use cases

- See which named threat groups are associated with a CVE through `/v2/exploits/{identifier}`, or with `vulnesis vdb exploits` pointed at your vdb-api with `VULNESIS_API_URL`.
- Raise priority on vulnerabilities linked to state-sponsored or ransomware groups in your triage rules.
