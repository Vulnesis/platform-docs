---
title: "Malware IOC STIX feed publisher"
nav: "Malscan STIX"
description: "Publishes the malicious-package C2 and exfiltration indicators in your VDB as per-ecosystem STIX 2.1 bundles in your object store."
order: 709
group: "Known exploited and threat activity"
sources: ["processors.json@7c297161"]
checked: ["vdb-manager@64b45730", "vdb-api@eb3f16f"]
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

Current at vdb-manager `6ca6c55edd09`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

There is no upstream publisher. The inputs are indicators already stored by other processors: indicators extracted by the registry malware scanners, the OSS malicious packages processor, and OpenSourceMalware threat reports. The processor first refreshes its host list from those indicators, then builds the feeds. It needs no outbound internet access, but it does need write access to the object store named by `S3_BUCKET_NAME`; without an object store it exits with an error.

### Which hosts are published

A host is published as malicious only when a source names the host itself as malicious:

- a standing OpenSSF malicious-packages record whose text names the host;
- a report that such a record, or a `vulnetix` record, cites for that host (a general page such as a blog's start page, a paste archive or an hourly list does not count);
- an OpenSourceMalware threat that names the host as the malware's own endpoint (`c2Endpoint`, `exfil-*`, `oastEndpoints`, `webhookServices`).

Not published: a host that a scan (registry scanners, `vulnesis malscan`, an organisation's own indicators) only found in a package, a name OpenSourceMalware only lists among those in the package, a name without a top-level domain, and a site in the top 100,000 of the Majestic Million or a host its owner runs under it. A full URL needs a source that names that URL; a URL whose host alone is published goes under review. A record that was rejected or withdrawn is no source. Decisions in the processor's `reviewed.tsv` override all of this: `confirm` publishes, `review` moves to the list under review, and a revoke withholds.

Every host stays in `MalwareHost`. To see what a run would publish and why, run the binary with `-preview <folder>`: it writes the files and a `report.tsv` with one line per host to the folder, and writes nothing to the bucket or the database.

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
| Hosts and URLs nobody confirmed, all ecosystems, named `Under review: ...`, label `under-review`, `indicator_types` `unknown`, `confidence` 0 | One bundle; do not match against it | `malscan-stix/under-review.stix.json` |
| Indicators once published, in a feed or under review, that are now in neither | The indicator as published, same `id`, with `revoked: true`, the reason in `description` and a later `modified` | `malscan-stix/revoked.stix.json` |
| Feed list with URL, SHA-256, indicator count | `index.json` `feeds` | `malscan-stix/index.json` |
| The two lists above, each with `"match": false` | `index.json` `under_review` and `revocations` | `malscan-stix/index.json` |
| Highest indicator count per hour of the last 24 hours | `index.json` `recent_counts` | `malscan-stix/index.json` |

## Processing conditions and source shortcomings

- Indicators linked to several ecosystems are written to each; indicators outside a recognised ecosystem go to the `generic` feed.
- Benign hosts (registry, CDN, standards and documentation domains, reserved and placeholder IPs) are dropped from the feeds.
- Output is deterministic: a feed's bytes and checksum change only when its indicator set changes.
- Nothing is archived; the bundles themselves are the output.
- The feed URLs written into `index.json` point at `https://vulnes.is/malscan-stix/`, not at your own object store. If you serve the files to your own tools, rewrite the URLs or serve them under a path that matches.
- Only changed files are uploaded: a feed whose hash is in the previous `index.json` and whose stored object has the same bytes is left alone. Without a previous index every file is written. `index.json` is written on every run and lists exactly the current feeds, so a feed with no indicators left drops out of it.
- A revoked entry stays in `revoked.stix.json` until the indicator is published again. Its reason never says a host is harmless. Revocations are written before the feeds, and a run stops if it cannot list the bucket or read the previous revocations.
- An indicator that moves from a feed to the list under review is not revoked; it only leaves the feed.
- A feed left without indicators keeps its file, empty, and drops out of `index.json`.
- A run writes nothing and fails when it would remove more than 10% and more than 20 indicators from the feeds or the list under review, or leave the feeds that much below the highest count in `recent_counts`. When such a removal is right, run once with `MALSCAN_STIX_ALLOW_REMOVALS=1`; do not set it on the schedule.
- No login, access token or email address is published. A URL holding a Telegram, Discord or Slack secret, or program code, is published as a `LIKE` pattern up to that part; malscan reads only `=` patterns but still matches the host.
- The feeds are only as good as the malware processors you run: a host is published only when one of their records or reports names it.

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
- Apply `revoked.stix.json` to a blocklist you imported: remove each entry by its STIX `id`. See [Threat-intel definitions](/malware/guides/threat-intel/#the-vulnesis-stix-feed).
