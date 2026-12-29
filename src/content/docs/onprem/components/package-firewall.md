---
title: "Package Firewall"
nav: "Package Firewall"
description: "Run the Package Firewall on your own host: turn it on, point package managers at it, and manage the policy and lists by command or policy file."
order: 8
sources: ["onprem-k3s/docs/operator-manual.md", "onprem-k3s/scripts/firewall", "onprem-k3s/deploy/vdb-firewall"]
checked: ["onprem-k3s@a2473e2", "vdb-firewall@cfa30a2"]
updated: "29 Dec 2026"
---
The Package Firewall is optional and off by default. It is a proxy between your package managers and the public registries. It blocks malware, known-exploited versions and whatever else your policy names, using the advisories in your own database. The rules are the same as in the hosted product: see [Policy settings](/package-firewall/policy/settings/).

| Property | Value |
|---|---|
| Image | `vdb-firewall:<tag>` from your registry |
| Namespace | `vdb-app` |
| Address | `https://<FIREWALL_HOSTNAME>`, with its own certificate and the same TLS mode and allowed networks as the API |
| Sign-in | the organization ID and API key the VDB API uses |
| State | policy, lists and decision log, in your Postgres |
| Size | up to 640 MiB and 10 Postgres connections for each replica |
| Outbound | only the package registries and your own mirrors; no Vulnesis service |

## Turn it on

1. Choose a name of its own, such as `packages.example.com`. Set it as `onprem.packageFirewall.hostname` on NixOS, or `FIREWALL_HOSTNAME` on other Linux. [Customisation](/onprem/administer/customisation/#package-firewall) lists every setting.
2. Create the DNS record that `just dns` prints for it.
3. Bring it up and check it:

```bash
just up db s3 firewall      # NixOS: just nixos-switch
just verify firewall
```

To remove it, empty the name and apply again. The policy, lists and decision log stay in the database.

## Connect a client

Clients sign in with the organization ID as the user name and its API key as the password.

| Client | Setting |
|---|---|
| npm | in `.npmrc`: `registry=https://packages.example.com/npm/` and `//packages.example.com/npm/:_auth=BASE64_OF_ORG_UUID_COLON_API_KEY` |
| pip | `index-url = https://ORG_UUID:API_KEY@packages.example.com/pypi/simple/` |
| Go | `GOPROXY=https://packages.example.com` and `GOAUTH=netrc`, with the name, ID and key in `~/.netrc` |
| Docker | `docker login packages.example.com -u ORG_UUID`, then pull `packages.example.com/library/nginx:1.27` |

The client pages, such as [npm](/package-firewall/clients/npm/), show the files for every other package manager. Use your own name wherever they say `packages.vulnes.is`. Every ecosystem is available; the plan shown on those pages applies only to the hosted product.

Don't add a public registry as a fallback: a blocked package would then be fetched from there.

## Manage it by command

`just firewall help` lists every command. On a NixOS host, [Headlamp](/onprem/observability/cluster/#package-firewall-and-ai-firewall) has a page that does the same. From another machine, use [`vulnesis package-firewall policy`](/package-firewall/reference/commands/#vulnesis-package-firewall-policy) with `--api-url` set to your VDB API.

```bash
just firewall show
just firewall set mode=enforce thresholds.cvss=9 block.kev=true cooldownDays=3
just firewall deny pkg:npm/event-stream@3.3.6 -reason "compromised release"
just firewall allow helm/argo-cd -reason "reviewed"
just firewall logs -action block -since 24h
```

A running firewall follows the first deny rule, or a changed setting, within a minute. An organization that already has a deny list gets changes within 15 seconds. [Allow and deny lists](/package-firewall/curation/lists/) explains how entries match.

## Keep the policy in a file

```yaml
# firewall-policy.yaml
apiVersion: vulnetix.com/v1
kind: PackageFirewallPolicy
metadata: {name: default}
spec:
  mode: enforce
  cooldownDays: 3
  block: {kev: true}
  ecosystems: {npm: {mode: warn}}
---
apiVersion: vulnetix.com/v1
kind: PackageList
metadata: {name: banned}
spec:
  list: deny
  entries:
    - {purl: "pkg:npm/event-stream@3.3.6", reason: Compromised release.}
```

```bash
just firewall-policy firewall-policy.yaml
```

This checks the file, keeps it on the host and applies it. Every later `just up firewall` applies it again, and `just firewall apply -dry-run` shows what that would change.

- What the file sets, only the file can change. A command that tries is refused and names the file.
- A setting taken out of the file keeps its value and can then be changed by command. A list entry taken out of the file is removed.
- The file may hold a mirror's login. `just firewall-policy` stores it so that only root can read it. A file declared through NixOS is readable by every user on the host, so keep logins out of it.
- On a new host the file waits until an organization has an API key. Then run `just firewall apply`. With several organizations, `FIREWALL_POLICY_ORG` says whose policy the file and the commands manage.

## Decision log

Each decision is kept with its rule for 90 days (`FIREWALL_LOG_DAYS`; 0 keeps it). Read it with `just firewall logs`, or count it with `just firewall stats`.
