/*!
 * Void for Daggerheart
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/** @type {string} The module's unique identifier, mirrored from module.json. */
export const MODULE_ID = 'the-void-unofficial';

/**
 * Flag key (under this module's scope) marking a "subclass" item as Order of the
 * Lycan. Written manually on the relevant compendium item — this module only
 * reads it to identify the subclass, so renaming the item cannot break detection.
 * @type {string}
 */
export const ORDER_OF_THE_LYCAN_FLAG = 'orderOfTheLycan';

/**
 * Flag key (under this module's scope) marking the Active Effect this module
 * creates on the actor to drive the Hybrid Form token light. Lets the module
 * find and replace/remove its own effect without touching the subclass's own
 * Hybrid Form gameplay effect.
 * @type {string}
 */
export const HYBRID_FORM_APPEARANCE_FLAG = 'hybridFormAppearance';

/**
 * Flag key (under this module's scope), written on a Token itself, storing its
 * texture as it was before Hybrid Form overrode it. Active Effect changes cannot
 * reliably force the canvas to reload a token's sprite texture, so the image swap
 * is done with a direct, persisted Token update instead — which means (unlike the
 * light) the original value has to be snapshotted here to be restored on revert.
 * @type {string}
 */
export const HYBRID_FORM_TOKEN_SNAPSHOT_FLAG = 'hybridFormTextureSnapshot';

/**
 * Identifier of the Hybrid Form bonus. The effect that carries it is the form itself, and the
 * `bonusAdjustment` changes of Feral Empowerment and Apex Hunter aim at it to raise its die.
 * @type {string}
 */
export const HYBRID_FORM_BONUS_ID = 'hybrid-form';

/**
 * Flag key (under this module's scope) storing the Hybrid Form item's configured
 * token appearances: an array of exactly {@link HYBRID_FORM_FORMS_MAX} slots, each
 * either `null` (empty) or `{img, size, scale}`. Authored via the "Forms" tab this
 * module adds to the item's sheet.
 * @type {string}
 */
export const HYBRID_FORM_FORMS_FLAG = 'hybridFormForms';

/** @type {number} Number of token-appearance slots offered on the "Forms" tab. */
export const HYBRID_FORM_FORMS_MAX = 5;

/** @type {number} Default grid size (both width and height) for a newly picked Forms slot. */
export const HYBRID_FORM_DEFAULT_SIZE = 1;

/** @type {number} Default art scale for a newly picked Forms slot. */
export const HYBRID_FORM_DEFAULT_SCALE = 1;

/**
 * The id Foundry gives the sheet that adds the "Forms" tab: the `${scope}.${ClassName}` convention
 * of `Items.registerSheet`, confirmed live against a running v14 client.
 * @type {string}
 */
export const VOID_FEATURE_SHEET_ID = `${MODULE_ID}.VoidFeatureSheet`;

/**
 * Hidden world setting written by version 1.6.0 only, when the refresh ran a single time. It is
 * still read, never written: true means the world already had the first revision.
 * @type {string}
 */
export const CHARACTERS_REFRESHED_SETTING = 'charactersRefreshed';

/**
 * Hidden world setting: how many of the revisions in `refresh-characters.js` this world has had.
 * @type {string}
 */
export const CHARACTERS_REVISION_SETTING = 'charactersRevision';

/**
 * Id of the "Daggerheart: Nice Sheets" module. Its character sheet carries this id as a class on
 * the window and replaces the system's header layout, so the Hybrid Form button needs a different
 * anchor and look there (see `hybrid-form.js` and `styles/nice-sheets.css`).
 * @type {string}
 */
export const NICE_SHEETS_ID = 'dh-nice-sheets';
