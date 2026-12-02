import { __ } from '@wordpress/i18n';
import { useCallback, useMemo, useState } from '@wordpress/element';
import { Button, Modal } from '@wordpress/components';
import { DataForm } from '@wordpress/dataviews';
import { Tabs } from '@wordpress/ui';
import { buildFields } from './fields';
import useApplyDraft from './use-apply-draft';
import {
	buildDraft,
	diffDraft,
	flattenTaxonomies,
	normalizeDraft,
	primaryFieldId,
	termsFieldId,
} from './utils';

function buildGroupForm(group) {
	return {
		layout: { type: 'regular', labelPosition: 'top' },
		fields: group.taxonomies.flatMap((taxonomy) =>
			taxonomy.hasPrimary
				? [termsFieldId(taxonomy), primaryFieldId(taxonomy)]
				: [termsFieldId(taxonomy)]
		),
	};
}

function countSelected(group, draft) {
	return group.taxonomies.reduce(
		(total, taxonomy) =>
			total + (draft[termsFieldId(taxonomy)] ?? []).length,
		0
	);
}

export default function MetadataModal({ groups, metadata, onRequestClose }) {
	const { assignedBySlug, optionsBySlug, primaryTerms } = metadata;
	const taxonomies = useMemo(() => flattenTaxonomies(groups), [groups]);
	const applyDraft = useApplyDraft(taxonomies, metadata);

	const initialDraft = useMemo(
		() => buildDraft(taxonomies, assignedBySlug, primaryTerms),
		// Snapshot once on open: later store changes must not clobber edits.
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[]
	);
	const [draft, setDraft] = useState(initialDraft);

	const fields = useMemo(
		() => buildFields({ taxonomies, optionsBySlug, draft, canEdit: true }),
		[taxonomies, optionsBySlug, draft]
	);
	const forms = useMemo(() => groups.map(buildGroupForm), [groups]);

	const onChange = useCallback(
		(edits) =>
			setDraft((previous) =>
				normalizeDraft({ ...previous, ...edits }, taxonomies)
			),
		[taxonomies]
	);

	const changes = useMemo(
		() => diffDraft({ taxonomies, draft, assignedBySlug, primaryTerms }),
		[taxonomies, draft, assignedBySlug, primaryTerms]
	);
	const hasChanges =
		Object.keys(changes.termEdits).length > 0 ||
		null !== changes.primaryTerms;

	const onApply = () => {
		applyDraft(draft);
		onRequestClose();
	};

	return (
		<Modal
			title={__('Edit metadata', 'prc-taxonomies')}
			onRequestClose={onRequestClose}
			size="large"
			className="prc-metadata-modal"
		>
			<p className="prc-metadata-modal__intro">
				{__(
					'Changes apply to the post when you save or update it.',
					'prc-taxonomies'
				)}
			</p>
			<Tabs.Root defaultValue={groups[0]?.id}>
				<Tabs.List className="prc-metadata-modal__tabs">
					{groups.map((group) => {
						const count = countSelected(group, draft);
						return (
							<Tabs.Tab key={group.id} value={group.id}>
								{count > 0
									? `${group.label} (${count})`
									: group.label}
							</Tabs.Tab>
						);
					})}
				</Tabs.List>
				{groups.map((group, index) => (
					<Tabs.Panel
						key={group.id}
						value={group.id}
						className="prc-metadata-modal__panel"
					>
						<DataForm
							data={draft}
							fields={fields}
							form={forms[index]}
							onChange={onChange}
						/>
					</Tabs.Panel>
				))}
			</Tabs.Root>
			<div className="prc-metadata-modal__actions">
				<Button
					variant="tertiary"
					onClick={onRequestClose}
					__next40pxDefaultSize
				>
					{__('Cancel', 'prc-taxonomies')}
				</Button>
				<Button
					variant="primary"
					__next40pxDefaultSize
					onClick={onApply}
					disabled={!hasChanges}
					accessibleWhenDisabled
				>
					{__('Apply', 'prc-taxonomies')}
				</Button>
			</div>
		</Modal>
	);
}
