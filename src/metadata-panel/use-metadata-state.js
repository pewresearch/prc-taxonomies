import { useMemo, useRef } from '@wordpress/element';
import isShallowEqual from '@wordpress/is-shallow-equal';
import { useSelect } from '@wordpress/data';
import { store as coreStore, useEntityProp } from '@wordpress/core-data';
import { store as editorStore } from '@wordpress/editor';
import { EMPTY_IDS, buildTermOptions } from './utils';

const EMPTY_TERMS = [];
// `view` context keeps the term lists readable for users without `manage_terms`.
const TERMS_QUERY = {
	per_page: -1,
	orderby: 'name',
	order: 'asc',
	context: 'view',
};

function stabilize(cache, key, value) {
	if (!isShallowEqual(cache[key], value)) {
		cache[key] = value;
	}
	return cache[key];
}

/**
 * Read the terms, assigned IDs, and primary term map for the metadata taxonomies.
 *
 * @param {Array} taxonomies Flat taxonomy config list.
 * @return {Object} Metadata state for the current post.
 */
export default function useMetadataState(taxonomies) {
	const cache = useRef({});
	const { termsBySlug, assignedBySlug, postType, postId } = useSelect(
		(select) => {
			const { getEntityRecords } = select(coreStore);
			const {
				getEditedPostAttribute,
				getCurrentPostType,
				getCurrentPostId,
			} = select(editorStore);
			const terms = {};
			const assigned = {};
			for (const taxonomy of taxonomies) {
				assigned[taxonomy.slug] =
					getEditedPostAttribute(taxonomy.restBase) ?? EMPTY_IDS;
				if (!taxonomy.searchable) {
					terms[taxonomy.slug] = getEntityRecords(
						'taxonomy',
						taxonomy.slug,
						TERMS_QUERY
					);
				} else if (assigned[taxonomy.slug].length === 0) {
					terms[taxonomy.slug] = EMPTY_TERMS;
				} else {
					// Keep the last loaded records while a new `include` query resolves.
					terms[taxonomy.slug] =
						getEntityRecords('taxonomy', taxonomy.slug, {
							...TERMS_QUERY,
							per_page: 100,
							include: assigned[taxonomy.slug],
						}) ?? cache.current.terms?.[taxonomy.slug];
				}
			}
			return {
				termsBySlug: stabilize(cache.current, 'terms', terms),
				assignedBySlug: stabilize(cache.current, 'assigned', assigned),
				postType: getCurrentPostType(),
				postId: getCurrentPostId(),
			};
		},
		[taxonomies]
	);

	const [seoData, setSeoData] = useEntityProp(
		'postType',
		postType,
		'prc_seo_data',
		postId
	);

	const optionsBySlug = useMemo(() => {
		const options = {};
		for (const taxonomy of taxonomies) {
			options[taxonomy.slug] = buildTermOptions(
				termsBySlug[taxonomy.slug],
				taxonomy.hierarchical
			);
		}
		return options;
	}, [taxonomies, termsBySlug]);

	const isLoading = taxonomies.some(
		(taxonomy) => !Array.isArray(termsBySlug[taxonomy.slug])
	);

	return {
		isLoading,
		optionsBySlug,
		assignedBySlug,
		seoData,
		setSeoData,
		primaryTerms: seoData?.primary_terms ?? {},
	};
}
