---
title: "Malware IOC STIX feed publisher"
nav: "Malscan STIX"
description: "Publishes the malicious-package C2 and exfiltration indicators in your VDB as per-ecosystem STIX 2.1 bundles in your object store."
order: 709
group: "Known exploited and threat activity"
sources: ["processors.json@7c297161"]
checked: ["vdb-manager@98949aae", "vdb-api@eb3f16f"]
updated: "24 Dec 2026"
recommendedSchedule: "10 * * * *"
rawEndpoint: "none"
---
This processor fetches nothing from the internet. It collects the network indicators (domains, IP addresses and URLs) that malicious packages in your VDB used for command and control or data exfiltration, and writes them to your object store as STIX 2.1 threat feeds, one set per package ecosystem.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `malscan-stix-processor` |
| Image | `go-processors:malscan-stix-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `0/15 * * * *` UTC, every 15 minutes |
| CPU and memory | 0.25 vCPU, 512 MiB (request and limit) |
| Run time | about 5 min expected; stopped after 60 min |
| Required credentials | none |
| Optional credentials | none |
| AI | receives the LLM gateway, decision model settings and keys, all optional; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `98949aae5936`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

There is no upstream publisher. The inputs are indicators already stored by other processors: indicators extracted by the registry malware scanners, the OSS malicious packages processor, and OpenSourceMalware threat reports. The processor first refreshes its host list from those indicators, then builds the feeds. It needs no outbound internet access, but it does need write access to the object store named by `S3_BUCKET_NAME`; without an object store it exits with an error.

## Licence and passthrough

The feeds are Vulnesis-derived: indicators are normalised, deduplicated, filtered and labelled by Vulnesis. The underlying indicators come partly from OpenSourceMalware, whose terms apply to the indicators it supplied (see [OpenSourceMalware](/onprem/processors/osm-json-processor/)). Before sharing the feeds outside your organisation, check those terms and your Vulnesis licence.

## Data mapping

The output is files, not API fields. Each run writes, under the `malscan-stix/` prefix of your bucket:

| Input | Output | Location |
|---|---|---|
| Malicious domain and IPv4/IPv6 hosts | STIX `indicator` objects with `[domain-name:value = ...]` or `[ipv4-addr:value = ...]` patterns | `malscan-stix/{ecosystem}/dns.stix.json` |
| C2 and exfiltration URLs | STIX `indicator` objects with `[url:value = ...]` patterns | `malscan-stix/{ecosystem}/urls.stix.json` |
| Severity, ecosystem | `labels` (`severity:*`, `ecosystem:*`) | each indicator |
| Originating advisory | `external_references` | each indicator |
| First observation | `valid_from` | each indicator |
| Bundle checksum | `{kind}.sha256` file | beside each bundle |
| Feed list with URL, SHA-256, indicator count | `index.json` | `malscan-stix/index.json` |

## Processing conditions and source shortcomings

- Indicators linked to several ecosystems are written to each; indicators outside a recognised ecosystem go to the `generic` feed.
- Benign hosts (registry, CDN, standards and documentation domains, reserved and placeholder IPs) are dropped from the feeds.
- Output is deterministic: a feed's bytes and checksum change only when its indicator set changes.
- Nothing is archived; the bundles themselves are the output.
- The feed URLs written into `index.json` point at `https://vulnes.is/malscan-stix/`, not at your own object store. If you serve the files to your own tools, rewrite the URLs or serve them under a path that matches.
- Only changed files are uploaded: a feed whose hash is in the previous `index.json` and whose stored object has the same bytes is left alone. Without a previous index every file is written. `index.json` is written on every run and lists exactly the current feeds, so a feed with no indicators left drops out of it.
- The feeds are only as good as the malware processors you run. Indicators extracted automatically from package source include false positives that the benign filter does not catch; treat matches as leads, not verdicts.

## API endpoints

- None. vdb-api does not serve these feeds. Indicators from the same inputs appear through `/v2/vuln/{identifier}/threat-actors` and `/v2/malware/{ecosystem}/{package}`, written by the processors that collect them.

**Raw endpoint:** none: the bundles are written to the object store and not served by the API.

## Scheduling

The published schedule runs every 15 minutes, matching how fast the hosted service republishes its public feed. On a self-hosted install nothing inside the stack reads these feeds (the registry malware scanners deliberately do not load Vulnesis's own index), so hourly is enough unless you push the feeds into a firewall or DNS filter that needs fresher data. To change it in onprem-k3s, set the task's cron in `PROCESSORS_SCHEDULES` (`onprem.processors.schedules` on NixOS); in your own orchestration, set it in your scheduler. Runs never overlap. Every run rebuilds all feeds in full, so cost grows with the indicator count, not with what changed.

## Hardware

The published CPU and memory fit for indicator sets in the hundreds of thousands. No scratch disk beyond `/tmp`. No internet traffic; object-store writes are a few megabytes per run. Database growth is limited to the host list it refreshes.

## Depends on and feeds

Needs indicators from [OSS malware](/onprem/processors/oss-malware-git-processor/), [OpenSourceMalware](/onprem/processors/osm-json-processor/) and the package registry processors (for example [npm](/onprem/processors/npm-json-processor/) and [PyPI](/onprem/processors/pypi-json-processor/)), which run the malware scanners. Nothing in the self-hosted stack consumes its output.

## Use cases

- Load the `dns` and `urls` bundles into a SIEM, DNS filter or proxy that accepts STIX 2.1, to block infrastructure used by malicious packages.
- Verify each bundle against its `.sha256` file and `index.json` before import.
