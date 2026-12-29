---
title: "2. Install NixOS"
nav: "2. NixOS"
description: "Install base NixOS on the host, turn on SSH for your key, and find the data disk."
order: 3
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/nixos-ssh-page"]
checked: ["onprem-k3s@3934434"]
updated: "30 Dec 2026"
---
## Steps

1. Install NixOS (x86_64) with the graphical or minimal installer. Put the data disk on your fastest storage, format it btrfs (or ext4) and label it `onprem`. See [Hardware](/onprem/get-started/hardware/).
2. Turn on SSH for your key. Run this, then run the command it prints on the host's console:

```bash
just nixos-ssh-page HOST_ADDRESS
```

The host fetches the page from port 8099 on your workstation. `docs/operator-manual.md` in your fork shows how to do it by hand.

3. List the host's disks:

```bash
just disks root@HOST_ADDRESS
```

4. Add the host to `~/.ssh/config`:

```text
Host vdb1
    HostName HOST_ADDRESS
    User ops
    IdentityFile ~/.ssh/id_ed25519
```

## Next

[3. Write the host file](/onprem/install/3-configure/)
