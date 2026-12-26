---
title: npm, pnpm, Yarn and Bun
nav: npm
description: Configure npm, pnpm, Bun and both Yarn generations to resolve through the Package Firewall's npm registry.
order: 3
sources: [cli/pkg/packagefirewall/config.go, package-firewall/internal/ecosystem/npm/npm.go, package-firewall/internal/handler/root_dispatch.go, package-firewall/internal/ecosystem/ecosystem.go]
checked: [cli@4c8c3b7, package-firewall@77cd1a5]
updated: 23 Dec 2026
---

| | |
|---|---|
| Registry URL | `https://packages.vulnes.is/npm/` |
| Ecosystem ID | `npm` |
| Plan | Add-on |
| Mode | filter: blocked and cooldown versions are removed from the packument |
| Cooldown | yes, from the packument's `time` map |
| Default mirror | `https://registry.npmjs.org` |

## Automatic setup

```bash
vulnesis package-firewall npm
```

| File | Read by |
|---|---|
| `~/.npmrc` | npm, pnpm, Bun, Yarn Classic (v1) |
| `~/.yarnrc.yml` | Yarn Berry (v2 and later), which ignores `.npmrc` |

`~/.npmrc` gets a managed block:

```ini
# Vulnesis Package Firewall
registry=https://packages.vulnes.is/npm/
//packages.vulnes.is/npm/:_auth=BASE64_OF_ORGUUID_COLON_APIKEY
# End Vulnesis Package Firewall
```

`~/.yarnrc.yml` gets:

```yaml
npmRegistryServer: "https://packages.vulnes.is/npm/"
npmRegistries:
  "//packages.vulnes.is/npm/":
    npmAlwaysAuth: true
    npmAuthIdent: "YOUR_ORG_UUID:YOUR_API_KEY"
```

To build `_auth` by hand, see [Authentication](/package-firewall/get-started/authentication/#header-forms). For a single project, put the same lines in the project's `.npmrc` or `.yarnrc.yml`.

## Use and verify

```bash
npm config get registry
npm cache clean --force
npm install lodash
```

The Requests page lists each blocked version with its rule. npm reads the filtered packument, so the client sees HTTP 200 and resolves an allowed version; select a row to see the rule, what the client saw and the fix for the developer.

![The Requests page with blocked npm versions and one request explained: the cooldown rule, the HTTP 200 the client saw and the fix for the developer](/img/package-firewall-requests-spot-v2-dark.webp)

## Notes

- Bun: use 1.4.4 or later.
- Yarn 2 and later: use npm, pnpm or Yarn Classic with the firewall for now.
- Scoped packages use the default registry. A `@scope:registry=` line in any `.npmrc` sends that scope elsewhere and around the firewall.
- npm fetches tarballs from the registry origin without the `/npm` path. The firewall routes those root `.tgz` requests to the npm handler, so they are checked the same way.
- A lockfile that pins a blocked version fails at the tarball fetch with the block status. Update the lockfile to an allowed version.
- An allow entry that covers every version, such as `@acme/*` or `@acme/widget` with version `*`, turns the cooldown off for those packages, so a fresh `@acme` release installs at once. An entry for one exact version does not. See [Allow and deny lists](/package-firewall/curation/lists/#what-an-allow-entry-waives).
