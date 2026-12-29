---
title: "6. Get your API key"
nav: "6. API key"
description: "Read the API key of the organization your host file declares, and add more organizations or members."
order: 7
sources: ["onprem-k3s/nix/modules/default.nix", "onprem-k3s/scripts/organizations", "onprem-k3s/headlamp/src/OrgsPage.tsx"]
checked: ["onprem-k3s@37e2287"]
updated: "30 Dec 2026"
---
The organization in your [host file](/onprem/install/3-configure/) was made with an API key in [step 4](/onprem/install/4-install/).

## Steps

1. Print its UUID and API key, and keep them in your secret manager:

```bash
just org-secret "Example Corp"
```

2. Send them as `Authorization: ApiKey UUID:API_KEY`. To [point the Vulnesis CLI at your install](/onprem/components/vdb-api/#point-the-cli-at-your-install), use the same two values.

## More organizations and people

Name more organizations in the host file, then run `just nixos-switch`:

```nix
onprem.organizations = {
  "Example Corp" = { };
  "Research" = { plan = "pro"; providerKeys = [ "openrouter" ]; };
};
```

| Field | Value |
|---|---|
| `plan` | `community`, `pro`, `teams`, `business` or `enterprise` (default), set when the organization is made |
| `providerKeys` | [AI Firewall](/onprem/components/ai-firewall/) providers whose `AI_PROVIDER_KEY_<PROVIDER>` line in the secrets file becomes this organization's key |

- With more than one organization, set `onprem.aiFirewall.policyOrg` and `onprem.packageFirewall.policyOrg` to the UUID the firewall files apply to.
- Removing a name keeps the organization and its key.

For members, and to rotate or revoke keys, open **Vulnesis**, then **Organizations** in Headlamp. A new key is shown once, and `just org-secret` does not follow a key you rotate there.

## Other ways

`just org-add`, `just member-add` and `just org-key`: see [Administrator tools](/onprem/administer/administrator-tools/#3-create-the-organization). For enterprise sign-in, ask your Vulnesis contact.

## Next

[7. Go live](/onprem/install/7-go-live/)
