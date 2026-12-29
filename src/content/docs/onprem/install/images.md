---
title: "Images, releases and registry access"
nav: "Images and releases"
description: "Choose image versions: main, a release or a commit. Check the registry login, or mirror the images to your own registry."
order: 10
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@a194b46"]
updated: "30 Dec 2026"
---
The VDB API and processor images are pulled from `packages.vulnes.is/vulnesis` with a credential tied to the Self-hosted licence.

The registry UUID and key come from your Vulnesis admin ([step 1](/onprem/install/1-prepare/)). Set them in [step 3](/onprem/install/3-configure/) and [step 4](/onprem/install/4-install/).

## Versions

`onprem.images.vdbApiTag` / `VDB_API_TAG` and `onprem.images.processorsTag` / `PROCESSORS_TAG` default to `main`, the newest build. For a repeatable deployment, set each to a release, such as `1.0.0`, or to a commit: a vdb-api commit for the API, a vdb-manager commit for the processors. With a full commit or an exact version, the VDB API and notify restart from the copy already on the server, including after a reboot, while the registry is unreachable; with `main` or another moving tag, a restarted pod needs the registry. A server that has never pulled the image, or has had it cleaned up, needs the registry either way.

## Releases

A release is a set of image versions that belong together. The first is 1.0.0 (29 December 2026). Use one name for every image tag, `notifyTag`, `firewallTag` and `aiFirewallTag` included:

| Tag | Follows |
|---|---|
| `1.0.0` | that release, and nothing newer |
| `1.0` | the newest 1.0 release |
| `latest` | the newest release |
| `main` | the newest build, released or not |

The [release list](https://vulnes.is/marketing/downloads/onprem-k3s/releases.json) gives each release's commits and image digests, and the onprem-k3s commit it was made with.

```nix
onprem.images = {
  vdbApiTag = "1.0.0";
  processorsTag = "1.0.0";
  notifyTag = "1.0.0";
};
```

## Check a login

From any machine with a container tool, log in to `packages.vulnes.is` with the UUID as the username and the key as the password, then pull `packages.vulnes.is/vulnesis/vdb-api:main`.

| Response | Meaning |
|---|---|
| 401 | wrong or missing credential |
| 402 | the organization has no Self-hosted licence |
| 503 | the registry is briefly unavailable; retry |

## Your own registry

Mirror the images into your own registry and set `onprem.images.registry` / `REGISTRY` to it. The host then pulls only from your registry, which suits a site with no outbound route to Vulnesis. [Access](/onprem/get-started/access/#pulling-the-images) lists the image names.
