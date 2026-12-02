import { decodeEntities } from '@wordpress/html-entities';

export const EMPTY_IDS = [];

export function getMetadataConfig() {
	const config = window.prcTaxonomiesSurfaces?.metadata;
	return {
		canEdit: true === config?.canEdit,
		groups: Array.isArray(config?.groups) ? config.groups : [],
	};
}

export function flattenTaxonomies(groups) {
	return groups.flatMap((group) => group.taxonomies);
}

export function termsFieldId(taxonomy) {
	return `terms_${taxonomy.slug.replace(/[^a-z0-9_]/gi, '_')}`;
}

export function primaryFieldId(taxonomy) {
	return `primary_${taxonomy.slug.replace(/[^a-z0-9_]/gi, '_')}`;
}

/**
 * Turn REST term records into DataForm elements. Hierarchical terms are
 * labelled with their ancestry so duplicate child names stay distinguishable.
 *
 * @param {Array}   terms        REST term records.
 * @param {boolean} hierarchical Whether the taxonomy is hierarchical.
 * @return {Array<{value: string, label: string}>} Options sorted by label.
 */
export function buildTermOptions(terms, hierarchical) {
	if (!Array.isArray(terms)) {
		return [];
	}
	const byId = new Map(terms.map((term) => [term.id, term]));
	const labelFor = (term) => {
		const names = [decodeEntities(term.name)];
		let parent = hierarchical ? byId.get(term.parent) : null;
		const seen = new Set([term.id]);
		while (parent && !seen.has(parent.id)) {
			seen.add(parent.id);
			names.unshift(decodeEntities(parent.name));
			parent = byId.get(parent.parent);
		}
		return names.join(' \u203A ');
	};
	return terms
		.map((term) => ({ value: String(term.id), label: labelFor(term) }))
		.sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * The primary term shown for a taxonomy: the stored one when it is still
 * assigned, otherwise the first assigned term. This mirrors the fallback used
 * by the prc-schema-seo primary term control and `Primary_Term::get_id()`.
 *
 * @param {Array<string>} ids    Assigned term IDs as strings.
 * @param {*}             stored Stored primary term ID.
 * @return {string} Primary term ID or an empty string.
 */
export function resolvePrimary(ids, stored) {
	const storedId = stored ? String(stored) : '';
	if (storedId && ids.includes(storedId)) {
		return storedId;
	}
	return ids[0] ?? '';
}

export function buildDraft(taxonomies, assignedBySlug, primaryTerms) {
	const draft = {};
	for (const taxonomy of taxonomies) {
		const ids = (assignedBySlug[taxonomy.slug] ?? EMPTY_IDS).map(String);
		draft[termsFieldId(taxonomy)] = ids;
		if (taxonomy.hasPrimary) {
			draft[primaryFieldId(taxonomy)] = resolvePrimary(
				ids,
				primaryTerms[taxonomy.slug]
			);
		}
	}
	return draft;
}

/**
 * Keep every primary term consistent with the terms assigned in the draft.
 *
 * @param {Object} draft      Draft values keyed by field ID.
 * @param {Array}  taxonomies Flat taxonomy config list.
 * @return {Object} Normalized draft.
 */
export function normalizeDraft(draft, taxonomies) {
	const next = { ...draft };
	for (const taxonomy of taxonomies) {
		if (taxonomy.hasPrimary) {
			next[primaryFieldId(taxonomy)] = resolvePrimary(
				next[termsFieldId(taxonomy)] ?? EMPTY_IDS,
				next[primaryFieldId(taxonomy)]
			);
		}
	}
	return next;
}

function sameIds(a, b) {
	return a.length === b.length && a.every((id, index) => id === b[index]);
}

/**
 * Work out which post edits and primary term map result from applying a draft.
 *
 * @param {Object} args
 * @param {Array}  args.taxonomies     Flat taxonomy config list.
 * @param {Object} args.draft          Draft values keyed by field ID.
 * @param {Object} args.assignedBySlug Currently assigned term IDs by taxonomy slug.
 * @param {Object} args.primaryTerms   Stored `primary_terms` map.
 * @return {{termEdits: Object, primaryTerms: (Object|null)}} Term edits keyed by REST base and an updated primary map, or null when it is unchanged.
 */
export function diffDraft({ taxonomies, draft, assignedBySlug, primaryTerms }) {
	const termEdits = {};
	let nextPrimary = null;

	for (const taxonomy of taxonomies) {
		const current = (assignedBySlug[taxonomy.slug] ?? EMPTY_IDS).map(
			String
		);
		const next = draft[termsFieldId(taxonomy)] ?? EMPTY_IDS;
		const idsChanged = !sameIds([...current].sort(), [...next].sort());
		if (idsChanged) {
			termEdits[taxonomy.restBase] = next.map(Number);
		}

		if (!taxonomy.hasPrimary) {
			continue;
		}
		const stored = primaryTerms[taxonomy.slug]
			? String(primaryTerms[taxonomy.slug])
			: '';
		const nextPrimaryId = draft[primaryFieldId(taxonomy)] ?? '';
		const currentEffective = resolvePrimary(current, stored);
		const needsWrite =
			nextPrimaryId !== currentEffective ||
			(idsChanged && stored !== nextPrimaryId);
		if (needsWrite) {
			nextPrimary = nextPrimary ?? { ...primaryTerms };
			nextPrimary[taxonomy.slug] = Number(nextPrimaryId) || 0;
		}
	}

	return { termEdits, primaryTerms: nextPrimary };
}
