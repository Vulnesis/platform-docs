---
title: "Attack surface liveness check"
nav: "Surface liveness"
description: "Probes the public endpoints organisations proved they own with a credential-free GET, HEAD or OPTIONS and records whether each still answers."
order: 956
group: "Derived and organisation data"
sources: ["processors.json@20b53560"]
checked: ["vdb-manager@22732d1a", "vdb-api@9551ff24"]
updated: "16 Dec 2026"
recommendedSchedule: "0 */6 * * *"
rawEndpoint: "none"
---
This processor checks, from the network it runs in, whether the public routes and hosts in an organisation's attack-surface inventory still answer, and records live, gone, auth required or unreachable for each. On a self-hosted install it normally finds nothing to probe; see Processing conditions.

## At a glance

<!-- processors-json:generated -->
| | |
|---|---|
| Task | `surface-liveness-processor` |
| Image | `go-processors:surface-liveness-processor-<commit>` from your registry |
| Acquisition | derived (reads the database) |
| Published schedule | `0 */6 * * *` UTC, every 6 hours from 00:00 |
| CPU and memory | 0.5 vCPU, 1 GiB (request and limit) |
| Run time | about 20 min expected; stopped after 80 min |
| Required credentials | none |
| Optional credentials | none |
| AI | optional, only where this page says it is used; see [AI](/onprem/components/ai/) |
| Runs as | uid 65532, non-root |

Current at vdb-manager `20b535608311`. The values change with each release: read the task's entry in the live [processors.json](https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json) for the current ones.
<!-- /processors-json:generated -->

## Source

The input is your own database: attack-surface elements (public routes, API operations and public hosts) that an organisation registered, limited to hosts for which the organisation either proved ownership or explicitly authorised probing. Each run takes up to 20,000 elements.

Outbound hosts: whatever hosts your organisations registered, over HTTPS on port 443. The egress allow-list therefore depends on your data; if you restrict egress, add those hosts or expect them to read as unreachable.

## Licence and passthrough

No third-party content is collected; only the HTTP status, any `WWW-Authenticate` challenge and the latency of each probe are kept. Nothing is served by the public API.

## Data mapping

| Upstream field | API field | Route |
|---|---|---|
| HTTP status, `WWW-Authenticate` header, latency | not served (stored observation per host, method and path) | none |
| `401` or `403`, or an auth challenge | not served (element liveness `auth_required`) | none |
| `2xx` or `3xx` | not served (element liveness `live`) | none |
| `404` or `410` | not served (element liveness `gone`) | none |
| No response | not served (element liveness `unreachable`) | none |

## Processing conditions and source shortcomings

- Only hosts with verified ownership or authorised probing are touched. Elements marked internal, or already gone, are skipped.
- A probe is one GET, HEAD or OPTIONS with no credentials and no body; other declared methods are probed with OPTIONS, and path parameters are filled with `1`. Redirects are not followed, so a `3xx` counts as live.
- The client refuses any address that is not public unicast (loopback, private ranges, link-local and cloud metadata, carrier-grade NAT, NAT64 and 6to4 wrappers of those), checked after DNS resolution. Internal hosts are never checked from here.
- `SURFACE_LIVENESS_DRY_RUN=true` logs what would be recorded and writes nothing.
- On a self-hosted install, the attack-surface inventory and the ownership proofs are created by the hosted Resolve Platform's own service, which is not part of the self-hosted stack, and vdb-api has no route that creates them. The processor then reports no work on every run.
- Shortcoming: a host that answers every path with `200` (a single-page app or catch-all) always reads as live.
- Shortcoming: the probe runs from wherever the processor runs; a host that allows only certain source addresses reads as unreachable from yours.

## API endpoints

- None read the result. `/v2/cli.surface-targets` lists the registered elements for the CLI to check from inside your network, and `/v2/cli.surface-observations` accepts what the CLI saw; neither returns this processor's liveness verdicts.

**Raw endpoint:** none: this processor archives nothing.

## Scheduling

Recommended `0 */6 * * *`, the published schedule, if you have elements to probe: endpoints change state slowly, and four checks a day bound the traffic to your hosts. Otherwise switch it off with `PROCESSORS_DISABLED`; it does nothing on a standard self-hosted install. To change the schedule, edit it where your fork of onprem-k3s renders the processor CronJobs (onprem-k3s has no per-task schedule setting), or set it in your own scheduler. Runs never overlap; the processor also takes a short database lock. Every run probes every eligible element again, so frequency multiplies the requests your hosts receive.

## Hardware

The published CPU and memory fit. No scratch disk. Each probe has a 5-second connect and 15-second total timeout and runs one at a time, so the run time is set by the number of unreachable hosts. Network volume is one small request per element. Database growth is one observation row per host, method and path, updated in place.

## Depends on and feeds

- Needs an attack-surface inventory with ownership proofs; no processor in the manifest creates one.
- Nothing in the self-hosted stack consumes its output.

## Use cases

- On a standard self-hosted install, none: disable it. If you populate the inventory yourself, it gives an outside-in view of which registered endpoints still answer.
- Inside your network, use the CLI against `/v2/cli.surface-targets` instead, which can reach internal hosts this processor refuses to probe.
