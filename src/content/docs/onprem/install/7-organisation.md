---
title: "7. Create your organization and keys"
nav: "7. Organization"
description: "Create the organization that holds your VDB API credentials, add members, issue keys, and the alternative for enterprise sign-in."
order: 9
sources: ["onprem-k3s/docs/administrator-tools.md", "onprem-k3s/docs/operator-manual.md"]
checked: ["onprem-k3s@d5e5d0f", "vdb-api@dca17ef"]
updated: "24 Dec 2026"
---
Your VDB API checks its own keys. An organization of your choosing holds the credentials every client uses to authenticate.

## Before you start

- [Step 6](/onprem/install/6-seed/) is finished, or you chose not to seed. Seeding refuses to run once an organization exists.
- `just db status` shows the database healthy.

## Steps

1. Optional, and only before the first key: run `just auth-keys` to generate the API's sealing and signing secrets on your workstation, for example to keep a copy in escrow. Otherwise the host has already generated them.
2. Run `just org-add "Example Corp"`. It prints the organization's UUID. The plan is `enterprise` unless you name another as a second argument.
3. Optional: run `just member-add ORG_UUID NAME` for each person, team or pipeline that should have its own key. It prints the member's UUID.
4. Run `just org-key create UUID` for the organization and for each member. It prints the secret, the API key and the `Authorization` header once. Clients use the `api key` line, not the `secret` line.
5. Store each key in your secret manager. A lost key is rotated, not recovered.

Clients send `Authorization: ApiKey UUID:API_KEY`, or sign with SigV4. [VDB API](/onprem/components/vdb-api/#point-the-cli-at-your-install) shows how to point the Vulnesis CLI at your install.

## Check

- `just org-list` shows the organization, its members, the plan and when each key was issued.
- After [step 8](/onprem/install/8-dns-and-checks/), a request with the key returns data.

## Alternatives

For enterprise sign-in, a Vulnesis admin can help you connect an identity provider. Ask your Vulnesis contact.

## Related

- [Administrator tools](/onprem/administer/administrator-tools/#3-create-the-organization): members, keys, rotation and revocation in full.
- [Access](/onprem/get-started/access/#api-plans-on-your-own-install): what each plan allows.

## Next

[8. DNS, credentials and checks](/onprem/install/8-dns-and-checks/)
