/*!
 * Void for Daggerheart
 * Copyright (c) 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import {
    MODULE_ID,
    HYBRID_FORM_FORMS_FLAG,
    HYBRID_FORM_FORMS_MAX,
    HYBRID_FORM_DEFAULT_SIZE,
    HYBRID_FORM_DEFAULT_SCALE
} from './constants.js';

/**
 * Reads a Hybrid Form tier item's configured token appearances, always returning an
 * array of exactly {@link HYBRID_FORM_FORMS_MAX} entries — missing or short data is
 * padded with `null` so callers never have to guard against a partial array.
 * @param {foundry.documents.Item} item
 * @returns {Array<{img: string, size: number, scale: number}|null>}
 */
export function getForms(item) {
    const stored = item.getFlag(MODULE_ID, HYBRID_FORM_FORMS_FLAG);
    const forms = Array.isArray(stored) ? stored.slice(0, HYBRID_FORM_FORMS_MAX) : [];

    while (forms.length < HYBRID_FORM_FORMS_MAX) forms.push(null);

    return forms;
}

/**
 * Writes a single slot's data, leaving the other slots untouched, and persists the
 * whole array back to the flag (flags round-trip a plain array as-is — there is no
 * schema to fight, unlike a Document's `system` data).
 * @param {foundry.documents.Item} item
 * @param {number} index - Slot index, `0` to `{@link HYBRID_FORM_FORMS_MAX} - 1`.
 * @param {{img: string, size?: number, scale?: number}} data
 * @returns {Promise<void>}
 */
export async function setForm(item, index, data) {
    const forms = getForms(item);
    forms[index] = {
        img: data.img,
        size: data.size ?? HYBRID_FORM_DEFAULT_SIZE,
        scale: data.scale ?? HYBRID_FORM_DEFAULT_SCALE
    };
    await item.setFlag(MODULE_ID, HYBRID_FORM_FORMS_FLAG, forms);
}

/**
 * Empties a single slot.
 * @param {foundry.documents.Item} item
 * @param {number} index - Slot index, `0` to `{@link HYBRID_FORM_FORMS_MAX} - 1`.
 * @returns {Promise<void>}
 */
export async function clearForm(item, index) {
    const forms = getForms(item);
    forms[index] = null;
    await item.setFlag(MODULE_ID, HYBRID_FORM_FORMS_FLAG, forms);
}
