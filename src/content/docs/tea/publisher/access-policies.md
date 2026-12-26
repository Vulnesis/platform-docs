---
title: Access policies
description: The four TEA access levels, how they are declared, inherited, narrowed and shared, and what a public repository publishes.
order: 2
sources: [saas/prisma/models/tea-publisher.prisma, vdb-site/api/internal/handler/tea_publisher_access.go, vdb-site/api/internal/handler/tea_publisher_handlers.go, vdb-site/api/internal/handler/tea_repo_visibility.go, vdb-site/api/internal/handler/tea_exchange.go, vdb-site/api/internal/handler/tea_published_sarif.go, vdb-site/docs/tea/repo-visibility.md, cli/pkg/tea/objects.go]
checked: [saas@50cedf37, vdb-site@257b562, cli@4c8c3b71c]
updated: "26 Dec 2026"
---

TEA says how transparency data is fetched, not who may fetch it. The Vulnesis publisher adds an access policy to every object it stores.

## Levels

A record your organisation publishes has one of four levels, narrowest first.

| Level | Who can read it | Can be narrowed later |
|---|---|---|
| `internal` | Your organisation only. The default when nothing on the chain declares a policy. | It is the narrowest |
| `shared` | Your organisation and the organisations named in `sharedWith`, once they sign in | Yes. You can revoke a grant at any time. |
| `private` | Anyone signed in to a Vulnesis account, free accounts included. Listed and searchable in the [Published catalogue](/tea/consume/catalogues-and-auth/#published-catalogue). | Yes, for new readers. Anything already fetched stays fetched. |
| `public` | Anyone, without signing in | Yes, for new readers. Anything already fetched, mirrored or cached stays out. |

Records set to `private` before 23 Dec 2026 meant your organisation only. They are now `internal`, so nobody gained access.

The wire format is lowercase; the server also accepts uppercase. Any other value is `400 INVALID_REQUEST`.

## Choosing a level in Resolve

The publish form at `https://www.vulnes.is/resolve/tea/publish` and the sharing control on a published object offer the four levels as **Internal**, **Shared**, **Private** and **Public**. Internal is the default. Public needs a tick box to confirm before it can be saved. Publishing requires the Pro plan or above.

![The Who can read it step of the publish form, with Internal, Shared, Private and Public and Internal chosen](/img/tea-publish-levels-spot-dark.webp)

## Inheritance

A policy attaches to one object: a product, component, product release, component release, collection or artifact. An object with no policy of its own inherits.

```text
artifact → collection → release → product (or component)
```

The effective visibility is the narrowest declaration anywhere on that chain, not the nearest. An artifact declared `public` under a product later set to `internal` is internal.

| Rule | Effect |
|---|---|
| Writing a policy wider than what the object inherits | `409 ACCESS_WIDENS_PARENT`, field `/visibility` |
| Narrowing a parent later | Children become narrower too. Their own rows are not rewritten. |
| Widening the parent back | Each child returns to its own declaration, and no further |
| `shared` at several levels | The grants intersect, and the earliest expiry applies. A grant on a child cannot create an entitlement its parent withheld. |

> [!WHY] Narrow only
> If a child could widen, marking a product internal would promise nothing: any artifact under it could be made public on its own.

## Share grants

These are the `sharedWith` grants of a `shared` record. A page from a private repository has no policy and is granted to named organisations instead, and a published record can also be opened with a share link; see [Sharing](/tea/publisher/sharing/).

| Field | Notes |
|---|---|
| `organizationUuid` | A Vulnesis organisation UUID, the identity a reader authenticates as |
| `organizationName` | Display only. A rename does not move a grant. |
| `grantedAt` | RFC 3339, set by the server |
| `expiresAt` | RFC 3339, optional. A value that does not parse is treated as already expired. |

## Confirming private and public

`PUT /accessPolicy/{uuid}` with `visibility: public` requires `?confirm=public`. Without it the server answers `400 INVALID_REQUEST`: whatever is fetched while an object is public stays fetched. `vulnesis tea share --visibility public` and `tea release --visibility public` add the parameter for you.

`visibility: private` requires `?confirm=authenticated`. Without it the policy is stored as `internal`; see [HTTP API](/tea/publisher/http-api/#private-records). From the CLI, add `--confirm-authenticated` to `tea share` or `tea release`; see [Publishing with the CLI](/tea/cli/publishing/#tea-share).

## Reading a policy

`GET /accessPolicy/{uuid}`, or `vulnesis tea share <uuid>`:

```json
{
  "uuid": "6502fa11-6497-5ee2-8182-72f2caa3d549",
  "declared": { "visibility": "public" },
  "effective": { "visibility": "internal" },
  "inheritedFrom": "54e8820d-0803-5a4f-858d-88a279486564",
  "audience": "organization"
}
```

| Field | Meaning |
|---|---|
| `declared` | The object's own policy. Absent when it inherits. |
| `effective` | What is enforced |
| `inheritedFrom` | The object whose declaration made `effective` narrower, when one did |
| `audience` | Who can read the object: `organization`, `named`, `authenticated` or `public` |
| `notice` | In a `PUT` answer, when the level stored is not the level sent |
| `source`, `repository` | For a scan-derived record: `source: "repository"` and the `owner/name` whose visibility it follows |

The gap between `declared` and `effective` is where accidental disclosure hides, so both are reported.

## Scan-derived records

A record projected from your scans has no policy. Its visibility is its repository's (see [Catalogues and authentication](/tea/consume/catalogues-and-auth/#scan-derived-records)). `PUT /accessPolicy/{uuid}` on one answers `409 INVALID_REQUEST` and names the repository; change the repository's visibility instead.

### Records of a public repository

Because you made a repository public, its records are public. Anyone can list, search and read them in the [Published catalogue](/tea/consume/catalogues-and-auth/#published-catalogue), signed out included. All three must hold:

1. CI reports the repository as `public`.
2. Your organisation's active Vulnesis GitHub App installation lists the repository, and that list was read from GitHub within the last 24 hours. It is read every six hours; while it is older, the records stay in your organisation, including ones already public.
3. GitHub says the repository is public.

Otherwise the records stay in your organisation, and `GET /accessPolicy/{uuid}` carries a `notice` when the installation does not list the repository. A published product with the same name as the repository also applies its own access policy to the scanned commits, so an `internal` product keeps them in your organisation.

- **Published:** SBOMs, CBOMs, AI BOMs, VEX and findings reports.
- **Always kept inside your organisation:** secret-scan reports, the VEX a scan writes when earlier findings disappear, raw manifests and analysis reports. Other readers get `404` for them.

### Findings reports outside your organisation

A findings report (SARIF) leaves as a rebuilt copy: its rules, and for each finding the rule, severity, file and line. It has no source snippets, no tool messages and no findings from secret-detection rules. Organisations a private repository is [shared with](/tea/publisher/sharing/) get the same copy.

### Stopping

Make the repository private, or remove it from the GitHub App installation. Its records close within about a minute of GitHub's webhook. Copies already downloaded cannot be recalled.

## Mirroring

The policy body also accepts `publishTo`, a list of [publication target](/tea/publisher/publication-targets/) UUIDs. This server does not mirror, so a non-empty `publishTo` is refused with `501 MIRRORING_UNSUPPORTED` rather than accepted and dropped.

## Request body

```json
{
  "visibility": "shared",
  "sharedWith": [
    { "organizationUuid": "0f5b2c1e-8f3a-4b9e-9d6a-2c7e1a4b5d60", "expiresAt": "2027-03-31T00:00:00Z" }
  ]
}
```

The body is `additionalProperties: false` over `visibility`, `sharedWith` and `publishTo`. The same object can be sent as `accessPolicy` when creating a product, component, release, collection or artifact.
