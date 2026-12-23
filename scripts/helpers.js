/*!
 * Void for Daggerheart
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { HYBRID_FORM_BONUS_ID } from './constants.js';

/**
 * Shared helper functions used across the module's features.
 * Per project convention, all cross-cutting helpers live in this single file.
 */

/**
 * Resolves the character actor a macro call should act on: the controlled
 * token's actor, falling back to the user's assigned character.
 * @returns {foundry.documents.Actor|null} A "character" type actor, or null if none found.
 */
export function resolveCharacterActor() {
    const actor = canvas.tokens.controlled[0]?.actor ?? game.user.character;
    return actor?.type === 'character' ? actor : null;
}

/**
 * Whether an Active Effect is the Hybrid Form. It is recognised by its bonus rather than by its
 * name, so a renamed or translated effect still resolves. An effect whose subtype belongs to a
 * disabled module has no `changes`.
 * @param {foundry.documents.ActiveEffect} effect
 * @returns {boolean|undefined}
 */
export function isHybridFormEffect(effect) {
    return effect.system.changes?.some(change => change.type === 'bonus' && change.identifier === HYBRID_FORM_BONUS_ID);
}

/**
 * HTML-escapes a string for safe insertion into chat card markup.
 * @param {string|null|undefined} str
 * @returns {string}
 */
export function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

/**
 * Builds an HTML chat card matching this module's visual style
 * (dark background, gold-accented header).
 * @param {object} options
 * @param {string} options.title - Header text, shown uppercase.
 * @param {string} options.body - HTML body content (already trusted/escaped by the caller).
 * @param {string} [options.borderColor='#C9A060'] - Accent border color.
 * @returns {string} The chat card HTML.
 */
export function buildStyledChatCard({ title, body, borderColor = '#C9A060' }) {
    return `
        <div class="chat-card" style="border: 2px solid ${borderColor}; border-radius: 8px; overflow: hidden;">
            <header class="card-header flexrow" style="background: #191919 !important; padding: 8px; border-bottom: 2px solid ${borderColor};">
                <h3 class="noborder" style="margin: 0; font-weight: bold; color: ${borderColor} !important; font-family: 'Aleo', serif; text-align: center; text-transform: uppercase; letter-spacing: 1px; width: 100%;">
                    ${title}
                </h3>
            </header>
            <div class="card-content" style="background-color: #222; padding: 14px 18px; color: #e0e0e0; font-family: 'Lato', sans-serif; line-height: 1.5;">
                ${body}
            </div>
        </div>`;
}

/**
 * Sends a chat message using the module's styled card, speaking as the given actor.
 * @param {foundry.documents.Actor} actor - The actor to speak as.
 * @param {{title: string, body: string, borderColor?: string}} cardOptions
 * @returns {Promise<foundry.documents.ChatMessage>}
 */
export async function sendStyledChatMessage(actor, cardOptions) {
    const { ChatMessage } = foundry.documents;
    return ChatMessage.implementation.create({
        user: game.user.id,
        speaker: ChatMessage.implementation.getSpeaker({ actor }),
        content: buildStyledChatCard(cardOptions),
        style: CONST.CHAT_MESSAGE_STYLES.OTHER
    });
}
