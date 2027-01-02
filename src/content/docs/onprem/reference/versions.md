---
title: "Versions"
description: "The self-hosted versions you can install, what each contains, the settings that select one, and how long a version stays available."
order: 2
sources: ["releases.json@1.1.0"]
checked: ["vdb-manager@4dd32ad8", "onprem-k3s@2ca6f83"]
updated: "2 Jan 2027"
generated: true
---
A self-hosted version is one tested set: the VDB API, the processors, the notification service and the deployment repository. The current version is **1.1.0**, released 2 Jan 2027.

## Choose a version

| Name | Follows | Now |
|---|---|---|
| `latest` | the newest version | 1.1.0 |
| `1.1` | the newest 1.1 version | 1.1.0 |
| `1.1.0` | this exact version | 1.1.0 |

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
| 1.1.0 | 2 Jan 2027 | `0f8ad56908cd` | `223cc687d1c1` | `4dd32ad8d2a2`, 164 images | `2ca6f837b4c0` |

Each part is shown by its commit. Digests, to verify a pull:

| Image | Digest |
|---|---|
| `vdb-api:1.1.0` | `sha256:c679323f1842a45334daea1c252dde1991c8e2f42c8b6c3145a2edc5ac1955fe` |
| `notify:1.1.0` | `sha256:29d808e52953196a54030b4601eac09a31324337b8fec366415361d9cec585c7` |

## How long a version stays

The newest version of the current major and the newest version of the previous major stay available. Every other version is withdrawn as soon as a newer one replaces it, without a grace period. For example, when 2.5.0 is released, 2.4 and every 2.4 version are withdrawn: an install pinned to one of them must move to a newer version, or pull from its own mirror. To mirror the images, see [Access](/onprem/get-started/access/#pulling-the-images).

Current at 1.1.0. The live list is [releases.json](https://vulnes.is/marketing/downloads/onprem-k3s/releases.json).
