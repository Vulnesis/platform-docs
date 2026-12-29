---
title: "3. Get registry access"
nav: "3. Registry"
description: "Get the organization UUID and key that pull the images from the Vulnesis registry, set them, and confirm a pull works."
order: 4
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@a194b46"]
updated: "29 Dec 2026"
---
The VDB API and processor images are pulled from `packages.vulnes.is/vulnesis` with a credential tied to the Self-hosted licence.

## Before you start

- The [Self-hosted licence](/onprem/get-started/access/) on your Vulnesis organization.
- A Vulnesis admin, who provisions an API key on an account linked to that organization and licensed for the images.

## Steps

1. Ask your Vulnesis admin for the organization UUID and its key.
2. Set the UUID as `onprem.images.registryUsername` / `REGISTRY_USERNAME` and commit it.
3. Store the key in your secret manager. It goes into the host's secrets file as `REGISTRY_PASSWORD` at [step 5](/onprem/install/5-provision/). Never commit it.
4. Choose the image versions. `onprem.images.vdbApiTag` / `VDB_API_TAG` and `onprem.images.processorsTag` / `PROCESSORS_TAG` default to `main`, the newest build. For a repeatable deployment, set each to a release, such as `1.0.0`, or to a commit: a vdb-api commit for the API, a vdb-manager commit for the processors. With a full commit or an exact version, the VDB API and notify restart from the copy already on the server, including after a reboot, while the registry is unreachable; with `main` or another moving tag, a restarted pod needs the registry. A server that has never pulled the image, or has had it cleaned up, needs the registry either way.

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

## Check

From any machine with a container tool, log in to `packages.vulnes.is` with the UUID as the username and the key as the password, then pull `packages.vulnes.is/vulnesis/vdb-api:main`.

| Response | Meaning |
|---|---|
| 401 | wrong or missing credential |
| 402 | the organization has no Self-hosted licence |
| 503 | the registry is briefly unavailable; retry |

## Alternatives

Mirror the images into your own registry and set `onprem.images.registry` / `REGISTRY` to it. The host then pulls only from your registry, which suits a site with no outbound route to Vulnesis. [Access](/onprem/get-started/access/#pulling-the-images) lists the image names.

## Next

[4. Prepare the hardware and NixOS host](/onprem/install/4-host/)
