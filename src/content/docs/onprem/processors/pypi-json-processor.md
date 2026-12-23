---
title: "PyPI malware scanner"
nav: "PyPI"
description: "Follows the PyPI changelog, records each changed project's latest release and publishes malware advisories for sdists with malicious install-time code."
order: 409
group: "Package registries"
sources: ["processors.json@7c297161", "https://pypi.org"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "0/30 * * * *"
rawEndpoint: "none"
---
This processor follows PyPI's changelog, records the latest release of every project that changed, and scans the source distribution for malware. A release with factual malicious evidence gets a `GCVE-110-PYPI-` advisory in your VDB.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `pypi-json-processor` |
| Image | `go-processors:pypi-json-processor-<commit>` from your registry |
| Acquisition | json |
| Published schedule | `0/30 * * * *` UTC, every 30 minutes |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Python Package Index, run by the Python Software Foundation, exposes an XML-RPC changelog numbered by serial and a JSON document per project. It changes continuously across several hundred thousand projects. See [pypi.org](https://pypi.org).

Outbound hosts: `pypi.org` (changelog and JSON API), `files.pythonhosted.org` (sdist downloads), `conda.anaconda.org` (the conda-forge channel index, read once per run), `api.github.com` (upstream repository enrichment) and `raw.githubusercontent.com` (the public TweetFeed known-bad indicator list, cached for an hour). Nothing is cloned.

## Licence and passthrough

PyPI metadata is published under the PyPI terms of use; package contents are licensed by their uploaders. Nothing is passed through as an advisory: the advisories, CWEs, scores, indicators and threat-actor links are Vulnesis-derived analysis. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| project `name` | `package`, `containers.cna.affected[].packageName` | `/v2/malware/{ecosystem}/{package}`, `/v2/vuln/{identifier}` |
| `info.version` | `version` | `/v2/packages/search`, `/v2/packages/safety-matrix` |
| `setup.py`, `setup.cfg`, `pyproject.toml`, package modules | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506, CWE-94, CWE-200) | `/v2/vuln/{identifier}` |
| rule CVSS for dual-use findings | `containers.cna.metrics` | `/v2/vuln/{identifier}` |
| indicators in that code | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| `project_urls`, `home_page` | `containers.cna.references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Each project is scanned once per run at its latest release. Only code that runs on install or import is read: tests, documentation, examples and the README are out of scope, which removes the largest class of false positives.
- An advisory needs one piece of factual evidence (`exec` of a decoded payload, install-time downloads or shell commands, host reconnaissance sent to the network), a known-bad owner, or two weaker signals together. Reputation alone never publishes.
- Dual-use code execution without evidence, such as `exec(compile(...))`, becomes a vulnerability advisory (`GCVE-110-VULN-PYPI-`) with a conservative CVSS vector and no indicators or actors.
- Versions your reviewers cleared as false positives are never flagged again. The project's declared author, maintainer and emails are never recorded as threat actors; an attribution pass links actors only on a substantive basis.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- Each record notes whether the project is also on conda-forge.
- A run that hits its time budget keeps its position at the first project it did not reach and reports the run as truncated; the next run continues from there.
- `source` `pypi` is shared with the PyPA advisory database ingest. Filter on the `GCVE-110-PYPI-` prefix to see only this processor's records.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-PYPI-*` and `GCVE-110-VULN-PYPI-*`, `source` `pypi`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}` with `pypi`.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search`, `/v2/ecosystems` counts, Safe Harbour data in `/v2/packages/safety-matrix`.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/pypi-json-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Keep the published schedule, `0/30 * * * *`: PyPI publishes all day and short runs keep each changelog slice small. Runs never overlap: a run still going blocks the next, and a run with no new serials does almost nothing. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit. Sdists are downloaded with a size bound into memory and `/tmp`; network volume is tens to hundreds of megabytes per run. The first run starts a fixed window of serials before the head. Growth is one package-version record per changed project plus a few advisories.

## Depends on and feeds

- Nothing must run first. Without the GitHub App credentials the task runs with GitHub enrichment off.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`). Complements [pypi-git-processor](/onprem/processors/pypi-git-processor/), which brings in PyPI vulnerability advisories.

## Use cases

- Block malicious Python dependencies: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- Check a single project before adopting it with `/v2/malware/pypi/{package}`.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
