// Where a Software Factory page lives now.
//
// The inventory scan records each page by its old path on www.vulnes.is
// (/resolve/factory-board). Since December 2026 the Software Factory pages are
// on factory.vulnes.is. This is the Software Factory part of the ROUTES table
// in Vulnesis/console-kit src/url-map/table.ts, at CONSOLE_KIT. A path it does
// not name kept its address on www.vulnes.is (the url-map's own rule).

export const CONSOLE_KIT = 'e4a111b';

const FACTORY_HOST = 'factory.vulnes.is';

const FACTORY = {
  '/resolve/factory-home': '/',
  '/resolve/factory': '/cockpit',
  '/resolve/factory-events': '/events',
  '/resolve/factory-board': '/board',
  '/resolve/factory-checkpoints': '/checkpoints',
  '/resolve/factory-workforce': '/workforce',
  '/resolve/factory-agent': '/agent',
  '/resolve/factory-session': '/session',
  '/resolve/factory-workflows': '/workflows',
  '/resolve/factory-templates': '/templates',
  '/resolve/factory-runs': '/runs',
  '/resolve/factory-run': '/run',
  '/resolve/factory-repos': '/repositories',
  '/resolve/factory-memory': '/memory',
  '/resolve/factory-conflicts': '/conflicts',
  '/resolve/factory-delivery-decisions': '/delivery/decisions',
  '/resolve/factory-people': '/delivery/people',
  '/resolve/factory-contributors': '/delivery/contributors',
  '/resolve/factory-contributor': '/delivery/contributor',
  '/resolve/factory-outcome': '/delivery/outcome',
  '/resolve/factory-settings': '/settings',
  '/resolve/factory-budgets': '/settings/budgets',
  '/resolve/factory-trust': '/settings/trust',
  '/resolve/factory-audit': '/settings/audit',
  '/resolve/belai-hosts': '/settings/machines',
  '/resolve/belai-library': '/library',
};

/** The host and path of the page recorded at `oldPath`. */
export function consoleAddress(oldPath) {
  const path = FACTORY[oldPath];
  return path ? { host: FACTORY_HOST, path } : { host: 'www.vulnes.is', path: oldPath };
}
