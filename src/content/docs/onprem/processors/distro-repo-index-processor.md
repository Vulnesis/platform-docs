---
title: "Linux distribution repository index"
nav: "Distro repo index"
description: "Which binary package versions each Linux distribution release carries, per repository and architecture, read from the package repositories."
order: 316
group: "Linux distributions"
sources: ["processors.json@20b53560", "https://dl-cdn.alpinelinux.org/alpine/"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "23 */6 * * *"
rawEndpoint: "none"
---
`distro-repo-index-processor` reads the package indexes of Linux distribution repositories and records which binary package versions each release offers. Safe Harbour uses this list to recommend only OS package versions the target release can actually install.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `distro-repo-index-processor` |
| Image | `go-processors:distro-repo-index-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `23 */6 * * *` UTC, every 6 hours from 00:23 |
| CPU and memory | 1 vCPU, 2 GiB (request and limit) |
| Run time | about 120 min expected; stopped after 480 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The processor reads repository metadata published by each distribution's mirrors. The list of repositories is built into the image and cannot be changed by configuration:

- apk `APKINDEX.tar.gz`: Alpine (main, community; several releases), Wolfi, Alpaquita.
- deb `Packages.xz`: Debian (release, updates, security), Ubuntu (main and universe; release, updates, security).
- rpm `repodata/repomd.xml` and its primary metadata: Red Hat UBI, Red Hat Hardened Images, Rocky Linux, AlmaLinux, Oracle Linux, Amazon Linux 2023, Fedora (current and archived), openSUSE Leap.
- pacman `core.db`, `extra.db`: Arch Linux (x86_64 only).

Each release line is read for `amd64` and `arm64` where the mirror has both. Indexes change whenever a distribution ships an update.

Egress hosts: `dl-cdn.alpinelinux.org`, `packages.wolfi.dev`, `packages.bell-sw.com`, `deb.debian.org`, `archive.ubuntu.com`, `security.ubuntu.com`, `ports.ubuntu.com`, `cdn-ubi.redhat.com`, `packages.redhat.com`, `dl.rockylinux.org`, `repo.almalinux.org`, `yum.oracle.com`, `cdn.amazonlinux.com` and the mirrors its mirror list names, `dl.fedoraproject.org`, `archives.fedoraproject.org`, `download.opensuse.org`, `geo.mirror.pkgbuild.com`. Ubuntu is fetched over plain HTTP. There is no git clone.

## Licence and passthrough

Repository indexes are public package metadata. No advisory text is stored. The data is used to choose versions; it is not served as records of its own. Check each distribution's mirror terms if you republish the list.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| release line (purl `distro=` qualifier, for example `alpine-3.20`, `debian-12`, `redhat-9`) | `distro` (request and response) | `/v2/packages/safety-matrix` |
| package name (apk `P:`, deb `Package`, rpm `name`, pacman `%NAME%`) | `packageName` | `/v2/packages/safety-matrix` |
| version (apk `V:`, deb `Version` with epoch, rpm epoch, version and release) | `versions[]`, `picks` | `/v2/packages/safety-matrix`, `/v2/packages/safety-matrix/bulk` |

## Processing conditions and source shortcomings

- apk, deb and pacman indexes are requested conditionally (ETag, Last-Modified); rpm repositories are skipped when the primary checksum has not moved. An unchanged repository costs one small request.
- A version that leaves a repository is marked removed, not deleted, and returns to present if it comes back.
- An index that lists no packages is treated as a broken mirror: the error is recorded and the known packages are kept.
- A failed repository does not stop the run; the run fails only when every repository failed.
- Only binary packages are kept: no file lists, descriptions or dependencies.
- Shortcoming: history starts at the first run. A build that left a repository before then is unknown.
- Shortcoming: full RHEL repositories need an entitlement and are not read, only UBI. Arch Linux ARM and BellSoft Hardened Containers are not covered. Alpaquita lists musl and glibc repositories under one release, so a pick may name a build only the other libc has.
- Shortcoming: advisories are still matched per distribution family, not per release; the response says so with `releaseScoped` false.

## API endpoints

- `/v2/packages/safety-matrix` with `distro` and `arch` (default `amd64`): candidate versions limited to those the release carries. The response's `distro` object names the release it resolved to, or null when the release is not indexed.
- `/v2/packages/safety-matrix/bulk`: the same for a batch.

**Raw endpoint:** none: indexes are read and discarded; nothing is archived to the object store.

## Scheduling

Recommended `23 */6 * * *`, the published schedule: distributions publish updates through the day, and an unchanged repository is one conditional request, so frequent runs are cheap. To change it, edit the schedule where your fork of onprem-k3s renders the processor CronJobs (it has no per-task schedule setting; `PROCESSORS_DISABLED` only switches tasks off), or in your own scheduler. Runs never overlap. A run that reaches its time budget stops and the remaining repositories are read next time.

## Hardware

The published CPU and memory fit: one repository's package list is held in memory at a time, and the largest (Ubuntu universe, Fedora) hold tens of thousands of packages. The first run downloads every index, several hundred MB in total; later runs download only changed ones. Nothing is written to disk beyond `/tmp`. Expect hundreds of thousands of package version entries after the first run, growing slowly.

## Depends on and feeds

No prerequisites. The distribution advisory processors ([Alpine](/onprem/processors/alpine-json-processor/), [Ubuntu](/onprem/processors/canonical-git-processor/), [Red Hat](/onprem/processors/redhat-csaf-processor/), [Rocky Linux](/onprem/processors/rocky-linux-json-processor/), [Wolfi](/onprem/processors/wolfi-json-processor/) and others) say which versions are fixed; this index says which versions exist. Safe Harbour combines the two.

## Use cases

- Safe Harbour picks for OS packages that the target release can install, through `/v2/packages/safety-matrix` against your vdb-api.
- Any client pointed at your vdb-api (the CLI uses `VULNESIS_API_URL`) gets release-scoped picks only from the safety-matrix routes; the Safe Harbour picks in `cli.sca` with `--sca-autofix` are not release-scoped.
- In Vulnesis's hosted Resolve Platform, container curation uses it to pin base-image package versions in migration guides.
