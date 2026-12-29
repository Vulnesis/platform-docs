---
title: "Versions"
description: "The self-hosted versions you can install, what each contains, the settings that select one, and how long a version stays available."
order: 2
sources: ["releases.json@1.0.0"]
checked: ["vdb-manager@c6395d1f", "onprem-k3s@a0c8a19"]
updated: "29 Dec 2026"
generated: true
---
A self-hosted version is one tested set: the VDB API, the processors, the notification service and the deployment repository. The current version is **1.0.0**, released 29 Dec 2026.

## Choose a version

| Name | Follows | Now |
|---|---|---|
| `latest` | the newest version | 1.0.0 |
| `1.0` | the newest 1.0 version | 1.0.0 |
| `1.0.0` | this exact version | 1.0.0 |

An exact version never changes. The other names move when a version is released. `stable` is the newest version of the previous major, and is published with the second major version.

Set all three to the same name:

| NixOS option | Variable |
|---|---|
| `onprem.images.vdbApiTag` | `VDB_API_TAG` |
| `onprem.images.processorsTag` | `PROCESSORS_TAG` |
| `onprem.images.notifyTag` | `NOTIFY_TAG` |

Settings: [Customisation](/onprem/administer/customisation/#images-and-registry). Credentials: [Images and releases](/onprem/install/images/).

## What a version number means

| Change | Means |
|---|---|
| Major | an upgrade step for you, such as a schema or settings change |
| Minor | new features |
| Patch | fixes |

## Available versions

| Version | Released | VDB API | Notify | Processors | onprem-k3s |
|---|---|---|---|---|---|
| 1.0.0 | 29 Dec 2026 | `65540aae285b` | `de53699d6500` | `c6395d1f6f8d`, 164 images | `a0c8a19d6ca4` |

Each part is shown by its commit. Digests, to verify a pull:

| Image | Digest |
|---|---|
| `vdb-api:1.0.0` | `sha256:9772642397e40e5baf12d4b81277d43ce98434bd0df9ee5056b9903127343427` |
| `notify:1.0.0` | `sha256:33fa8a8647f296114fa8d825a94178964736ae9260c1e7ad0d8503d830475af9` |

## How long a version stays

The newest version of the current major and the newest version of the previous major stay available. Every other version is withdrawn as soon as a newer one replaces it, without a grace period. For example, when 2.5.0 is released, 2.4 and every 2.4 version are withdrawn: an install pinned to one of them must move to a newer version, or pull from its own mirror. To mirror the images, see [Access](/onprem/get-started/access/#pulling-the-images).

Current at 1.0.0. The live list is [releases.json](https://vulnes.is/marketing/downloads/onprem-k3s/releases.json).
