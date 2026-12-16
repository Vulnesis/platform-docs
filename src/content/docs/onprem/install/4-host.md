---
title: "4. Prepare the hardware and NixOS host"
nav: "4. Host"
description: "Size the machine, install base NixOS, turn on first-boot SSH, find the data disk and choose how you will administer the host remotely."
order: 5
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/hosts/example.nix"]
checked: ["onprem-k3s@a194b46"]
updated: "17 Dec 2026"
---
The host is one x86_64 machine, physical or virtual, running NixOS with a separate data disk.

## Before you start

- A machine that meets [Hardware](/onprem/get-started/hardware/): the data disk decides how fast the database loads and runs.
- The NixOS installer image for x86_64, and console access to the machine.
- Your workstation on a network that reaches the host.

## Steps

1. Create the machine. Give a VM the CPU, memory and disks from [Hardware](/onprem/get-started/hardware/), with the data disk as its own virtual disk on your fastest storage.
2. Install NixOS with the installer, graphical or minimal. Any user name works. Format the data disk in the installer as btrfs (recommended) or ext4 and give it a label. The installer may mount it, or leave that to the host file. Write down the host's address.
3. Turn on SSH. A new NixOS host has it off. On the workstation run `just nixos-ssh-page HOST_ADDRESS`. It serves a temporary page on the workstation, port 8099, that carries only your public key. On the host's console, run the one-line command it prints. Stop the page with Ctrl-C. The workstation's firewall must allow port 8099 from the host.
4. Run `just disks root@HOST_ADDRESS`. It lists the host's disks, labels, UUIDs and mounts.
5. In your host file, set the data disk's device to its `/dev/disk/by-label/` or `/dev/disk/by-uuid/` path. If the installer already mounted the disk elsewhere, bind it into place as the example shows. Declare each filesystem in one place only: the host file or the installer's hardware configuration.
6. Add the host to `~/.ssh/config` on the workstation: `Host vdb1`, `HostName HOST_ADDRESS`, `User ops` (your `onprem.operator.user`) and your identity file.
7. Commit the host file.

## Choose remote administration

Every later command reaches the host over SSH. Decide now how SSH is reached:

| Where you administer from | Use | Details |
|---|---|---|
| The same LAN or a management network | SSH directly | [Management plane](/onprem/networking/management-plane/) |
| Across a WAN or the internet | WireGuard, then SSH inside the tunnel | [Break-glass access](/onprem/networking/break-glass/) |

WireGuard is the better choice across a WAN: one UDP port is exposed and SSH stays off the internet. Set `onprem.wireguard` in the host file now, so the first build in step 5 brings the tunnel up.

## Check

- `ssh root@HOST_ADDRESS` logs in with your key.
- `just disks root@HOST_ADDRESS` shows the data disk at the path in your host file.

## Other Linux

Use any distribution with systemd. Mount the data disk yourself, create a user with sudo and your SSH key, and add the SSH alias.

## Next

[5. Provision the cluster](/onprem/install/5-provision/)
