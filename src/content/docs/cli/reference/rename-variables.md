---
title: Rename VULNETIX_* variables
nav: Rename old variables
description: Environment variables that started VULNETIX_ now start VULNESIS_. Which versions read which names, and what to change in CI, sensors and Belai.
order: 7
sources: [cli/pkg/auth/credentials.go, cli/install.sh, cli/deploy/sensor/install.sh, cli/internal/retiredenv/retiredenv.go, cli/cmd/old_settings.go, cli/pkg/brand/brand.go]
checked: [cli@13efcebd3]
updated: "26 Dec 2026"
---

Every environment variable that started `VULNETIX_` now starts `VULNESIS_`. The rest of each name is the same, and so are the values.

**The old names are not read.** From CLI v0.7.0 each one that is set gets one line on stderr that names it, never its value, from `vulnesis`, `vulnesis-sensor` and the install scripts. Before v0.7.0 they are ignored without a message. A CI job that still sets `VULNETIX_API_KEY` runs without your account: scans are not saved, your organisation's policy is not applied, and the job can still pass. Check each place with [`vulnesis auth verify`](/cli/commands/auth/), which fails when no credential works.

## Which versions read which names

| Product | Reads only `VULNETIX_*` | Reads only `VULNESIS_*` |
|---|---|---|
| Vulnesis CLI and runtime sensor | v0.1.0 and earlier | v0.2.0 and later |
| Belai | v0.5.1 and earlier | v0.6.0 and later |

From v0.2.0 the old names are not read, except `VULNETIX_NO_ANALYTICS`: from v0.6.3 the CLI and the install script read it again and turn analytics off. To upgrade without a gap, set both names to the same value first, upgrade, then remove the old name.

## The names

| Old | New | Used by |
|---|---|---|
| `VULNETIX_API_KEY`, `VULNETIX_ORG_ID`, `VULNETIX_API_TOKEN` | `VULNESIS_API_KEY`, `VULNESIS_ORG_ID`, `VULNESIS_API_TOKEN` | CLI, sensor, Belai |
| `VULNETIX_CREDENTIALS_DIR` | `VULNESIS_CREDENTIALS_DIR` | CLI, Belai |
| `VULNETIX_API_URL`, `VULNETIX_WEB_URL`, `VULNETIX_BRAND` | `VULNESIS_API_URL`, `VULNESIS_WEB_URL`, `VULNESIS_BRAND` | CLI, Belai |
| `VULNETIX_PROJECT`, `_ENVIRONMENT`, `_CLUSTER`, `_NAMESPACE` | `VULNESIS_PROJECT`, `_ENVIRONMENT`, `_CLUSTER`, `_NAMESPACE` | CLI |
| `VULNETIX_BOM_*`, `VULNETIX_COMPONENT_*` | `VULNESIS_BOM_*`, `VULNESIS_COMPONENT_*` | CLI |
| `VULNETIX_NO_ANALYTICS` | `VULNESIS_NO_ANALYTICS` | CLI, install script. v0.6.3 and later read both. |
| `VULNETIX_REQUIRE_PROVENANCE`, `VULNETIX_INSECURE_SKIP_VERIFY` | `VULNESIS_REQUIRE_PROVENANCE`, `VULNESIS_INSECURE_SKIP_VERIFY` | Install script |
| `VULNETIX_SIEM_TOKEN`, `VULNETIX_SIEM_URL`, `VULNETIX_FEED_KEY`, `VULNETIX_ENDPOINT` | `VULNESIS_SIEM_TOKEN`, `VULNESIS_SIEM_URL`, `VULNESIS_FEED_KEY`, `VULNESIS_ENDPOINT` | Sensor |
| `VULNETIX_SENSOR_FEEDS`, `_MODE`, `_PORT`, `_EGRESS` | `VULNESIS_SENSOR_FEEDS`, `_MODE`, `_PORT`, `_EGRESS` | Sensor on Lambda |

Caches, tuning and debugging variables follow the same rule. [Environment variables](/cli/reference/environment-variables/) lists them all. `VVD_ORG` and `VVD_SECRET` do not change.

## What warns or stops

| Set only under the old name | From v0.7.0 |
|---|---|
| `VULNETIX_API_URL` | A warning, and the run goes on: every request, with the data it carries, goes to `https://api-vdb.vulnes.is`, not to your server. Rename it before you upgrade. |
| `VULNETIX_WEB_URL` | A warning; the built-in address is used |
| `VULNETIX_REQUIRE_PROVENANCE=1` | `install.sh` stops with an error |
| `VULNETIX_ENDPOINT` on Lambda | The sensor loads its rules and reports nothing |

## Earlier addresses

From CLI v0.7.0 an earlier `vulnetix.com` address in a saved login, a flag or an environment variable is used as its `vulnes.is` address, with a note to update it, and an earlier `vulnetix.app` address is refused. Once a day a warning names each settings file or environment variable that still has an earlier address, and how to repair it. Nothing is changed by itself. `VULNESIS_NO_SETTINGS_WARNING=1` turns the warning off.

## CI

- **GitHub Actions with `org-id` and `api-key` inputs:** nothing breaks, because the inputs keep their names. The names of your repository secrets are your choice.
- **Steps that set `env:` and run `vulnesis`:** rename the variables.
- **GitLab, Azure DevOps, Bitbucket and others:** rename the variables in the CI settings and in the pipeline file.

A job that installs the latest CLI changes over as soon as v0.2.0 is published. Set both names before then:

```yaml
env:
  VULNESIS_ORG_ID: ${{ secrets.VULNESIS_ORG_ID }}
  VULNESIS_API_KEY: ${{ secrets.VULNESIS_API_KEY }}
  # Only for CLI v0.1.0 and earlier. Remove after the upgrade.
  VULNETIX_ORG_ID: ${{ secrets.VULNESIS_ORG_ID }}
  VULNETIX_API_KEY: ${{ secrets.VULNESIS_API_KEY }}
```

**If you enforce provenance when installing:** `install.sh` comes from the latest release, even when you pin an older CLI with `--version`. From v0.2.0, `VULNETIX_REQUIRE_PROVENANCE=1` no longer enforces anything, and from v0.7.0 it stops the installer. Set `VULNESIS_REQUIRE_PROVENANCE=1`, or pass `--require-provenance`.

## Runtime sensors

Enrolled sensors update themselves to v0.2.0 and keep reporting, because an enrolled sensor uses its device credential. Two settings need the new name first, or they stop working after the update:

- `VULNETIX_SIEM_TOKEN`, which forwards events to Guardian
- `VULNETIX_FEED_KEY`, which verifies feeds you sign yourself

A sensor that is not enrolled reads its credentials from the environment, and stops with a credentials error if it is upgraded before they are renamed.

| Where the sensor runs | What to change |
|---|---|
| Linux host | `/etc/vulnesis-sensor.env`, then `sudo systemctl restart vulnesis-sensor` |
| EC2 with SSM | Run the current `ssm-document.yaml`, which writes the new names |
| ECS | The container's `environment` and `secrets`. The sensor is an essential container, so a credentials error stops the task. |
| Kubernetes | The container's `env` |
| Lambda | The function's environment variables, together with the layer version |

On a Linux host, this adds the new names and leaves the old ones in place, so it is safe to run before the update:

```bash
sudo sed -i -n 'p; s/^VULNETIX_/VULNESIS_/p' /etc/vulnesis-sensor.env
```

## Belai

Upgrade Belai before the CLI, or both together. Belai v0.5.1 removes `VULNESIS_API_KEY` before it starts the CLI, so with CLI v0.2.0 it cannot sign in from the environment. A login saved by `vulnesis auth login` is not affected.

## AI Firewall

`vulnesis ai-firewall install` writes the variable's name into your AI clients' configuration. After upgrading the CLI, run it again so that they read `VULNESIS_API_KEY`.
