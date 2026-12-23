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
 * tiered Hybrid Form gameplay effects.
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
 * Names of the Active Effects that represent the Hybrid Form: the base form and the two
 * upgrades that replace it. Used to recognise the effects (see `hybrid-form.js`) and, in turn,
 * which "feature" items are Hybrid Form tiers (see `hybrid-form-sheet.js`'s automatic
 * `flags.core.sheetClass` assignment) — shared here so both stay in sync with the same list.
 * @type {string[]}
 */
export const HYBRID_FORM_EFFECT_NAMES = ['Hybrid Form', 'Hybrid Form - Feral', 'Hybrid Form - Apex Hunter'];

/**
 * Flag key (under this module's scope) storing a Hybrid Form tier item's configured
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
 * Id of the "Daggerheart: Nice Sheets" module. Its character sheet carries this id as a class on
 * the window and replaces the system's header layout, so the Hybrid Form button needs a different
 * anchor and look there (see `hybrid-form.js` and `styles/nice-sheets.css`).
 * @type {string}
 */
export const NICE_SHEETS_ID = 'dh-nice-sheets';
