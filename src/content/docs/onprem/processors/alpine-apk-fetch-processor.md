---
title: "Alpine Linux apk package malware scanner"
nav: "Alpine apk"
description: "Reads the Alpine edge package indexes, records each newly built apk package and publishes malware advisories for APKBUILD recipes with malicious code."
order: 414
group: "Package registries"
sources: ["processors.json@7c297161", "https://dl-cdn.alpinelinux.org/alpine/edge/"]
checked: ["vdb-manager@0186262c", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "15 * * * *"
rawEndpoint: "none"
---
This processor reads the Alpine Linux edge package indexes, records every package built since the last run, and scans its `APKBUILD` recipe for malware. A package with factual malicious evidence gets a `GCVE-110-APK-` advisory in your VDB. It tracks packages; Alpine's security advisories come from [alpine-json-processor](/onprem/processors/alpine-json-processor/).

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `alpine-apk-fetch-processor` |
| Image | `go-processors:alpine-apk-fetch-processor-<commit>` from your registry |
| Acquisition | fetch |
| Published schedule | `15 * * * *` UTC, hourly at :15 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 25 min expected; stopped after 100 min |
| Required credentials | none |
| Optional credentials | `GITHUB_APP_ACCOUNT`, `GITHUB_APP_ID`, `APP_PRIVATE_KEY` |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `0186262cd297`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The Alpine Linux project publishes `APKINDEX.tar.gz` for each repository and architecture: a text index of every package with name, version, maintainer, origin, build time and aports commit. Build recipes live in the [aports](https://gitlab.alpinelinux.org/alpine/aports) git repository. The `edge` `main` and `community` repositories for `x86_64` (tens of thousands of packages) are read; edge rebuilds many times a day. See [dl-cdn.alpinelinux.org](https://dl-cdn.alpinelinux.org/alpine/edge/).

Outbound hosts: `dl-cdn.alpinelinux.org` (indexes), `gitlab.alpinelinux.org` (raw `APKBUILD` files), `api.github.com` (upstream repository enrichment) and `raw.githubusercontent.com` (the public TweetFeed known-bad indicator list, cached for an hour). Nothing is cloned.

## Licence and passthrough

Package indexes and aports recipes are published by the Alpine Linux project under its own terms; check the project's licensing for aports. Nothing is passed through as an advisory: advisories, CWEs, indicators and threat-actor links are Vulnesis-derived analysis. If you redistribute API output, the malware verdicts are Vulnesis enrichment under your Vulnesis licence.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| `P:` name | `containers.cna.affected[].packageName`, `package` | `/v2/vuln/{identifier}`, `/v2/malware/{ecosystem}/{package}` |
| `V:` version, `t:` build time | `version` (ecosystem `alpine`) | `/v2/packages/search`, `/v2/packages/safety-matrix` |
| `APKBUILD` from `o:` origin | `containers.cna.descriptions`, `containers.cna.problemTypes` (CWE-506 and specifics) | `/v2/vuln/{identifier}` |
| indicators in the recipe | `iocs[].value`, `iocs[].iocType` | `/v2/malware/{ecosystem}/{package}` |
| `U:` upstream URL | `containers.cna.references` | `/v2/vuln/{identifier}` |

## Processing conditions and source shortcomings

- Records are de-duplicated by name, keeping the newest build, and only builds newer than the saved build time are processed, oldest first.
- The `APKBUILD` is fetched from the aports `master` branch, best effort. `.pre-install` and `.post-install` scripts ship inside the binary package, not the index, and are not scanned.
- An advisory needs one piece of evidence, a known-bad owner, or two weaker signals together; reputation alone never publishes. Dual-use code execution without evidence becomes a vulnerability advisory (`GCVE-110-VULN-APK-`).
- Versions your reviewers cleared as false positives are never flagged again. Maintainers and emails are never recorded as threat actors; an attribution pass links actors only on a substantive basis.
- Each detection is settled before it is published. With a decision endpoint configured (see [AI](/onprem/components/ai/)), a harmless answer drops it. Strong evidence, such as a known-bad hash or address or install-hook behaviour, is published unless the model clears it. Text patterns alone (`P-`, `G-`, `SA-` rules) or a name close to a popular package (`B-TYPOSQUAT`) are published when the model confirms them or the text shows the package acting, such as an install hook calling a bare IP address or decoded text piped into a shell. Otherwise the detection is held for review: the package version keeps its findings and the run stats count it in `heldForReview`. Without an endpoint (the on-prem default) such detections are held.
- A run cut short by its time budget keeps its position at the first package it did not reach and reports the run as truncated; the next run continues from there.
- Only `edge` on `x86_64` is read. Packages that exist only on stable branches or other architectures are not tracked, and the recipe on `master` may differ from the one a stable build used.
- Advisory numbers continue from the highest number ever issued for the year, counting withdrawn numbers and those held for review, so a withdrawn number is never given to another package. When that number cannot be read, the run issues none and ends with `task.errored`.

## API endpoints

- `/v2/vuln/{identifier}` for `GCVE-110-APK-*` and `GCVE-110-VULN-APK-*`, `source` `alpine-apk`; listed in `/v2/gcve/{year}/{month}`.
- `/v2/malware/{ecosystem}/{package}`: `alpine` is not one of the route's documented ecosystems, so the lookup matches the name across every ecosystem.
- `/v2/cli.sca` flags a malicious dependency through the package-version link.
- `/v2/packages/search`, `/v2/ecosystems` counts and package-version data in `/v2/packages/safety-matrix`, under ecosystem `alpine`.

**Raw endpoint:** none. Package text is not kept: each scan's detections, with a snippet of up to 1,000 bytes per match, are saved on the package version in the database. A scan that could not finish or be saved keeps its text in the object store under `pending-malware-scan/alpine-apk-fetch-processor/` for up to 3 days and is scanned again after a day.

## Scheduling

Keep the published hourly schedule, `15 * * * *`. Each run downloads both indexes in full (a few megabytes) and then fetches only new builds, so frequent runs keep each batch small. Runs never overlap: a run still going blocks the next. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler.

## Hardware

The published CPU and memory fit; the indexes are parsed in memory. `/tmp` use is small and network volume is a few megabytes plus one small recipe per new build. The first run starts 72 hours before now, which after a large edge rebuild can be thousands of packages; whatever the run does not reach in its budget is picked up by the next run. Growth is one package-version record per new build plus rare advisories.

## Depends on and feeds

- Nothing must run first. Without the GitHub App credentials the task runs and skips GitHub enrichment.
- Feeds [malscan-stix-processor](/onprem/processors/malscan-stix-processor/) and [summary-processor](/onprem/processors/summary-processor/) (`/v2/malware-trends`).

## Use cases

- Check Alpine packages in container images: `vulnesis scan --block-malware`, pointed at your vdb-api with `VULNESIS_API_URL`, reads these advisories through `cli.sca`.
- See the newest edge version of a package with `/v2/packages/search`.
- In Vulnesis's hosted Resolve Platform, the same data drives Package Firewall package intelligence.
