/*!
 * Void for Daggerheart
 * Copyright (c) 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, HYBRID_FORM_DEFAULT_SIZE, HYBRID_FORM_DEFAULT_SCALE, HYBRID_FORM_EFFECT_NAMES } from './constants.js';
import { getForms, setForm, clearForm } from './hybrid-form-forms.js';

/** @type {string} Template for the "Forms" tab this module adds to the feature sheet. */
const FORMS_TAB_TEMPLATE = `modules/${MODULE_ID}/templates/hybrid-form-forms-tab.hbs`;

/**
 * The per-document sheet override id {@link registerVoidFeatureSheet} registers `VoidFeatureSheet`
 * under — Foundry's own `${scope}.${ClassName}` convention for `Items.registerSheet`, confirmed
 * live against a running v14 client.
 * @type {string}
 */
const VOID_FEATURE_SHEET_ID = `${MODULE_ID}.VoidFeatureSheet`;

/**
 * Ensures a Hybrid Form tier item (base/Feral/Apex Hunter) uses {@link VoidFeatureSheet} instead
 * of the system's stock feature sheet, by setting Foundry's own per-document
 * `flags.core.sheetClass` override — the mechanism that scopes the "Forms" tab to just these
 * items (see {@link registerVoidFeatureSheet}).
 *
 * Applied automatically rather than left as a manual step: there is no reason a GM should have
 * to discover and use Foundry's sheet-configuration menu on three specific compendium items just
 * to get a tab this module ships. Detection reuses {@link HYBRID_FORM_EFFECT_NAMES}, the same
 * list `hybrid-form.js` uses to recognise these items, so it can't drift out of sync with which
 * items actually are Hybrid Form tiers.
 *
 * @param {foundry.documents.Item} item
 * @returns {Promise<void>}
 */
export async function ensureVoidFeatureSheet(item) {
    // Only the GM writes this: every GM client would otherwise race to set the same flag, and a
    // player may not hold UPDATE permission on an item that isn't theirs.
    if (!game.user.isGM) return;
    if (item.type !== 'feature') return;
    if (!item.effects.some(effect => HYBRID_FORM_EFFECT_NAMES.includes(effect.name))) return;
    if (item.getFlag('core', 'sheetClass') === VOID_FEATURE_SHEET_ID) return;

    await item.setFlag('core', 'sheetClass', VOID_FEATURE_SHEET_ID);
}

/**
 * Sweeps every item already in the world (actors' embedded items and world-level items) and
 * applies {@link ensureVoidFeatureSheet} to each. Compendium packs are deliberately left alone —
 * this module never writes compendium source data, per this repo's convention.
 *
 * Run once from the `ready` hook to fix up Hybrid Form items that existed before this module
 * gained the "Forms" tab (e.g. characters imported, or built, before this update). Newly created
 * items are covered separately by the `createItem` hook calling {@link ensureVoidFeatureSheet}
 * directly.
 * @returns {Promise<void>}
 */
export async function ensureVoidFeatureSheetsInWorld() {
    if (!game.user.isGM) return;

    const items = [...game.items, ...game.actors.contents.flatMap(actor => [...actor.items])];
    for (const item of items) await ensureVoidFeatureSheet(item);
}

/**
 * Registers {@link VoidFeatureSheet}, a subclass of the Daggerheart system's own `feature`
 * item sheet that adds one more tab ("Forms") for configuring up to 5 Hybrid Form token
 * appearances. Registered with `makeDefault: false`: it never becomes the sheet for
 * ordinary feature items — only a document that explicitly opts in via Foundry's own
 * per-document `flags.core.sheetClass` override picks it up. That flag is set by hand on
 * the Hybrid Form tier items (base/Feral/Apex Hunter); every other feature item in the
 * game keeps using the system's stock sheet.
 *
 * Must run from this module's `init` hook, after the system's own `init` hook has already
 * populated `game.system.api` (systems load before modules, so ordering is guaranteed).
 * @returns {void}
 */
export function registerVoidFeatureSheet() {
    const FeatureSheet = game.system?.api?.applications?.sheets?.items?.Feature;
    if (!FeatureSheet) {
        console.warn(`${MODULE_ID} | Daggerheart's Feature sheet was not found on game.system.api; the Hybrid Form "Forms" tab will not be available.`);
        return;
    }

    class VoidFeatureSheet extends FeatureSheet {
        /** @inheritdoc */
        static DEFAULT_OPTIONS = {
            // Scopes this module's stylesheet to the sheet's root element — see the
            // `foundry-appv2` skill's CSS-scoping convention. `classes` arrays concatenate
            // across the inheritance chain, so this adds to (not replaces) the system's own.
            classes: [MODULE_ID],
            actions: {
                voidPickHybridFormImage: VoidFeatureSheet.#onPickImage,
                voidClearHybridFormImage: VoidFeatureSheet.#onClearImage
            }
        };

        /** @inheritdoc */
        static PARTS = {
            ...super.PARTS,
            forms: { template: FORMS_TAB_TEMPLATE, scrollable: [''] }
        };

        /** @inheritdoc */
        static TABS = {
            primary: {
                ...super.TABS.primary,
                // A literal `label` (rather than relying on `labelPrefix` + the tab id) since
                // this module doesn't own the system's localization file to add a matching key.
                tabs: [...super.TABS.primary.tabs, { id: 'forms', label: 'Forms' }]
            }
        };

        /** @inheritdoc */
        async _preparePartContext(partId, context, options) {
            context = await super._preparePartContext(partId, context, options);

            if (partId === 'forms') {
                context.hybridFormForms = getForms(this.item).map((form, index) => ({
                    index,
                    empty: !form,
                    img: form?.img ?? '',
                    size: form?.size ?? HYBRID_FORM_DEFAULT_SIZE,
                    scale: form?.scale ?? HYBRID_FORM_DEFAULT_SCALE
                }));
            }

            return context;
        }

        /**
         * `_onFirstRender` is the only point where core applies the active-tab CSS class; any
         * *other* render regenerates every part's HTML from scratch with no `.active` class
         * baked in (confirmed live: nothing in `_syncPartState` restores it), which blanks the
         * *entire* tab content area — not just this tab — until the player clicks a tab
         * themselves and `changeTab`'s own DOM-class toggle fixes it back up.
         *
         * This isn't only a risk from this module's own `render()` calls (image pick/clear):
         * Foundry re-renders every open sheet on the underlying document automatically on
         * *any* update to it — including a plain `item.setFlag()` from the Size/Scale inputs'
         * `change` handler below — so the fix belongs here, in `_onRender`, which fires
         * regardless of what triggered the render, rather than patched onto individual action
         * handlers.
         * @inheritdoc
         */
        async _onRender(context, options) {
            await super._onRender(context, options);
            this.element
                .querySelectorAll('.void-hybrid-form-slot [data-void-field]')
                .forEach(input => input.addEventListener('change', event => this.#onFieldChange(event)));

            if (this.tabGroups.primary) {
                this.changeTab(this.tabGroups.primary, 'primary', { force: true, updatePosition: false });
            }
        }

        /**
         * Handles a Size or Scale input change: clamps the value and writes it back to the
         * slot's flag entry, preserving that slot's image and its other numeric field.
         * @param {Event} event
         * @returns {Promise<void>}
         */
        async #onFieldChange(event) {
            const input = event.currentTarget;
            const index = Number(input.dataset.index);
            const field = input.dataset.voidField;
            const slot = getForms(this.item)[index];
            if (!slot) return;

            const min = field === 'size' ? 1 : 0.1;
            const parsed = Number(input.value);
            const value = Number.isFinite(parsed) ? Math.max(min, parsed) : (field === 'size' ? HYBRID_FORM_DEFAULT_SIZE : HYBRID_FORM_DEFAULT_SCALE);

            await setForm(this.item, index, { ...slot, [field]: value });
        }

        /**
         * Opens the image FilePicker for a slot; on pick, stores it (creating the slot with
         * default Size/Scale if it was empty) and re-renders the tab.
         * @type {foundry.applications.types.ApplicationClickAction}
         */
        static async #onPickImage(_event, target) {
            const index = Number(target.dataset.index);
            const slot = getForms(this.item)[index];

            const FilePickerClass = foundry.applications.apps.FilePicker.implementation ?? foundry.applications.apps.FilePicker;
            const fp = new FilePickerClass({
                type: 'image',
                current: slot?.img,
                callback: async path => {
                    await setForm(this.item, index, { ...slot, img: path });
                    this.render();
                }
            });
            fp.browse();
        }

        /**
         * Empties a slot.
         * @type {foundry.applications.types.ApplicationClickAction}
         */
        static async #onClearImage(_event, target) {
            const index = Number(target.dataset.index);
            await clearForm(this.item, index);
            this.render();
        }
    }

    const { Items } = foundry.documents.collections;
    Items.registerSheet(MODULE_ID, VoidFeatureSheet, {
        types: ['feature'],
        makeDefault: false,
        label: 'Feature (Void — Hybrid Form)'
    });
}
