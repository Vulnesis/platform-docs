---
title: "5. Provision the cluster"
nav: "5. Provision"
description: "Build the host from the Nix flake, add the registry key, and watch the database, object store, API and processors start in order."
order: 6
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/nix/modules/stack.nix"]
checked: ["onprem-k3s@a194b46"]
updated: "26 Dec 2026"
---
One command builds the host from the repository's Nix flake and your host file. The stack then starts by itself.

## Before you start

- Your host file is complete and committed ([step 2](/onprem/install/2-customise/)).
- You hold the registry key ([step 3](/onprem/install/3-registry/)).
- `ssh root@HOST_ADDRESS` works ([step 4](/onprem/install/4-host/)).

## Steps

1. Run `just nixos-install root@HOST_ADDRESS`. It copies your checkout, with your host file, to the host and switches the host to it. The host's flake combines three things: the configuration the NixOS installer wrote, the onprem module, and your host file. The log is `/var/log/onprem-deploy.log` on the host.
2. Log in as the operator with `ssh vdb1`. Root SSH is now off.
3. Add the registry key: write a line `REGISTRY_PASSWORD=` followed by the key to the standard input of `just secret-add`. The key is stored in the host's secrets file and does not appear on a command line.
4. Run `just secrets-sync`, then `just up api processors`.
5. Follow the start with `just logs` and `just nixos-status`.

The stack starts in this order, and each part waits for the parts it needs:

| Order | Part | What starts |
|---|---|---|
| 1 | base | namespaces |
| 2 | operator | the CloudNativePG operator |
| 3 | db | the [Postgres](/onprem/components/postgresql/) cluster and schema migrations |
| 4 | pgfast | the [fast tablespace](/onprem/administer/fast-tablespace/), when it is on |
| 5 | s3 | [Garage](/onprem/components/object-store/), its buckets and keys |
| 6 | secrets | Kubernetes Secrets from the host's secrets file |
| 7 | api | cert-manager, the [VDB API](/onprem/components/vdb-api/) and its gateway |
| 8 | notify | the [notification service](/onprem/components/notifications/), when it is on |
| 9 | tunnel | the [Cloudflare Tunnel](/onprem/networking/cloudflare-tunnel/) connector, when it is on |
| 10 | backup | Postgres WAL archiving and base backups, when they are on |
| 11 | processors | one CronJob per enabled [processor](/onprem/components/processors/); a task missing a required credential is suspended |

Optional parts run only when turned on, among them [Postgres backups](/onprem/administer/backups/).

The first start pulls every image.

## Check

- `just verify host` and `just verify s3` each pass.
- `just db status` shows the database cluster healthy. `just verify db` also needs the database certificate, which arrives with DNS at step 8.
- `just k get pods -A` shows no pod in `ImagePullBackOff`. A pod in that state means the registry username or key is wrong: correct it and run `just secrets-sync`.

The API and processor checks come in [step 8](/onprem/install/8-dns-and-checks/), after DNS.

## Later changes

Edit the host file, or merge a newer upstream release, then run `just nixos-switch`. To go back, run `sudo nixos-rebuild switch --rollback` on the host, or check out the previous commit and run `just nixos-switch` again. Nothing upgrades the host on its own.

`just up` followed by a part name re-runs that part. Every part is safe to re-run.

## Other Linux

Run `just test`, then `just host-install` and `just verify host`, then `just up`. `just host-install` installs k3s, the gateway and the firewall rules; `just up` starts the same parts, in this order. A config change is applied by running `just up` again.

## Next

[7. Create your organization and keys](/onprem/install/7-organisation/). [Seeding](/onprem/install/6-seed/) isn't available yet.
