import { __ } from '@wordpress/i18n';
import { useEffect, useMemo, useState } from '@wordpress/element';
import { useDispatch } from '@wordpress/data';
import { Button, Spinner } from '@wordpress/components';
import { useViewportMatch } from '@wordpress/compose';
import { DataForm } from '@wordpress/dataviews';
import {
	PluginDocumentSettingPanel,
	store as editorStore,
} from '@wordpress/editor';
import { registerPlugin } from '@wordpress/plugins';
import { buildFields } from './fields';
import MetadataModal from './metadata-modal';
import PrePublishReminder from './pre-publish-reminder';
import useApplyDraft from './use-apply-draft';
import useMetadataState from './use-metadata-state';
import {
	buildDraft,
	flattenTaxonomies,
	getMetadataConfig,
	normalizeDraft,
	primaryFieldId,
	termsFieldId,
} from './utils';
import './style.scss';

const PANEL_LAYOUT = {
	type: 'panel',
	labelPosition: 'side',
	openAs: 'dropdown',
};

function buildPanelForm(groups) {
	return {
		fields: groups.map((group) => ({
			id: group.id,
			label: group.label,
			layout: { type: 'regular' },
			children: group.taxonomies.map((taxonomy) =>
				taxonomy.hasPrimary
					? {
							id: termsFieldId(taxonomy),
							label: taxonomy.label,
							layout: PANEL_LAYOUT,
							children: [
								termsFieldId(taxonomy),
								primaryFieldId(taxonomy),
							],
						}
					: { id: termsFieldId(taxonomy), layout: PANEL_LAYOUT }
			),
		})),
	};
}

function MetadataPanel() {
	const { canEdit, groups } = useMemo(() => getMetadataConfig(), []);
	const taxonomies = useMemo(() => flattenTaxonomies(groups), [groups]);
	const { removeEditorPanel, closePublishSidebar } = useDispatch(editorStore);
	const isMobileViewport = useViewportMatch('medium', '<');
	const [isOpen, setIsOpen] = useState(false);
	const metadata = useMetadataState(taxonomies);
	const { assignedBySlug, optionsBySlug, primaryTerms } = metadata;
	const applyDraft = useApplyDraft(taxonomies, metadata);

	const draft = useMemo(
		() => buildDraft(taxonomies, assignedBySlug, primaryTerms),
		[taxonomies, assignedBySlug, primaryTerms]
	);
	const fields = useMemo(
		() => buildFields({ taxonomies, optionsBySlug, draft, canEdit }),
		[taxonomies, optionsBySlug, draft, canEdit]
	);
	const form = useMemo(() => buildPanelForm(groups), [groups]);

	// The core panels are replaced for everyone, including users who cannot edit.
	useEffect(() => {
		for (const taxonomy of taxonomies) {
			removeEditorPanel(`taxonomy-panel-${taxonomy.slug}`);
		}
	}, [taxonomies, removeEditorPanel]);

	if (taxonomies.length === 0) {
		return null;
	}

	return (
		<>
			<PluginDocumentSettingPanel
				name="prc-taxonomies-metadata"
				title={__('Metadata', 'prc-taxonomies')}
				className="prc-metadata-panel"
			>
				{metadata.isLoading ? (
					<Spinner />
				) : (
					<DataForm
						data={draft}
						fields={fields}
						form={form}
						onChange={(edits) =>
							applyDraft(
								normalizeDraft(
									{ ...draft, ...edits },
									taxonomies
								)
							)
						}
					/>
				)}
				{canEdit && (
					<Button
						variant="secondary"
						className="prc-metadata-panel__edit"
						onClick={() => setIsOpen(true)}
						disabled={metadata.isLoading}
						accessibleWhenDisabled
						__next40pxDefaultSize
					>
						{__('Edit metadata', 'prc-taxonomies')}
					</Button>
				)}
			</PluginDocumentSettingPanel>
			{canEdit && (
				<PrePublishReminder
					taxonomies={taxonomies}
					assignedBySlug={metadata.assignedBySlug}
					isLoading={metadata.isLoading}
					onOpen={() => {
						// Below 782px the publish panel stacks above modal overlays.
						if (isMobileViewport) {
							closePublishSidebar();
						}
						setIsOpen(true);
					}}
				/>
			)}
			{canEdit && isOpen && (
				<MetadataModal
					groups={groups}
					metadata={metadata}
					onRequestClose={() => setIsOpen(false)}
				/>
			)}
		</>
	);
}

registerPlugin('prc-taxonomies-metadata', { render: MetadataPanel });
