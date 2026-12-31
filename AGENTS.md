# PRC Taxonomies (`@prc/taxonomies`)

This plugin registers the shared taxonomies: research teams, formats, regions and countries, languages, mode of analysis, fund pools and Decoded categories. It also renames categories to Topics and puts the research team in post URLs, and many content plugins depend on it.

## Code map

- Bootstrap: `prc-taxonomies.php`, then `includes/class-bootstrap.php`.
- PHP: `includes/` has one class for each taxonomy. `includes/class-research-teams.php` owns the team URLs. `includes/class-metadata-panel.php` configures the editor panel.
- JavaScript: `src/index.js` and `src/metadata-panel/`.
- Redirects before WordPress loads: `vip-config/server-redirects.php`.
- Depends on: `prc-shared` and `prc-schema-seo` (primary term).
- Used by: `prc-datasets`, `prc-quiz-builder`, `prc-quiz-cast`, `prc-email-builder`, `prc-chart-builder`, `prc-staff-bylines`, `prc-revisions`, and others.

## Rules: do not break

- `vip-config/server-redirects.php` in this plugin runs before WordPress. Use plain PHP only. The loader is an allowlist in the file with the same path at the repo root, and it calls `prc_taxonomies_server_redirects()` by name. Check your change with `node bin/build-tools/check-server-redirects.js`.
- Other plugins add their URLs through the filters `prc_research_teams_rewrite_config` and `prc_research_teams_excluded_url_slugs`. In a rule, `$matches[1]` is the team, so the captures of a plugin start at `$matches[2]`.
- In `add_rewrite_rules()` in `includes/class-research-teams.php`, `additional_rules` must come before the attachment rule. The attachment pattern is a catch-all and takes the longer URLs first.
- `get_excluded_url_slugs()` adds the names and URL bases of public post types, and the URL bases of public taxonomies, to a prefix match. A new public slug blocks each team whose slug starts with the same text. Flush rewrite rules after you add one.
- `modify_canonical_url()` calls `modify_post_permalinks()`, so that canonical URLs and permalinks agree. Keep one implementation. `modify_post_permalinks()` changes nothing on blog ID 1.
- `Research_Teams::EXCLUDED_TERM_SLUGS` lists terms that are not teams, so `modify_post_permalinks()` adds no prefix for them. `plugins/prc-staff-bylines/includes/class-research-team-user.php` reads it too.
- `_fund_pool` is not public, but it is in the REST API. Keep `show_in_rest` off for the `_funder_budget` term meta in `includes/class-fund-pools.php`.

## Test

- E2E (dev-env must run): `npx playwright test tests/prc-taxonomies/e2e`
- Build: `npx turbo build --filter=@prc/taxonomies`
- Add a changeset (`npx changeset`) when you change source files.

## Docs

- Developer docs: `docs/plugins/prc-taxonomies/`
- User guide: https://docs.pewresearch.org/plugins/prc-taxonomies/user-guide/ (`docs/plugins/prc-taxonomies/user-guide.md`)
