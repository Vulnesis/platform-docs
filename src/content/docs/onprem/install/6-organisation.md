---
title: "6. Create your organization"
nav: "6. Organization"
description: "Create your organization and its API key in Headlamp. Your VDB API checks its own keys."
order: 7
sources: ["onprem-k3s/headlamp/src/OrgsPage.tsx", "onprem-k3s/docs/administrator-tools.md"]
checked: ["onprem-k3s@3934434"]
updated: "30 Dec 2026"
---
## Steps

In Headlamp, open **Vulnesis**, then **Organizations**.

1. **Add organization**: give it a name. Keep the plan `enterprise`.
2. **Create key**: copy the API key and the UUID. They are shown once.
3. Optional: **Add member** for each person or pipeline that needs its own key.

Clients send `Authorization: ApiKey UUID:API_KEY`. To [point the Vulnesis CLI at your install](/onprem/components/vdb-api/#point-the-cli-at-your-install), use the same two values.

## Other ways

The same from the command line: `just org-add`, `just member-add` and `just org-key`. See [Administrator tools](/onprem/administer/administrator-tools/#3-create-the-organization). For enterprise sign-in, ask your Vulnesis contact.

## Next

[7. Go live](/onprem/install/7-go-live/)
