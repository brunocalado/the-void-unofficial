/*!
 * Void for Daggerheart
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import * as VoidFeatures from './features.js';
import { MODULE_ID, CHARACTERS_REFRESHED_SETTING, CHARACTERS_REVISION_SETTING } from './constants.js';
import { onRenderActorSheet as onRenderHybridForm, onPreUpdateActor } from './hybrid-form.js';
import {
    registerVoidFeatureSheet,
    ensureVoidFeatureSheet,
    ensureVoidFeatureSheetsOnActor,
    ensureVoidFeatureSheetsInWorld
} from './hybrid-form-sheet.js';
import { refreshCharacters } from './refresh-characters.js';

console.log(`${MODULE_ID} | Module JS Loaded`);

Hooks.once('init', () => {
    console.log(`${MODULE_ID} | Initializing The Void (Unofficial)`);

    window.Void = window.Void || {};
    Object.assign(window.Void, VoidFeatures);

    game.settings.register(MODULE_ID, CHARACTERS_REFRESHED_SETTING, {
        scope: 'world',
        config: false,
        type: Boolean,
        default: false
    });
    game.settings.register(MODULE_ID, CHARACTERS_REVISION_SETTING, {
        scope: 'world',
        config: false,
        type: Number,
        default: 0
    });

    registerVoidFeatureSheet();

    console.log(`${MODULE_ID} | Void features registered:`, Object.keys(VoidFeatures));
});

Hooks.on('renderHandlebarsApplication', (app, element) => {
    onRenderHybridForm(app, element);
});

Hooks.on('preUpdateActor', (actor, changed) => {
    onPreUpdateActor(actor, changed);
});

Hooks.on('createItem', item => {
    ensureVoidFeatureSheet(item).catch(err => console.error(`${MODULE_ID} | Failed to set Hybrid Form's sheet class.`, err));
});

// `createItem` does NOT fire for items that arrive already embedded in an actor's own creation
// payload (confirmed live: zero fires) — exactly what happens importing a character JSON with
// its Hybrid Form items already present. This hook covers that path directly, so a freshly
// imported/created actor doesn't need a page reload before its "Forms" tab appears.
Hooks.on('createActor', actor => {
    ensureVoidFeatureSheetsOnActor(actor).catch(err =>
        console.error(`${MODULE_ID} | Failed to set Hybrid Form's sheet class on a newly created actor's items.`, err)
    );
});

Hooks.once('ready', async () => {
    if (!game.user.isActiveGM) return;
    await registerVoidDomains();
    // Before the sheets: a refreshed item is what tells a Hybrid Form item apart.
    await refreshCharacters();
    await ensureVoidFeatureSheetsInWorld();
});

/**
 * Registers Blood as a homebrew domain in the Daggerheart system settings.
 * Skips any domain that is already present to avoid duplicates.
 *
 * The Daggerheart 'Homebrew' setting is a DhHomebrew DataModel instance.
 * We must call .toObject() before spreading to obtain a plain JSON-serializable
 * representation — spreading the DataModel instance directly omits nested fields
 * (restMoves, adversaryTypes, resources, etc.) that are not enumerable own properties,
 * which would silently wipe the system's default downtime actions on save.
 *
 * @returns {Promise<void>}
 */
async function registerVoidDomains() {
    let homebrewSettings;
    try {
        homebrewSettings = game.settings.get('daggerheart', 'Homebrew');
    } catch (e) {
        console.warn(`${MODULE_ID} | Could not read Daggerheart 'Homebrew' setting.`, e);
        return;
    }

    if (!homebrewSettings) return;

    const domainData = {
        blood: { id: 'blood', label: 'Blood', src: 'icons/svg/blood.svg', description: 'The Blood domain.', color: '#ad0000' }
    };

    // Convert the DataModel instance to a plain object so all nested fields are preserved.
    const plain = homebrewSettings.toObject();
    const currentDomains = { ...(plain.domains || {}) };

    let hasUpdates = false;
    let added = false;
    for (const [key, data] of Object.entries(domainData)) {
        const current = currentDomains[key];
        if (!current) {
            console.log(`${MODULE_ID} | Registering missing domain: ${data.label}`);
            currentDomains[key] = data;
            hasUpdates = added = true;
        } else if (!current.color || current.color === '#000000') {
            // Older versions registered the domain without a color, so it took the schema's
            // '#000000' default — a black medallion on sheets that paint domains in their color
            // (e.g. Nice Sheets). Only that default is replaced; a color the GM chose is kept.
            currentDomains[key] = { ...current, color: data.color };
            hasUpdates = true;
        }
    }

    if (!hasUpdates) return;

    try {
        await game.settings.set('daggerheart', 'Homebrew', { ...plain, domains: currentDomains });
        if (added) ui.notifications.info(`${MODULE_ID} | Registered the Blood domain in Homebrew Settings.`);
    } catch (err) {
        console.error(`${MODULE_ID} | Failed to update Homebrew settings:`, err);
    }
}
