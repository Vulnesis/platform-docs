---
title: "3. Get registry access"
nav: "3. Registry"
description: "Get the organization UUID and key that pull the images from the Vulnesis registry, set them, and confirm a pull works."
order: 4
sources: ["onprem-k3s/README.md", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@a194b46"]
updated: "23 Dec 2026"
---
The VDB API and processor images are pulled from `packages.vulnes.is/vulnesis` with a credential tied to the Self-hosted licence.

## Before you start

- The [Self-hosted licence](/onprem/get-started/access/) on your Vulnesis organization.
- A Vulnesis admin, who provisions an API key on an account linked to that organization and licensed for the images.

## Steps

1. Ask your Vulnesis admin for the organization UUID and its key.
2. Set the UUID as `onprem.images.registryUsername` / `REGISTRY_USERNAME` and commit it.
3. Store the key in your secret manager. It goes into the host's secrets file as `REGISTRY_PASSWORD` at [step 5](/onprem/install/5-provision/). Never commit it.
4. Choose the image versions. `onprem.images.vdbApiTag` / `VDB_API_TAG` and `onprem.images.processorsTag` / `PROCESSORS_TAG` default to `main`, the newest build. For a repeatable deployment, set each to a commit: a vdb-api commit for the API, a vdb-manager commit for the processors. With a full commit or an exact version, the VDB API and notify restart from the copy already on the server, including after a reboot, while the registry is unreachable; with `main` or another moving tag, a restarted pod needs the registry. A server that has never pulled the image, or has had it cleaned up, needs the registry either way.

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
