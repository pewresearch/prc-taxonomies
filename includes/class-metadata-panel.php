<?php
/**
 * Metadata panel configuration for the block editor document sidebar.
 *
 * @package PRC\Platform\Taxonomies
 */

namespace PRC\Platform\Taxonomies;

use PRC\Platform\Schema_SEO\Primary_Term;

/**
 * Describes which classification taxonomies appear in the editor "Metadata" panel.
 *
 * The block editor script reads this payload from `window.prcTaxonomiesSurfaces.metadata`.
 */
class Metadata_Panel {
	/**
	 * Taxonomies with more terms than this load matches on demand instead of all terms.
	 */
	const SEARCH_THRESHOLD = 200;

	/**
	 * Default groups: group id => array( label, taxonomies ).
	 *
	 * @return array
	 */
	public static function get_default_groups(): array {
		return array(
			'content-type' => array(
				'label'      => __( 'Content type', 'prc-taxonomies' ),
				'taxonomies' => array( 'formats', 'information_type' ),
			),
			'audience'     => array(
				'label'      => __( 'Audience and effort', 'prc-taxonomies' ),
				'taxonomies' => array( 'primary_audience', 'level_of_effort' ),
			),
			'ownership'    => array(
				'label'      => __( 'Teams and funding', 'prc-taxonomies' ),
				'taxonomies' => array( 'research-teams', '_fund_pool' ),
			),
			'collections'  => array(
				'label'      => __( 'Collections and datasets', 'prc-taxonomies' ),
				'taxonomies' => array( 'collection', 'datasets' ),
			),
			'geography'    => array(
				'label'      => __( 'Geography and language', 'prc-taxonomies' ),
				'taxonomies' => array( 'regions-countries', 'languages' ),
			),
		);
	}

	/**
	 * Constructor.
	 *
	 * @param Loader $loader Loader instance.
	 */
	public function __construct( $loader ) {
		$loader->add_filter( 'prc_taxonomies_surfaces', $this, 'add_metadata_surface', 10, 2 );
	}

	/**
	 * Add the metadata panel config to the editor surfaces payload.
	 *
	 * @hook prc_taxonomies_surfaces
	 *
	 * @param array  $surfaces  Surfaces payload.
	 * @param string $post_type Current post type.
	 * @return array
	 */
	public function add_metadata_surface( $surfaces, $post_type ) {
		$surfaces['metadata'] = self::get_config( (string) $post_type );
		return $surfaces;
	}

	/**
	 * Build the panel config for a post type.
	 *
	 * Groups without any taxonomy that applies to the post type are dropped.
	 *
	 * @param string $post_type Post type slug.
	 * @return array
	 */
	public static function get_config( string $post_type ): array {
		/**
		 * Filter the Metadata panel groups.
		 *
		 * @param array  $groups    Group id => array( 'label' => string, 'taxonomies' => string[] ).
		 * @param string $post_type Current post type.
		 */
		$groups = apply_filters( 'prc_taxonomies_metadata_panel_groups', self::get_default_groups(), $post_type );

		$post_type_taxonomies = '' !== $post_type ? get_object_taxonomies( $post_type ) : array();
		$primary_taxonomies   = self::get_primary_term_taxonomies( $post_type );
		$config_groups        = array();

		foreach ( $groups as $group_id => $group ) {
			$taxonomies = array();
			foreach ( (array) ( $group['taxonomies'] ?? array() ) as $slug ) {
				if ( ! in_array( $slug, $post_type_taxonomies, true ) ) {
					continue;
				}
				$taxonomy = get_taxonomy( $slug );
				if ( ! $taxonomy || empty( $taxonomy->show_in_rest ) ) {
					continue;
				}
				$searchable   = self::is_searchable( $taxonomy );
				$taxonomies[] = array(
					'slug'          => $slug,
					'label'         => $taxonomy->labels->name,
					'singularLabel' => $taxonomy->labels->singular_name,
					'restBase'      => ! empty( $taxonomy->rest_base ) ? $taxonomy->rest_base : $slug,
					'hierarchical'  => (bool) $taxonomy->hierarchical,
					'searchable'    => $searchable,
					'hasPrimary'    => in_array( $slug, $primary_taxonomies, true ),
					'manageUrl'     => admin_url( 'edit-tags.php?taxonomy=' . rawurlencode( $slug ) ),
				);
			}
			if ( empty( $taxonomies ) ) {
				continue;
			}
			$config_groups[] = array(
				'id'         => (string) $group_id,
				'label'      => (string) ( $group['label'] ?? $group_id ),
				'taxonomies' => $taxonomies,
			);
		}

		return array(
			'canEdit' => current_user_can( 'edit_others_posts' ),
			'groups'  => $config_groups,
		);
	}

	/**
	 * Whether the editor should search terms on demand instead of loading all of them.
	 *
	 * Search results show term names without ancestry, so use this only for taxonomies whose names are unique.
	 *
	 * @param \WP_Taxonomy $taxonomy Taxonomy object.
	 * @return bool
	 */
	protected static function is_searchable( \WP_Taxonomy $taxonomy ): bool {
		$count = wp_count_terms(
			array(
				'taxonomy'   => $taxonomy->name,
				'hide_empty' => false,
			)
		);
		return ! is_wp_error( $count ) && (int) $count > self::SEARCH_THRESHOLD;
	}

	/**
	 * Taxonomies that support a primary term for this post type.
	 *
	 * @param string $post_type Post type slug.
	 * @return string[]
	 */
	protected static function get_primary_term_taxonomies( string $post_type ): array {
		if ( '' === $post_type || ! post_type_supports( $post_type, 'prc-schema-seo' ) ) {
			return array();
		}
		if ( class_exists( Primary_Term::class ) ) {
			return Primary_Term::get_supported_taxonomies();
		}
		return array();
	}
}
