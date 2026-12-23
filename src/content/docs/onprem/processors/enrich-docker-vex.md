---
title: "Docker Hardened Images VEX statements"
nav: "Docker DHI VEX"
description: "Adds Docker Hardened Images OpenVEX assessments to Docker advisories: per-image affected status, VEX document links and mitigation text."
order: 910
group: "Scoring, lifecycle and enrichment"
sources: ["processors.json@7c297161", "https://github.com/docker-hardened-images/advisories"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "30 5 * * *"
rawEndpoint: "none"
---
This processor reads Docker's OpenVEX documents for its Hardened Images and records, for each CVE already known from Docker's advisories, whether each image is affected, plus a link to the VEX document and any action Docker recommends.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `enrich-docker-vex` |
| Image | `go-processors:enrich-docker-vex-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `30 5 * * *` UTC, daily at 05:30 |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 20 min expected; stopped after 80 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

Docker publishes advisories for Docker Hardened Images (DHI) in the [docker-hardened-images/advisories](https://github.com/docker-hardened-images/advisories) git repository. This processor reads only its `vex/` directory: one OpenVEX 0.2.0 JSON document per image, each holding one statement per assessed CVE. The repository changes several times a week as images are rebuilt; it holds a few hundred VEX documents. Outbound host: `github.com`. The scratch volume is the work directory: the first run starts from the repository built into the image and then pulls, and later runs pull.

## Licence and passthrough

The advisories repository is published under Apache 2.0; keep the licence notice and attribution to Docker when redistributing. VEX statuses, document links and action statements are passed through, tagged with source `docker` and reference source `Docker`. The mapping of OpenVEX status to affected status is Vulnesis processing. If you redistribute API output, Apache 2.0 permits it with attribution.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| Document `@id` | reference `url` (type `advisory`) | `/v2/vuln/{identifier}` (source `docker`) |
| Statement `vulnerability.name` | `identifier` | all routes below |
| Statement `products[].@id` (first `pkg:docker/dhi/` or `pkg:oci/` purl) | `packageName` | `/v2/vuln/{identifier}/affected` |
| Statement `status` | `defaultStatus` (`affected`, `unaffected`, `unknown`) | `/v2/vuln/{identifier}/affected` |
| Statement `action_statement` (when `status` is `affected`) | reference `title` (type `mitigation`) | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Only CVEs that [Docker advisories](/onprem/processors/docker-git-processor/) already loaded as `docker` records are enriched. Statements for any other CVE are skipped without an error.
- `not_affected` and `fixed` both become `unaffected`; `affected` stays `affected`; `under_investigation` and any other value become `unknown`.
- Statements are de-duplicated per CVE and document. Only the top-level image purl is recorded; OS package subcomponents in a statement are ignored.
- `justification` on `not_affected` statements is read but not stored, so the API shows that an image is unaffected but not why.
- Each run takes the recently changed files and a full pass over every document in turn, and keeps the path the pass has reached, so a run cut short reports `task.truncated` with the number of files left and the next run continues from there. The repository head is recorded only when a pass reaches the last file; if it has not moved since, the next run exits at once. A document that failed, or whose CVE was not stored yet, is read again by the next pass.
- Documents that hit a database lock are retried once after the rest of the run; a document that still fails makes the run exit non-zero.
- VEX statements name the image, not a version or digest, so the API's affected entry says "this image" without telling you which build the assessment covers.
- `fixed` and `not_affected` collapse to the same `unaffected` status, which loses the difference between "never vulnerable" and "patched in a newer build".

## API endpoints

- `/v2/vuln/{identifier}/affected`: entries with `source` `docker`, the DHI image purl as `packageName` and the VEX `defaultStatus`.
- `/v2/vuln/{identifier}`: the `docker` source record's references, including the VEX document (`advisory`) and Docker's recommended action (`mitigation`).
- `/v2/vuln/{identifier}/remediation-plan` and `/v2/vuln/{identifier}/advisories` draw on the same references.

**Raw endpoint:** none: the processor reads a git clone and does not archive VEX documents to the object store.

## Scheduling

Daily, 30 minutes after Docker advisories, as published: VEX statements are only written for CVEs that processor has loaded, so it must finish first. Upstream changes a few times a week, so daily is enough. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler, keeping it after `docker-git-processor`. Runs never overlap. An unchanged repository costs one pull and an early exit.

## Hardware

The published CPU and memory fit. Scratch disk: the working copy of the advisories repository (tens of megabytes), plus `/tmp`. Network volume per run is the pull. Database growth is small: hundreds of affected entries and references, growing as Docker adds images.

## Depends on and feeds

Needs [Docker advisories](/onprem/processors/docker-git-processor/) to have run first. No other processor consumes its output directly; it adds to the affected-package and reference data that remediation plans read.

## Use cases

- Check whether a Docker Hardened Image is affected by a CVE before you patch, with `vulnesis vdb affected` when `VULNESIS_API_URL` points at your vdb-api.
- Read Docker's recommended action for an affected image alongside the advisory.
