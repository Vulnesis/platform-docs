---
title: "Access and licensing"
nav: "Access"
description: "Who may pull the self-hosted images, how the Self-hosted licence is obtained, and what a failed image pull means."
order: 2
sources: ["onprem-k3s/README.md", "vdb-api /v2/raw routes"]
checked: ["onprem-k3s@a194b46"]
updated: "30 Dec 2026"
---
## The Self-hosted licence

Pulling the VDB API and processor images needs the **Self-hosted licence** on your Vulnesis organization.

- **Enterprise**: included in an Enterprise subscription.
- **Any other plan**: there is no list price and no self-serve checkout. Each licence is negotiated for your deployment. [Ask for a quote](https://www.vulnes.is/pricing) and Vulnesis grants the licence to your organization once agreed.

The licence covers the images and `processors.json`. The data the processors collect comes from its publishers under their own terms: each processor page has a **Licence and passthrough** section, and the [licensing appendix](/vdb-api/sources/licensing/) groups the sources by terms.

## Pulling the images

| Setting | Value |
|---|---|
| Registry | `packages.vulnes.is/vulnesis` |
| Username | your Vulnesis organization UUID |
| Password | your organization key (the credential you use for packages.vulnes.is) |
| Images | `vdb-api:<tag>`, `go-processors:<task>-<vdb-manager commit>` for each task in `processors.json`, and `notify:<tag>` when [notifications](/onprem/components/notifications/) are on |

[Images and releases](/onprem/install/images/) covers getting, setting and checking the credential. In a fork of onprem-k3s the username is `REGISTRY_USERNAME` in your config and the password is `REGISTRY_PASSWORD` in the host's secrets file; they become the pull secret for the API and processor namespaces.

| Pull response | Meaning |
|---|---|
| 401 | Wrong or missing credential |
| 402 | The organization has no Self-hosted licence (header `X-Vulnetix-Firewall-Required-Addon: onprem-licence`) |
| 503 | The licence check or image store is briefly unavailable; retry |

You may mirror the images into your own registry and pull from there, which also suits air-gapped sites. `processors.json` is public and needs no credential: `https://vulnes.is/marketing/downloads/onprem-k3s/processors/main.json`, or `…/<vdb-manager commit>.json` for a pinned release.

## API plans on your own install

Your VDB API issues its own organization keys, and each organization has a plan (Community, Pro, Business or Enterprise) that applies the same field and route gates as the hosted API. The reference deployment creates organizations on Enterprise unless told otherwise. Raw source routes need Business or above.
