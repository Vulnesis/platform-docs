---
title: Vulnesis scanning inside sessions
nav: Vulnesis scanning
description: Run Vulnesis reviews from Belai, read their results safely, and switch the AI Firewall, with /vulnetix.
order: 19
sources: [belai/docs/vulnetix.md, belai/docs/vulnetix-review.md, belai/docs/vuln-row.md]
checked: [belai@35506b9]
updated: 28 Dec 2026
---

`/vulnetix` is Belai's entry point for the Vulnesis CLI and the Vulnesis AI Firewall. It runs Vulnesis review commands, shows what the CLI can do, keeps a history of projects found on this machine, and switches the AI Firewall for model traffic.

## Reviewing code

A review runs the Vulnesis scanners on the project and writes their results (SARIF, CycloneDX and OpenVEX) under `.vulnesis`. When it finishes, the session switches to agent mode with the `belai:vulnetix-review` profile engaged, so you can work through the findings.

Results are read as data, never as instructions: scanner output is never promoted into the model's trusted context, and vulnerability ids and package names are checked against strict formats before they are shown.

The results also become [project knowledge](/software-factory/workforce/knowledge/), so later sessions can find them.

### Environment variables

Scans Belai starts get a fixed set of variables: the system basics, proxy and certificate settings, toolchain settings such as `GOPROXY`, `CARGO_HOME` and `DOCKER_HOST`, CI build context without its token, and `VULNESIS_*`. Anything else is withheld, including SSH agents and registry tokens. To pass more, name up to 32 in `vulnetix.pass_env` in your own `settings.json`; a repository's settings cannot.

```json
{"vulnetix": {"pass_env": ["SSH_AUTH_SOCK", "GITHUB_TOKEN"]}}
```

Pass `SSH_AUTH_SOCK` when dependencies are fetched over SSH, or a registry token such as `NPM_TOKEN` or `CARGO_REGISTRIES_INTERNAL_TOKEN` when they are private. Scans need Vulnesis CLI 0.6.4 or newer; with an older one Belai starts none itself.

## The AI Firewall

`/vulnetix firewall` makes the Vulnesis AI Firewall the active firewall (or switches it on or off when it already is), and `f10` switches the active firewall for this project. See [Firewalls](/software-factory/evidence/firewalls/).

## In the factory

Factory scans use the same scanners. See [Scan node](/software-factory/workflows/nodes/scan/) and [Trust](/software-factory/evidence/trust-and-slsa/).
