import { useDispatch } from '@wordpress/data';
import { store as editorStore } from '@wordpress/editor';
import { diffDraft } from './utils';

/**
 * Returns a function that writes a metadata draft to the edited post: term
 * changes through `editPost` and primary term changes through `prc_seo_data`.
 *
 * @param {Array}  taxonomies Flat taxonomy config list.
 * @param {Object} metadata   State from `useMetadataState`.
 * @return {Function} Applies a draft keyed by field ID.
 */
export default function useApplyDraft(taxonomies, metadata) {
	const { assignedBySlug, primaryTerms, seoData, setSeoData } = metadata;
	const { editPost } = useDispatch(editorStore);

	return (draft) => {
		const changes = diffDraft({
			taxonomies,
			draft,
			assignedBySlug,
			primaryTerms,
		});
		if (Object.keys(changes.termEdits).length > 0) {
			editPost(changes.termEdits);
		}
		if (null !== changes.primaryTerms) {
			setSeoData({
				...(seoData || {}),
				primary_terms: changes.primaryTerms,
			});
		}
	};
}
