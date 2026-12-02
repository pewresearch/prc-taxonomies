import { __, sprintf } from '@wordpress/i18n';
import { ExternalLink, VisuallyHidden } from '@wordpress/components';
import { Icon, starFilled } from '@wordpress/icons';
import TermTokenControl, {
	getKnownLabels,
	getSearchTermControl,
} from './term-token-control';
import { primaryFieldId, termsFieldId } from './utils';

function TermsSummary({ ids, primaryId, options, knownLabels }) {
	if (ids.length === 0) {
		return (
			<span className="prc-metadata-terms__empty">
				{__('Not set', 'prc-taxonomies')}
			</span>
		);
	}
	const labelById = new Map(
		options.map((option) => [option.value, option.label])
	);
	const ordered = primaryId
		? [primaryId, ...ids.filter((id) => id !== primaryId)]
		: ids;
	return (
		<span className="prc-metadata-terms">
			{ordered.map((id) => (
				<span key={id} className="prc-metadata-terms__term">
					{labelById.get(id) ?? knownLabels?.get(id) ?? id}
					{id === primaryId && ids.length > 1 && (
						<span
							className="prc-metadata-terms__primary"
							title={__('Primary', 'prc-taxonomies')}
						>
							<Icon
								icon={starFilled}
								size={16}
								aria-hidden="true"
							/>
							<VisuallyHidden>
								{__('Primary', 'prc-taxonomies')}
							</VisuallyHidden>
						</span>
					)}
				</span>
			))}
		</span>
	);
}

/**
 * DataForm fields for the metadata taxonomies, shared by the panel and the modal.
 *
 * @param {Object}  args
 * @param {Array}   args.taxonomies    Flat taxonomy config list.
 * @param {Object}  args.optionsBySlug Term options by taxonomy slug.
 * @param {Object}  args.draft         Draft values keyed by field ID.
 * @param {boolean} args.canEdit       Whether the user can edit the terms.
 * @return {Array} DataForm fields.
 */
export function buildFields({ taxonomies, optionsBySlug, draft, canEdit }) {
	return taxonomies.flatMap((taxonomy) => {
		const options = optionsBySlug[taxonomy.slug] ?? [];
		const selected = draft[termsFieldId(taxonomy)] ?? [];
		const knownLabels = taxonomy.searchable
			? getKnownLabels(taxonomy.restBase)
			: undefined;
		const fields = [
			{
				id: termsFieldId(taxonomy),
				label: taxonomy.label,
				type: 'array',
				Edit: taxonomy.searchable
					? getSearchTermControl(taxonomy.restBase)
					: TermTokenControl,
				render: ({ item }) => (
					<TermsSummary
						ids={item[termsFieldId(taxonomy)] ?? []}
						primaryId={
							taxonomy.hasPrimary
								? item[primaryFieldId(taxonomy)]
								: ''
						}
						options={options}
						knownLabels={knownLabels}
					/>
				),
				elements: options,
				readOnly: !canEdit,
				description: (
					<ExternalLink href={taxonomy.manageUrl}>
						{sprintf(
							/* translators: %s: taxonomy name, e.g. "Formats". */
							__('Manage %s terms', 'prc-taxonomies'),
							taxonomy.label
						)}
					</ExternalLink>
				),
			},
		];
		if (taxonomy.hasPrimary) {
			fields.push({
				id: primaryFieldId(taxonomy),
				label: sprintf(
					/* translators: %s: singular taxonomy name, e.g. "Research Team". */
					__('Primary %s', 'prc-taxonomies'),
					taxonomy.singularLabel
				),
				type: 'text',
				Edit: 'select',
				elements: selected.map((id) => ({
					value: id,
					label:
						options.find((option) => option.value === id)?.label ??
						knownLabels?.get(id) ??
						id,
				})),
				isDisabled: selected.length === 0,
				readOnly: !canEdit,
			});
		}
		return fields;
	});
}
