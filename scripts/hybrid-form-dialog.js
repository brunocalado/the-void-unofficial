/*!
 * Void for Daggerheart
 * Copyright (c) 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from './constants.js';
import { escapeHtml } from './helpers.js';

/**
 * Prompts the player to pick which configured Hybrid Form to take, showing each
 * option's image as a clickable thumbnail.
 *
 * The thumbnails live in `content` rather than as `DialogV2` footer buttons: a footer
 * button's `label` is inserted via `innerText` (confirmed against `DialogV2.prototype._renderButtons`
 * live in a v14 client), so it cannot hold an `<img>`. Instead, listeners are attached to the
 * content buttons from the `render` callback, and picking one calls the dialog's own public
 * `close()` — the same path a footer button click takes internally — which resolves `wait()`
 * through its `close` callback rather than any private/internal API.
 *
 * @param {foundry.documents.Item} item - The tier item the forms are configured on, used only for the dialog title.
 * @param {Array<{index: number, img: string, size: number, scale: number}>} forms - Configured (non-empty) slots.
 * @returns {Promise<{index: number, img: string, size: number, scale: number}|undefined>} The chosen form, or `undefined` if the dialog was cancelled/closed.
 */
export async function promptFormChoice(item, forms) {
    let chosenIndex;

    const content = `
        <div class="void-hybrid-form-picker-grid">
            ${forms
                .map(
                    (form, i) => `
                        <button type="button" class="void-hybrid-form-picker-option" data-index="${form.index}">
                            <img src="${escapeHtml(form.img)}" alt="">
                            <span>Form ${i + 1}</span>
                        </button>
                    `
                )
                .join('')}
        </div>
    `;

    await foundry.applications.api.DialogV2.wait({
        window: { title: `${item.name} — Choose a Form` },
        classes: [MODULE_ID, 'void-hybrid-form-picker'],
        content,
        // DialogV2 requires at least one entry here (confirmed live: `new DialogV2({buttons: []})`
        // throws "You must define at least one entry in config.buttons") — but the window's own
        // close (X) already cancels, so a second, visible "Cancel" button just sits on top of the
        // thumbnail grid for no benefit. This one satisfies the requirement without being seen
        // (hidden in styles/hybrid-form.css).
        buttons: [{ action: 'cancel', label: 'Cancel', class: 'void-hybrid-form-picker-hidden-button' }],
        rejectClose: false,
        render: (_event, dialog) => {
            dialog.element.querySelectorAll('.void-hybrid-form-picker-option').forEach(button => {
                button.addEventListener('click', () => {
                    chosenIndex = Number(button.dataset.index);
                    dialog.close();
                });
            });
        },
        close: () => chosenIndex
    });

    if (chosenIndex === undefined) return undefined;
    return forms.find(form => form.index === chosenIndex);
}
