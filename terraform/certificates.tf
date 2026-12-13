# Edge certificate for the retired two-level docs hostnames.
#
# docs.cli, docs.code, docs.guardrails and docs.mcp sit two labels under
# vulnes.is, so the zone's universal certificate (*.vulnes.is) does not
# cover them. While they were GitHub Pages CNAMEs (unproxied) Pages issued their
# certificates. To answer them with the redirect Worker they must be proxied,
# and the edge then needs a certificate of its own: without one the TLS
# handshake fails (seen on docs.code on 2026-11-02 and reverted).
#
# An advanced certificate pack covers exactly these names. Cloudflare validates
# it by TXT records it places itself, since the zone's DNS is on Cloudflare.
# The pack must include the zone apex.
#
# Applying this needs an API token with "SSL and Certificates: Edit" on the
# zone, which the DNS-edit token does not have. Set manage_docs_certificate to
# true with such a token, apply, wait for status "active", then switch each
# host's DNS (see redirects/wrangler.toml and vdb-site var.retired_docs_hosts).
resource "cloudflare_certificate_pack" "retired_docs" { # nosec SCALR-AWS-0001 -- the AWS resource allow-list does not apply to GitHub and Cloudflare resources
  count = var.manage_docs_certificate ? 1 : 0

  zone_id = var.cloudflare_zone_id
  type    = "advanced"
  # Let's Encrypt, not Google: while these hosts are CNAMEs to vulnesis.github.io a
  # CA follows the CNAME and reads GitHub's CAA records, which allow DigiCert,
  # Let's Encrypt and Sectigo only. A Google (pki.goog) pack stayed in
  # pending_validation with "CAA records block issuance". Let's Encrypt is also in
  # the apex CAA set, so it validates now and the hosts can be switched with no TLS gap.
  certificate_authority = "lets_encrypt"
  validation_method     = "txt"
  validity_days         = 90
  hosts = [
    "vulnes.is",
    "docs-cli.vulnes.is",
    "docs-code.vulnes.is",
    "docs-guardrails.vulnes.is",
    "docs-mcp.vulnes.is",
  ]
}
