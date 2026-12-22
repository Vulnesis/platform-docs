---
title: Quickstart
description: Scan a project, read the result, replay it offline, and turn it into a failing check, in five commands.
order: 3
sources: [cli/cmd/scan.go, cli/cmd/report.go, cli/internal/scanopts/surface.go, cli/cmd/exit_codes.go]
checked: [cli@c46c6c7a9]
updated: 23 Dec 2026
---

## 1. Install

```sh
curl -fsSL https://cli.vulnes.is/install.sh | sh
```

Other methods are on [Install](/cli/get-started/install/).

## 2. Sign in (optional)

```sh
vulnesis auth login
```

This opens a browser, asks you to approve a code, and stores an API key for your organisation. Skip it and the CLI uses the shared community credential: lookups work, but nothing is stored in Vulnesis and no snapshot links are printed. A free Community plan gives you your own quota: [register](https://www.vulnes.is/resolve/register), then log in.

## 3. Scan

From the project root:

```sh
vulnesis scan
```

`scan` walks the directory to depth 3, parses every manifest and lockfile it recognises, runs the SAST, secrets, container, IaC, licence and malware passes, and asks the VDB about every package version. On a one-dependency project the end of the output looks like this:

```text
  ✔ Scan  ━━━━━━━━━━━━━━━━━━━━━━━━  7 of 7  scan complete
 ✖ 5 advisories in 1 package          1 need action
   1 package · 2 manifests · sca sast secrets licenses containers iac · 1.9s

 NEEDS ACTION · 1 package ─────────────────────────────────────────────────────

 ◆ CRITICAL  lodash 4.17.20  → 4.18.0                                       npm
             CVE-2021-23337 · KEV · weaponized · SSVC act
             package-lock.json +11 · one upgrade clears 5 advisories

 NEXT ─────────────────────────────────────────────────────────────────────────

   vulnesis fix                    apply 1 upgrade
   vulnesis sca --explain lodash   why each advisory applies, with the evidence
   vulnesis scan -v                scores, version checks and match evidence


 ✖ SAST 2 findings in 2 files          2 can wait
   1386 of 1902 rules ran

 CAN WAIT · 1 rule · 2 places · medium and low ────────────────────────────────

 ○ LOW       VNX-1395        Dependency on a third-party compone…  2 in 2 files

 NEXT ─────────────────────────────────────────────────────────────────────────

   vulnesis sast --explain VNX-1395  the rule, and the code in 2 places
   vulnesis scan -v                  a snippet per rule, and every file

  ✔ wrote     .vulnesis/sbom.cdx.json  SBOM
  ✔ wrote     .vulnesis/memory.yaml  memory
  ✔ wrote     .vulnesis/sast.sarif  SARIF
```

The unit is the package: `lodash 4.17.20 → 4.18.0` is the one upgrade that clears all five advisories. Groups (`NEEDS ACTION`, `CAN WAIT`, `UNVERIFIED`, `PROTECTED`, `MONITORED`, `NOT AFFECTED`) say what to do, not how severe something is. They are explained in [scan: reading the output](/cli/commands/scan/#reading-the-output).

The results stay in `.vulnesis/` in the project. Add it to `.gitignore`.

## 4. Look again without rescanning

```sh
vulnesis report                       # offline replay of .vulnesis/sbom.cdx.json
vulnesis report --view findings       # one line per advisory
vulnesis report --fresh-exploits      # stored findings, current exploit intelligence
```

## 5. Fail on what matters

Without a gate, `scan` exits `0` whatever it finds. Add `--fail-on`:

```sh
vulnesis scan --fail-on high              # exit 1 on any high or critical finding
vulnesis scan --fail-on kev,malware       # exit 1 on an actively exploited or malicious package
echo $?
```

Exit `1` means a gate breached or the command failed. The full list, including `3` for a jail gate that could not decide, is on [Exit codes](/cli/reference/exit-codes/).

## Next

- [Run it in CI](/cli/ci-cd/overview/)
- [Every scan flag](/cli/commands/scan/)
- [Dependency analysis in depth](/sca/)
