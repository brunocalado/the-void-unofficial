/*!
 * Void for Daggerheart
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import {
    MODULE_ID,
    CHARACTERS_REFRESHED_SETTING,
    CHARACTERS_REVISION_SETTING,
    HYBRID_FORM_DEFAULT_SIZE,
    HYBRID_FORM_FORMS_FLAG,
    HYBRID_FORM_FORMS_MAX,
    VOID_FEATURE_SHEET_ID
} from './constants.js';
import { isHybridFormEffect } from './helpers.js';
import { getForms } from './hybrid-form-forms.js';

const HYBRID_FORM = 'JIO4bvmWGH4tTXpQ';
const FERAL_EMPOWERMENT = 'GXYbLE8fG6fmGvFE';
const APEX_HUNTER = 'wzcb3ulBdZXilzTS';
const THEURGY = 'CPp49GJymx2zqDCq';

/**
 * Compendium ids of the entries changed by each revision, oldest first. Append a new Set for the
 * next one; never edit a released one, because worlds that already had it would not get the change.
 *
 * A character holds copies, so the old ones keep their old behavior until they are refreshed.
 * Entries that did not change are left out: refreshing them would only overwrite a table's edits.
 * @type {Set<string>[]}
 */
const REVISIONS = [
    // Rules moved to the actions and effects of Daggerheart 2.14.1.
    new Set([
        HYBRID_FORM,
        FERAL_EMPOWERMENT,
        APEX_HUNTER,
        'H8iGhoEsLwbhmUjb', // Regeneration
        '8EGGJmnqPBs9CrO9', // Shadowed Grit
        'otb0ThXWuqQzzWho', // Crimson Rite
        'nzz41ObX6ZxHIyZp', // Power Through Pain
        'zc1Gfhp0041tWVtS', // Hopeful Strike
        'oHefvFb6J5qbWOmY', // Divine Commander
        '7U4qdkdzGB6INR0L', // Second Circle - Angel
        'wYlAjI2Tb6DCfVfV', // Third Circle - Archangel
        '7oFN0erXXlKAdDJ3', // Second Circle - Shambling Corpse
        'Mctq5aouyioyeUir', // Third Circle - Ghosts
        'bHwzeCVz0Ouy23Tc', // Hunger of the Grave
        'UXD91Ovmi6jgGMbC', // Ghostly Protectors
        '5jgF2jDcmid2Yp2f' // Deathly Warrior
    ]),
    // In Daggerheart 2.15.0 roll targets no longer carry their actor, and the damage of an action
    // no longer scales with the cost the player picks.
    new Set([
        'H8iGhoEsLwbhmUjb', // Regeneration
        '8EGGJmnqPBs9CrO9', // Shadowed Grit
        'nzz41ObX6ZxHIyZp' // Power Through Pain
    ])
];

/**
 * Ids of the effects Feral Empowerment and Apex Hunter used to carry, one whole Hybrid Form each.
 * Ids rather than names, because a character keeps the ids and a translation changes the names.
 * @type {string[]}
 */
const OLD_FORM_EFFECTS = ['Bs30remPTCTrXfUM', 'YyJLc4bZq06aTe6r'];

/**
 * Text that used to declare the token image inside the description, before the Forms tab existed,
 * e.g. `Set Token Image with {{{worlds/my-world/wolf.webp}}}`. The tokens it drew had 1.5x art.
 * @type {RegExp}
 */
const TOKEN_IMAGE_MARKER = /Set Token Image with\s*\{\{\{(.+?)\}\}\}/i;

/** @type {number} */
const TOKEN_IMAGE_MARKER_SCALE = 1.5;

/**
 * The compendium id an item was copied from, or null when it is not from this module.
 * @param {foundry.documents.Item} item
 * @returns {string|null}
 */
function _sourceId(item) {
    const uuid = item.refreshSourceUuid;
    return uuid?.startsWith(`Compendium.${MODULE_ID}.`) ? uuid.split('.').at(-1) : null;
}

/**
 * The token appearances declared on one Hybrid Form item: the forms saved on it or, with none
 * saved, the image its description names.
 * @param {foundry.documents.Item} item
 * @returns {{img: string, size: number, scale: number}[]}
 */
function _declaredForms(item) {
    const saved = getForms(item).filter(Boolean);
    if (saved.length) return saved;

    const img = TOKEN_IMAGE_MARKER.exec(item.system.description ?? '')?.[1].trim();
    // The compendium shipped the literal `{{{path}}}`, which is not an image. `validate` returns
    // undefined for a valid value and a failure object, never null, for an invalid one.
    const isImage = img && foundry.documents.TokenDocument.schema.getField('texture.src').validate(img) === undefined;
    return isImage ? [{ img, size: HYBRID_FORM_DEFAULT_SIZE, scale: TOKEN_IMAGE_MARKER_SCALE }] : [];
}

/**
 * Gathers the token appearances of all three tiers on the base item, the only one that has the
 * Forms tab now. Each tier used to hold its own.
 * @param {Map<string, foundry.documents.Item>} items - The actor's items by compendium id.
 * @returns {Promise<void>}
 */
async function _moveForms(items) {
    const base = items.get(HYBRID_FORM);
    if (!base) return;

    const forms = _declaredForms(base);
    for (const item of [items.get(FERAL_EMPOWERMENT), items.get(APEX_HUNTER)]) {
        if (!item) continue;
        // Many tables set the same image on every tier, and a single form needs no picker.
        for (const form of _declaredForms(item)) if (!forms.some(({ img }) => img === form.img)) forms.push(form);
    }

    if (forms.length > getForms(base).filter(Boolean).length) {
        await base.setFlag(MODULE_ID, HYBRID_FORM_FORMS_FLAG, forms.slice(0, HYBRID_FORM_FORMS_MAX));
    }
}

/**
 * Replaces the given entries on one character with their compendium version.
 *
 * `refreshFromCompendium` keeps what places the item on the character (`granter`, flags, vault
 * state) and whether a surviving effect is disabled. It resets resource counters, and it deletes
 * the old tier effects, so both are read before and written back after.
 *
 * @param {foundry.documents.Actor} actor
 * @param {Set<string>} entries - Compendium ids of the entries to replace.
 * @returns {Promise<boolean>} Whether the character had anything to refresh.
 */
async function _refreshCharacter(actor, entries) {
    const items = new Map(actor.items.map(item => [_sourceId(item), item]));
    const changed = actor.items.filter(item => entries.has(_sourceId(item)));
    const theurgy = items.get(THEURGY);

    // The subclass itself is not refreshed: its links to the features already on the character
    // would be replaced by links to the compendium.
    if (theurgy && !theurgy.system.spellcastingTrait) await theurgy.update({ 'system.spellcastingTrait': 'knowledge' });
    if (!changed.length) return false;

    // The refresh keeps flags, so the upper tiers still hold their old forms. Moving them again
    // would bring back a form the player has since cleared from Hybrid Form.
    if (entries.has(HYBRID_FORM)) await _moveForms(items);

    const counters = changed
        .filter(item => item.system.resource?.value)
        .map(item => ({ _id: item.id, 'system.resource.value': item.system.resource.value }));
    const transformed = changed.some(item => OLD_FORM_EFFECTS.some(id => item.effects.get(id)?.disabled === false));

    const operations = await Promise.all(changed.map(item => item.refreshFromCompendium({ save: false })));
    await foundry.documents.modifyBatch(operations.flat());

    if (counters.length) await actor.updateEmbeddedDocuments('Item', counters);
    if (transformed) await items.get(HYBRID_FORM)?.effects.find(isHybridFormEffect)?.update({ disabled: false });

    for (const id of [FERAL_EMPOWERMENT, APEX_HUNTER]) {
        const item = items.get(id);
        if (item?.getFlag('core', 'sheetClass') === VOID_FEATURE_SHEET_ID) await item.unsetFlag('core', 'sheetClass');
    }

    return true;
}

/**
 * Brings the characters of a world that already existed up to the current version of this module's
 * features, once per revision. Run from the `ready` hook, on the active GM's client only.
 *
 * Done for the GM instead of asked of them: a character has up to five of these entries, and one
 * left behind is a feature that silently does nothing. If a character fails, the revision is not
 * recorded, and the next load tries again; running twice writes the same data.
 *
 * @returns {Promise<void>}
 */
export async function refreshCharacters() {
    // Worlds refreshed by 1.6.0 only have the old boolean, which stands for the first revision.
    const done = Math.max(
        game.settings.get(MODULE_ID, CHARACTERS_REVISION_SETTING),
        game.settings.get(MODULE_ID, CHARACTERS_REFRESHED_SETTING) ? 1 : 0
    );
    if (done >= REVISIONS.length) return;
    const entries = new Set(REVISIONS.slice(done).flatMap(set => [...set]));

    let refreshed = 0;
    const failed = [];
    for (const actor of game.actors) {
        if (actor.type !== 'character') continue;
        try {
            if (await _refreshCharacter(actor, entries)) refreshed++;
        } catch (err) {
            failed.push(actor.name);
            console.error(`${MODULE_ID} | Failed to update the features of ${actor.name}.`, err);
        }
    }

    if (refreshed) {
        ui.notifications.info(`Void for Daggerheart updated its features on ${refreshed} character(s).`);
    }
    if (failed.length) {
        ui.notifications.error(
            `Void for Daggerheart could not update its features on: ${failed.join(', ')}. It will try again the next time the world loads.`
        );
        return;
    }
    await game.settings.set(MODULE_ID, CHARACTERS_REVISION_SETTING, REVISIONS.length);
}
