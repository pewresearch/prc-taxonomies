import { __, sprintf } from '@wordpress/i18n';
import { Button } from '@wordpress/components';
import { PluginPrePublishPanel } from '@wordpress/editor';

export const REQUIRED_TAXONOMY_SLUGS = ['research-teams', 'formats'];

/**
 * Pre-publish reminder for core classification taxonomies.
 *
 * Renders nothing once every required taxonomy that applies to the post type has a term.
 *
 * @param {Object}   props
 * @param {Array}    props.taxonomies     Flat taxonomy config list.
 * @param {Object}   props.assignedBySlug Assigned term IDs by taxonomy slug.
 * @param {boolean}  props.isLoading      Whether term data is still loading.
 * @param {Function} props.onOpen         Opens the metadata modal.
 */
export default function PrePublishReminder({
	taxonomies,
	assignedBySlug,
	isLoading,
	onOpen,
}) {
	if (isLoading) {
		return null;
	}

	const missing = taxonomies.filter(
		(taxonomy) =>
			REQUIRED_TAXONOMY_SLUGS.includes(taxonomy.slug) &&
			(assignedBySlug[taxonomy.slug] ?? []).length === 0
	);
	if (missing.length === 0) {
		return null;
	}

	return (
		<PluginPrePublishPanel
			title={__('Metadata', 'prc-taxonomies')}
			className="prc-metadata-prepublish"
			initialOpen
		>
			<p>
				{sprintf(
					/* translators: %s: list of taxonomy names, e.g. "Research Teams, Formats". */
					__('Not set yet: %s.', 'prc-taxonomies'),
					missing.map((taxonomy) => taxonomy.label).join(', ')
				)}
			</p>
			<Button variant="secondary" onClick={onOpen} __next40pxDefaultSize>
				{__('Edit metadata', 'prc-taxonomies')}
			</Button>
		</PluginPrePublishPanel>
	);
}
