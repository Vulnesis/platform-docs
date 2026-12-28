---
title: "Self-hosted data platform"
nav: "Overview"
description: "Run the Vulnesis vulnerability database on your own Kubernetes: Postgres with an object store, the VDB API, and the processors you choose."
order: 1
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md", "processors.json@7c297161"]
checked: ["onprem-k3s@a194b46", "vdb-manager@7c297161", "vdb-api@eb3f16f"]
updated: "28 Dec 2026"
---
The self-hosted data platform is the Vulnesis Vulnerability Database running in your own infrastructure. Processors fetch public vulnerability, exploit, package and threat data from its publishers and write it to Postgres and an S3 object store. The VDB API serves that data on a domain you choose, to API keys you issue. Vulnesis supplies container images and a list of processors; you run them, schedule them and own the data. Nothing at runtime calls a Vulnesis service.

These pages are for the administrators who run it. They describe each component as an image with a contract (environment, credentials, storage, schedule), so they apply whether you deploy with your fork of onprem-k3s or with your own tooling.

## Access

The images are served from `packages.vulnes.is/vulnesis` to organizations that hold the **Self-hosted licence**. It is included in an **Enterprise** subscription. Otherwise it has no list price: each licence is negotiated, so [ask for a quote](https://www.vulnes.is/pricing). See [Access and licensing](/onprem/get-started/access/).

## Included and not included

| Included | Not included |
|---|---|
| Postgres (CloudNativePG in the reference deployment), with the schema as versioned migrations | The Resolve Platform web app and its own API |
| An S3 object store (Garage in the reference deployment) for archived upstream files, exploits and detection content | Software Factory, Guardian SIEM |
| The VDB API image, with local organization API keys | An identity provider: keys are issued and checked by the VDB API itself |
| One image per processor, and `processors.json`, the published list of tasks, schedules and resources | Vulnesis-hosted AI: AI features use [your own endpoints](/onprem/components/ai/), or stay off |
| The onprem-k3s reference deployment, which you fork and customise | Tasks marked `enabled: false` in the published manifest |
| Optional bring-your-own AI for enrichment and decision models | Analytics, telemetry and any call home |
| Optional [Package Firewall](/onprem/components/package-firewall/): the registry proxy, managed by command or policy file | The Package Firewall web console |
| Optional [AI Firewall](/onprem/components/ai-firewall/): the gateway, managed by command or policy file | The AI Firewall web console |

## What the data is for

- **Software composition analysis**: match packages and versions to advisories across ecosystems and Linux distributions, with fixed versions and the safest version to move to.
- **Prioritisation**: known-exploited catalogues, EPSS and other scores, exploit availability and in-the-wild sightings for each vulnerability.
- **Remediation**: distribution patches, registry fixes, upstream commits, workarounds and remediation plans.
- **Detection and defence**: Snort, Suricata, YARA and Nuclei content, ATT&CK mappings, virtual patches and countermeasures.
- **Lifecycle and supply chain**: end-of-life dates, malicious package reports and threat-actor attribution.
- **Source archive**: the upstream files as fetched, kept in your object store for audit or your own processing.

The [VDB API endpoint reference](/vdb-api/reference/endpoints/) lists every route. Each processor page says which routes its data appears in.

## How Vulnesis products use it

- **CLI**: set `VULNESIS_API_URL` to your VDB API and `vulnesis scan` enriches its SCA findings from your data in one round trip (vulnerabilities, KEV, EPSS, reachability, Safe Harbour versions, end of life, malware), enforces build gates such as `--block-eol`, and `vulnesis vdb …` commands query every public route.
- **Resolve Platform** (hosted only): the same data drives the Lookup console, Safe Harbour version picks, the Remediation Planner, KEV listings and exploit trends. The web app is not part of the self-hosted platform.

## How to install

1. [Clone and review the repository](/onprem/install/1-repository/), after sending Vulnesis your GitHub handles to receive fork rights.
2. [Customise it for your site](/onprem/install/2-customise/) in your own fork.
3. [Get registry access](/onprem/install/3-registry/) from a Vulnesis admin.
4. [Prepare the hardware and a NixOS host](/onprem/install/4-host/).
5. [Provision the cluster](/onprem/install/5-provision/) from the Nix flake.
6. [Backfill with the processors](/onprem/install/backfill/). [Seeding](/onprem/install/6-seed/) isn't available yet: contact us before you plan an installation that needs existing data.
7. [Create your organization and keys](/onprem/install/7-organisation/).
8. [Set up DNS, add source credentials and run the checks](/onprem/install/8-dns-and-checks/). A [Terraform sample](/onprem/networking/dns-terraform/) creates the records on Cloudflare.

The [install overview](/onprem/install/overview/) shows who does each step and what it depends on. [Networking](/onprem/networking/overview/) covers ports, DNS and remote administration, and [Observability](/onprem/observability/overview/) covers monitoring.

## Two ways to deploy

1. **Fork onprem-k3s.** A single-host k3s deployment with Postgres, the object store, the VDB API, TLS and every processor as a CronJob. You must customise the fork: host, domain, TLS, credentials, processor selection and budgets. See [Deployment paths](/onprem/get-started/deployment-paths/).
2. **Run the images yourself.** Use the component contracts: [Postgres](/onprem/components/postgresql/), [object store](/onprem/components/object-store/), [VDB API](/onprem/components/vdb-api/) and [processors](/onprem/components/processors/).

Size the host from [Hardware](/onprem/get-started/hardware/), then choose processors from the [catalogue](/onprem/reference/processor-catalogue/).
