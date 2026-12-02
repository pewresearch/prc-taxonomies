import { useMemo, useRef, useState } from '@wordpress/element';
import { FormTokenField } from '@wordpress/components';
import { useDebounce } from '@wordpress/compose';
import apiFetch from '@wordpress/api-fetch';
import { addQueryArgs } from '@wordpress/url';
import { decodeEntities } from '@wordpress/html-entities';

const SEARCH_DELAY_MS = 300;
const SEARCH_RESULTS = 20;
const searchControls = new Map();
// Outlives the control, so search-picked labels survive a tab panel remount.
const knownLabels = new Map();

export function getKnownLabels(key) {
	if (!knownLabels.has(key)) {
		knownLabels.set(key, new Map());
	}
	return knownLabels.get(key);
}

async function searchTerms(restBase, search) {
	const terms = await apiFetch({
		path: addQueryArgs(`/wp/v2/${restBase}`, {
			search,
			per_page: SEARCH_RESULTS,
			_fields: 'id,name',
		}),
	});
	return terms.map((term) => ({
		value: String(term.id),
		label: decodeEntities(term.name),
	}));
}

/**
 * DataForm control for picking existing terms.
 *
 * The stock `array` control matches typed text against the element values,
 * which are term IDs here. This control matches against labels and maps the
 * chosen labels back to IDs.
 *
 * @param {Object}   props
 * @param {Object}   props.data                Form item.
 * @param {Object}   props.field               Normalized DataForm field.
 * @param {Function} props.onChange            DataForm change callback.
 * @param {boolean}  props.hideLabelFromVision Whether to hide the label.
 * @param {string}   [props.restBase]          When set, suggestions come from a REST search instead of the loaded elements.
 */
export default function TermTokenControl({
	data,
	field,
	onChange,
	hideLabelFromVision,
	restBase,
}) {
	const { label, description, getValue, setValue } = field;
	const elements = useMemo(() => field.elements ?? [], [field.elements]);
	const value = getValue({ item: data }) ?? [];

	const [found, setFound] = useState([]);
	const latestSearch = useRef(0);
	const known = getKnownLabels(restBase ?? field.id);
	for (const el of [...elements, ...found]) {
		known.set(el.value, el.label);
	}

	const search = useDebounce((input) => {
		const request = ++latestSearch.current;
		if (!restBase || !input.trim()) {
			setFound([]);
			return;
		}
		searchTerms(restBase, input.trim())
			.then((results) => {
				if (request === latestSearch.current) {
					setFound(results);
				}
			})
			.catch(() => {
				if (request === latestSearch.current) {
					setFound([]);
				}
			});
	}, SEARCH_DELAY_MS);

	const choices = restBase ? found : elements;
	const idByLabel = new Map(
		[...known].map(([termId, termLabel]) => [termLabel, termId])
	);
	const labelById = known;

	const tokens = value.map((id) => labelById.get(id) ?? id);

	return (
		<div
			className={
				hideLabelFromVision
					? 'prc-term-token-control--label-hidden'
					: undefined
			}
		>
			<FormTokenField
				label={label}
				value={tokens}
				help={description}
				suggestions={choices.map((el) => el.label)}
				onInputChange={restBase ? search : undefined}
				onChange={(nextTokens) => {
					const ids = nextTokens
						.map((token) =>
							idByLabel.get(
								typeof token === 'string' ? token : token.value
							)
						)
						.filter(Boolean);
					onChange(setValue({ item: data, value: ids }));
				}}
				__experimentalValidateInput={(token) => idByLabel.has(token)}
				__experimentalExpandOnFocus
				__experimentalShowHowTo={false}
				__next40pxDefaultSize
				__nextHasNoMarginBottom
				tokenizeOnBlur
			/>
		</div>
	);
}

/**
 * A cached DataForm control that searches a taxonomy's terms through REST.
 * The component identity must stay stable across renders or the field remounts.
 *
 * @param {string} restBase REST base of the taxonomy.
 * @return {Function} DataForm `Edit` component.
 */
export function getSearchTermControl(restBase) {
	if (!searchControls.has(restBase)) {
		searchControls.set(restBase, (props) => (
			<TermTokenControl {...props} restBase={restBase} />
		));
	}
	return searchControls.get(restBase);
}
