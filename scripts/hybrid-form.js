/*!
 * Daggerheart: Void
 * Copyright (c) 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import {
    MODULE_ID,
    ORDER_OF_THE_LYCAN_FLAG,
    HYBRID_FORM_APPEARANCE_FLAG,
    HYBRID_FORM_TOKEN_SNAPSHOT_FLAG,
    NICE_SHEETS_ID
} from './constants.js';
import { escapeHtml, isHybridFormEffect, sendStyledChatMessage, resolveCharacterActor } from './helpers.js';
import { getForms } from './hybrid-form-forms.js';
import { promptFormChoice } from './hybrid-form-dialog.js';

/** @type {string} Icon shown on the transform button. Font Awesome has no `fa-wolf`; this brand glyph is a wolf head. */
const WOLF_ICON_CLASS = 'fa-brands fa-wolf-pack-battalion';

/**
 * Marker authors write into a Hybrid Form item's description to declare the token
 * image, e.g. `Set Token Image with {{{modules/the-void-unofficial/tokens/wolf.webp}}}`.
 * Keeping the image out of code lets it change just by editing the item's description.
 * @type {RegExp}
 */
const TOKEN_IMAGE_MARKER = /Set Token Image with\s*\{\{\{(.+?)\}\}\}/i;

/**
 * Priority given to every `token.*` Active Effect change this module writes.
 * Matches the core default priority of the `override` change type; kept explicit
 * so the change sort in `TokenDocument#applyActiveEffects` is always well-defined.
 * @type {number}
 */
const APPEARANCE_CHANGE_PRIORITY = 50;

/** @type {string} Fixed art scale applied to the token while in Hybrid Form; the grid footprint itself never changes. */
export const APPEARANCE_IMAGE_SCALE = 1.5;

/**
 * Icon shown on the Hybrid Form appearance effect itself (Effects tab / status icon) —
 * always this, regardless of the form's token image. Doubles as the fallback token
 * texture (see {@link _applyHybridFormAppearance}) when the item has no
 * `Set Token Image with {{{path}}}` marker, or the marker's path is invalid: it's a
 * core Foundry icon, so it's guaranteed to exist without the module shipping its own art.
 * @type {string}
 */
const APPEARANCE_EFFECT_ICON = 'icons/creatures/mammals/wolf-shadow-black.webp';

/**
 * Light emitted by the token while in Hybrid Form (a faint bloodred glow).
 * @type {{dim: number, bright: number, color: string, alpha: number, animationType: string, animationSpeed: number, animationIntensity: number}}
 */
const APPEARANCE_LIGHT = {
    dim: 5,
    bright: 0,
    color: '#7a0000',
    alpha: 0.5,
    animationType: 'pulse',
    animationSpeed: 5,
    animationIntensity: 5
};

/**
 * Whether the actor has the Order of the Lycan subclass. Detection is driven by the module
 * flag rather than the item name, so a renamed or translated subclass still resolves.
 * @param {foundry.documents.Actor} actor
 * @returns {boolean}
 */
export function isOrderOfTheLycan(actor) {
    return actor.items.some(
        item => item.type === 'subclass' && item.getFlag(MODULE_ID, ORDER_OF_THE_LYCAN_FLAG) === true
    );
}

/**
 * Finds the Hybrid Form Active Effect, which the subclass ships on its feature Item. V14 no
 * longer copies transferred effects into `actor.effects` (they stay on their parent Item and are
 * applied from there), so both the actor's own effects and each item's effects are searched.
 *
 * There is a single effect for every level: Feral Empowerment and Apex Hunter carry an
 * always-on effect that raises its die, and the system drops theirs until they are unlocked.
 *
 * @param {foundry.documents.Actor} actor
 * @returns {foundry.documents.ActiveEffect|null}
 */
function _getHybridFormEffect(actor) {
    const effects = [...actor.effects, ...actor.items.contents.flatMap(item => [...item.effects])];
    return effects.find(isHybridFormEffect) ?? null;
}

/**
 * Whether the actor is currently transformed into their Hybrid Form.
 *
 * Derived from the Active Effect itself rather than tracked in a separate flag:
 * the effect is the state, so there is nothing to fall out of sync with. It also means
 * toggling the effect by hand on the Effects tab drives the button and the Hope/Stress
 * link exactly like the button does.
 *
 * @param {foundry.documents.Actor} actor
 * @returns {boolean}
 */
export function isInHybridForm(actor) {
    return _getHybridFormEffect(actor)?.disabled === false;
}

// ── Token appearance (image, scale, light) ───────────────────────

/**
 * Finds this module's own Hybrid Form appearance effect on the actor, if any.
 * Kept separate from the subclass's own gameplay effect (see
 * {@link _getHybridFormEffect}) so replacing or removing it never touches that one.
 * @param {foundry.documents.Actor} actor
 * @returns {foundry.documents.ActiveEffect|null}
 */
function _getAppearanceEffect(actor) {
    return actor.effects.find(effect => effect.getFlag(MODULE_ID, HYBRID_FORM_APPEARANCE_FLAG) === true) ?? null;
}

/**
 * Reads the token image path out of a Hybrid Form item's description, looking
 * for the `Set Token Image with {{{path}}}` marker (see {@link TOKEN_IMAGE_MARKER}).
 * @param {string|null|undefined} description - The item's `system.description` HTML.
 * @returns {string|null} The declared path, or null if the marker is missing.
 */
export function extractTokenImagePath(description) {
    return TOKEN_IMAGE_MARKER.exec(description ?? '')?.[1]?.trim() || null;
}

/**
 * Whether `path` would pass the `TokenDocument` schema's own `texture.src` validation
 * (file extension, wildcard support, etc.) — reusing the live field's `validate()`
 * rather than reimplementing Foundry's extension rules.
 *
 * Checked proactively, before ever handing the path to `updateDocuments`: confirmed
 * live (v14.367) that a per-document schema validation failure does not reject the
 * `updateDocuments` promise — Foundry logs the error and notifies the user
 * internally, then silently drops that document from the batch and resolves
 * normally. A try/catch around the update would therefore never run; the only way
 * to catch a bad path (e.g. the shipped item's `{{{path}}}` marker left unedited)
 * is to check it before the call.
 * @param {string} path
 * @returns {boolean}
 */
export function isValidTokenTexturePath(path) {
    // DataField#validate resolves to `undefined` on success and a DataModelValidationFailure
    // instance on failure — never `null` — so the comparison must be against `undefined`.
    return foundry.documents.TokenDocument.schema.getField('texture.src').validate(path) === undefined;
}

/**
 * Builds the Active Effect `changes` that override the token's light.
 *
 * Every key is prefixed `token.` — a native v14 Active Effect feature, independent
 * of the Daggerheart system, where core strips the `token.` prefix and applies the
 * change straight to the placed `TokenDocument` (every scene, for every token of
 * this actor) instead of to the Actor itself. Confirmed against this module's
 * companion `light-sources` module, which drives a token's light the same way.
 * @returns {object[]} The change entries for `ActiveEffect#system#changes`.
 */
function _buildLightChanges() {
    const entry = (key, value) => ({
        key,
        value,
        type: 'override',
        phase: 'initial',
        priority: APPEARANCE_CHANGE_PRIORITY
    });

    return [
        entry('token.light.dim', APPEARANCE_LIGHT.dim),
        entry('token.light.bright', APPEARANCE_LIGHT.bright),
        entry('token.light.color', APPEARANCE_LIGHT.color),
        entry('token.light.alpha', APPEARANCE_LIGHT.alpha),
        entry('token.light.animation.type', APPEARANCE_LIGHT.animationType),
        entry('token.light.animation.speed', APPEARANCE_LIGHT.animationSpeed),
        entry('token.light.animation.intensity', APPEARANCE_LIGHT.animationIntensity)
    ];
}

/**
 * Actor#getDependentTokens can hand back tokens that have already been removed
 * (`_id: null`, `_destroyed: true`) instead of omitting them — a known Foundry
 * quirk the Daggerheart system itself works around the same way (see its
 * `toggleClowncar`). Updating one of those stale entries throws "id does not
 * exist in the EmbeddedCollection collection", so they're filtered out here
 * before any Token update is attempted.
 * @param {foundry.documents.Actor} actor
 * @returns {foundry.documents.TokenDocument[]}
 */
function _getLiveDependentTokens(actor) {
    return actor.getDependentTokens().filter(token => token._id && !token._destroyed);
}

/**
 * Overrides every dependent token's texture (image + 1.5x scale, mirror preserved)
 * with a direct, persisted update, snapshotting each token's own current texture
 * first (once — a snapshot already present is left untouched, so re-entering
 * Hybrid Form with another image can't clobber it with an already-transformed
 * texture).
 *
 * Unlike the light, this cannot be done through an Active Effect `token.texture.*`
 * override: the change lands in the token's *derived* data, which the canvas has
 * no reason to redraw from (nothing about a redraw is normally triggered by an
 * Active Effect being created/updated) — the new art was only ever visible
 * transiently, while dragging the token forced a fresh read. A genuine document
 * update fires the normal `_onUpdate` → render-flags → redraw pipeline instead.
 *
 * `rotation` is a separate TokenDocument field this function never touches, so it
 * always survives the transform untouched. Mirroring is different: it's encoded as
 * the *sign* of `texture.scaleX`/`scaleY` rather than a dedicated field, so it has
 * to be read off the token's current texture and carried over explicitly — applying
 * a bare positive {@link APPEARANCE_IMAGE_SCALE} would silently un-mirror every
 * flipped token on every transform.
 *
 * @param {foundry.documents.Actor} actor
 * @param {string} imagePath - Token image path, already validated by the caller
 *   (see {@link isValidTokenTexturePath} and {@link _applyHybridFormAppearance}).
 * @param {{size?: number, scale?: number}} [options]
 * @param {number} [options.size=1] - Grid footprint (both width and height) while transformed.
 * @param {number} [options.scale=APPEARANCE_IMAGE_SCALE] - Art scale while transformed.
 * @returns {Promise<void>}
 */
async function _applyTokenTexture(actor, imagePath, { size = 1, scale = APPEARANCE_IMAGE_SCALE } = {}) {
    const byScene = new Map();

    for (const token of _getLiveDependentTokens(actor)) {
        const updates = byScene.get(token.parent) ?? [];
        updates.push({
            _id: token.id,
            width: size,
            height: size,
            texture: {
                src: imagePath,
                scaleX: Math.sign(token.texture.scaleX || 1) * scale,
                scaleY: Math.sign(token.texture.scaleY || 1) * scale
            },
            ...(token.getFlag(MODULE_ID, HYBRID_FORM_TOKEN_SNAPSHOT_FLAG)
                ? {}
                : {
                      [`flags.${MODULE_ID}.${HYBRID_FORM_TOKEN_SNAPSHOT_FLAG}`]: {
                          src: token.texture.src,
                          scaleX: token.texture.scaleX,
                          scaleY: token.texture.scaleY,
                          width: token.width,
                          height: token.height
                      }
                  })
        });
        byScene.set(token.parent, updates);
    }

    await Promise.all(
        [...byScene].map(([scene, updates]) =>
            foundry.documents.TokenDocument.implementation.updateDocuments(updates, { parent: scene })
        )
    );
}

/**
 * Restores every dependent token's texture from its Hybrid Form snapshot (see
 * {@link _applyTokenTexture}) and clears the snapshot flag. Tokens without a
 * snapshot are left alone — they were never transformed to begin with.
 * @param {foundry.documents.Actor} actor
 * @returns {Promise<void>}
 */
async function _revertTokenTexture(actor) {
    const byScene = new Map();

    for (const token of _getLiveDependentTokens(actor)) {
        const snapshot = token.getFlag(MODULE_ID, HYBRID_FORM_TOKEN_SNAPSHOT_FLAG);
        if (!snapshot) continue;

        const updates = byScene.get(token.parent) ?? [];
        updates.push({
            _id: token.id,
            texture: { src: snapshot.src, scaleX: snapshot.scaleX, scaleY: snapshot.scaleY },
            // `?? 1` covers a snapshot written before this module tracked width/height —
            // without it, an in-progress transformation would revert stuck at the Hybrid
            // Form size instead of falling back to the token's normal 1x1 footprint.
            width: snapshot.width ?? 1,
            height: snapshot.height ?? 1,
            // The dotted `-=key` deletion syntax is deprecated in v14; a nested
            // ForcedDeletion sentinel is the replacement it now asks for.
            flags: { [MODULE_ID]: { [HYBRID_FORM_TOKEN_SNAPSHOT_FLAG]: new foundry.data.operators.ForcedDeletion() } }
        });
        byScene.set(token.parent, updates);
    }

    await Promise.all(
        [...byScene].map(([scene, updates]) =>
            foundry.documents.TokenDocument.implementation.updateDocuments(updates, { parent: scene })
        )
    );
}

/**
 * Creates, refreshes or removes the actor's Hybrid Form appearance: the token's
 * image/scale (direct token update, see {@link _applyTokenTexture}) and its light
 * (a dedicated Active Effect, see {@link _buildLightChanges}).
 *
 * The light effect uses `type: 'base'`, pinning it to core's own Active Effect
 * data model rather than whatever subtype the system registers, so
 * `system.changes` keeps the shape this code writes regardless of how
 * Daggerheart reshapes its own effects. Deleting it (rather than merely
 * disabling it) is what reverts the light: core restores the token's own stored
 * light once the override is gone, so — unlike the texture — no snapshot is
 * needed for it.
 *
 * When the item has no Forms-tab entries configured, `chosenForm` is `null` and this
 * falls back to the legacy description-marker behaviour: the token image always falls back
 * to {@link APPEARANCE_EFFECT_ICON} — both when the item has no `Set Token Image with
 * {{{path}}}` marker at all, and when the marker's path is set but rejected by the
 * TokenDocument schema (e.g. the shipped compendium item still has the literal `{{{path}}}`
 * placeholder, never replaced with real art). Either way Hybrid Form still visibly does
 * something instead of throwing or silently no-opping.
 *
 * @param {foundry.documents.Actor} actor
 * @param {foundry.documents.ActiveEffect|null} enabledEffect - The
 *   Hybrid Form effect just enabled, or null when reverting to human form.
 * @param {{img: string, size: number, scale: number}|null} chosenForm - The Forms-tab entry
 *   the player picked (see {@link _resolveFormChoice}), or `null` to fall back to the legacy
 *   description-marker appearance. Ignored when `enabledEffect` is `null`.
 * @returns {Promise<void>}
 */
async function _applyHybridFormAppearance(actor, enabledEffect, chosenForm) {
    const existingLightEffect = _getAppearanceEffect(actor);

    if (!enabledEffect) {
        if (existingLightEffect) await actor.deleteEmbeddedDocuments('ActiveEffect', [existingLightEffect.id]);
        await _revertTokenTexture(actor);
        return;
    }

    let imagePath;
    let size;
    let scale;

    if (chosenForm) {
        imagePath = chosenForm.img;
        size = chosenForm.size;
        scale = chosenForm.scale;
    } else {
        // No Forms-tab entries configured for this item: fall back to the legacy
        // description-marker appearance, unchanged from before the Forms tab existed.
        const itemName = enabledEffect.parent?.name ?? enabledEffect.name;
        const requestedImagePath = extractTokenImagePath(enabledEffect.parent?.system?.description);

        imagePath = APPEARANCE_EFFECT_ICON;
        size = 1;
        scale = APPEARANCE_IMAGE_SCALE;

        if (!requestedImagePath) {
            ui.notifications.info(
                `"${itemName}" has no "Set Token Image with {{{path}}}" marker in its description; using the default wolf art instead.`
            );
        } else if (!isValidTokenTexturePath(requestedImagePath)) {
            ui.notifications.info(
                `"${itemName}" has an invalid Set Token Image path ("${requestedImagePath}"); using the default wolf art instead.`
            );
        } else {
            imagePath = requestedImagePath;
        }
    }

    await _applyTokenTexture(actor, imagePath, { size, scale });

    const data = {
        name: 'Hybrid Form — Appearance',
        img: APPEARANCE_EFFECT_ICON,
        type: 'base',
        transfer: false,
        system: { changes: _buildLightChanges() },
        flags: { [MODULE_ID]: { [HYBRID_FORM_APPEARANCE_FLAG]: true } }
    };

    if (existingLightEffect) {
        await actor.updateEmbeddedDocuments('ActiveEffect', [{ _id: existingLightEffect.id, ...data }]);
    } else {
        await actor.createEmbeddedDocuments('ActiveEffect', [data]);
    }
}

/**
 * Resolves which Forms-tab entry (if any) to use when entering Hybrid Form.
 *
 * Resolved *before* any Active Effect is touched, so a cancelled dialog is a clean no-op:
 * nothing has been written yet, so there's nothing to roll back.
 *
 * @param {foundry.documents.Item} item - The item granting the effect being enabled.
 * @returns {Promise<{img: string, size: number, scale: number}|null|undefined>}
 *   `null` when the item has no configured forms (caller should fall back to the legacy
 *   description-marker appearance); the chosen form object; or `undefined` if the player
 *   cancelled the picker dialog (caller should abort the whole toggle).
 */
async function _resolveFormChoice(item) {
    const forms = getForms(item)
        .map((form, index) => (form ? { ...form, index } : null))
        .filter(form => form !== null);

    if (forms.length === 0) return null;
    if (forms.length === 1) return forms[0];

    return promptFormChoice(item, forms);
}

/**
 * Toggles the actor in or out of Hybrid Form by flipping its Active Effect.
 * The effect is the single source of truth for the form, so nothing else needs writing:
 * the button and the Hope/Stress link both read back from it.
 *
 * When entering Hybrid Form, the item's Forms-tab entries (if any) are resolved first —
 * see {@link _resolveFormChoice} — which may prompt the player with a picker dialog.
 *
 * @param {foundry.documents.Actor} actor
 * @returns {Promise<void>}
 */
export async function toggleHybridForm(actor) {
    const effect = _getHybridFormEffect(actor);
    if (!effect) {
        ui.notifications.warn(
            `${actor.name} has no current Hybrid Form effect. Open the Hybrid Form item and use "Refresh from Compendium".`
        );
        return;
    }

    if (!effect.disabled) {
        await effect.update({ disabled: true });
        await _applyHybridFormAppearance(actor, null, null);
        return;
    }

    const chosenForm = await _resolveFormChoice(effect.parent);
    if (chosenForm === undefined) return; // Picker dialog cancelled — nothing has changed yet.

    await effect.update({ disabled: false });
    await _applyHybridFormAppearance(actor, effect, chosenForm);
    await _sendEnterCostMessage(actor);
}

/**
 * Reminds the table that entering Hybrid Form costs a Stress. Only a reminder: the
 * Stress itself is left for the player to mark, as the feature's text asks.
 * @param {foundry.documents.Actor} actor
 * @returns {Promise<void>}
 */
async function _sendEnterCostMessage(actor) {
    await sendStyledChatMessage(actor, {
        title: 'Hybrid Form',
        body: `
            <p><strong>${escapeHtml(actor.name)}</strong> enters Hybrid Form.</p>
            <p><em>Mark a Stress to enter this form.</em></p>
        `
    });
}

// ── Macro entry point ──────────────────────────────────────────

/**
 * Main entry point for the Hybrid Form macro. Can be called via Void.HybridForm()
 * Does exactly what the actor sheet's wolf button does: toggles the acting
 * character in or out of Hybrid Form.
 * @returns {Promise<void>}
 */
export async function HybridForm() {
    const actor = resolveCharacterActor();
    if (!actor) {
        ui.notifications.warn('Select a token or assign a character to use Hybrid Form.');
        return;
    }

    if (!isOrderOfTheLycan(actor)) {
        ui.notifications.warn(`${actor.name} is not an Order of the Lycan.`);
        return;
    }

    await toggleHybridForm(actor);
}

// ── The Beast Within: Hope gains cost Stress ─────────────────────

/**
 * Called from the `preUpdateActor` hook. While the character is in Hybrid Form, any
 * update that raises Hope also marks the same amount of Stress ("The Beast Within").
 *
 * The Stress mark is folded into the incoming `changed` object rather than issued as a
 * follow-up update: that keeps Hope and Stress in a single atomic write and avoids
 * re-entering this hook. `preUpdate*` hooks run only on the client that initiated the
 * update, so the chat messages are posted exactly once. The same hook also warns when
 * the update fills the last Stress slot, which ends the form.
 *
 * @param {foundry.documents.Actor} actor - The actor, still holding its pre-update values.
 * @param {object} changed - The differential update data, mutated in place.
 * @returns {void}
 */
export function onPreUpdateActor(actor, changed) {
    if (actor.type !== 'character' || !isInHybridForm(actor)) return;

    _markBeastWithinStress(actor, changed);
    _checkStressFull(actor, changed);
}

/**
 * "The Beast Within": when the update raises Hope, folds the matching Stress mark into
 * `changed` and posts the explanation.
 * @param {foundry.documents.Actor} actor - The actor, still holding its pre-update values.
 * @param {object} changed - The differential update data, mutated in place.
 * @returns {void}
 */
function _markBeastWithinStress(actor, changed) {
    const newHope = foundry.utils.getProperty(changed, 'system.resources.hope.value');
    if (typeof newHope !== 'number') return;

    const gained = newHope - (actor.system.resources.hope.value ?? 0);
    if (gained <= 0) return;

    // Honour a Stress change already present in the same update (an action spending
    // Stress to gain Hope, for instance) instead of overwriting it.
    const currentStress =
        foundry.utils.getProperty(changed, 'system.resources.stress.value') ??
        actor.system.resources.stress.value ??
        0;

    const maxStress = actor.system.resources.stress.max;
    const room = Number.isFinite(maxStress) ? Math.max(0, maxStress - currentStress) : gained;
    const marked = Math.min(gained, room);
    if (marked <= 0) return;

    foundry.utils.setProperty(changed, 'system.resources.stress.value', currentStress + marked);
    _sendBeastWithinMessage(actor, gained, marked);
}

/**
 * The form lasts "until all your Stress is marked": when this update fills the last
 * Stress slot, reminds the table that the character must leave Hybrid Form. Runs after
 * {@link _markBeastWithinStress} so a Hope gain that fills Stress is caught too.
 * @param {foundry.documents.Actor} actor - The actor, still holding its pre-update values.
 * @param {object} changed - The differential update data.
 * @returns {void}
 */
function _checkStressFull(actor, changed) {
    const newStress = foundry.utils.getProperty(changed, 'system.resources.stress.value');
    if (typeof newStress !== 'number') return;

    const maxStress = foundry.utils.getProperty(changed, 'system.resources.stress.max') ?? actor.system.resources.stress.max;
    if (!Number.isFinite(maxStress) || maxStress <= 0) return;

    const wasFull = (actor.system.resources.stress.value ?? 0) >= maxStress;
    if (wasFull || newStress < maxStress) return;

    sendStyledChatMessage(actor, {
        title: 'Hybrid Form',
        body: `
            <p><strong>${escapeHtml(actor.name)}</strong> has marked all their Stress.</p>
            <p><em>They must leave Hybrid Form.</em></p>
        `
    });
}

/**
 * Posts the chat card explaining why Stress was marked alongside the Hope gain.
 * @param {foundry.documents.Actor} actor
 * @param {number} gained - Hope gained by the triggering update.
 * @param {number} marked - Stress marked as a result.
 * @returns {Promise<void>}
 */
async function _sendBeastWithinMessage(actor, gained, marked) {
    await sendStyledChatMessage(actor, {
        title: 'The Beast Within',
        body: `
            <p><em>When you gain a Hope while in Hybrid Form, you also mark a Stress.</em></p>
            <p><strong>${escapeHtml(actor.name)}</strong> gains <strong>${gained}</strong> Hope and marks <strong>${marked}</strong> Stress.</p>
        `
    });
}

// ── Actor sheet display layer ────────────────────────────────────

/**
 * Called from the `renderHandlebarsApplication` hook for every ApplicationV2 render.
 * On an Order of the Lycan character sheet, inserts the wolf transform button into the
 * header row, in the gap between the Hope track and the domain icons.
 * @param {foundry.applications.api.ApplicationV2} app
 * @param {HTMLElement} element
 * @returns {void}
 */
export function onRenderActorSheet(app, element) {
    const actor = app.document ?? app.actor ?? app.object;
    if (!(actor instanceof foundry.documents.Actor) || actor.type !== 'character') return;

    // Remove anything injected on a previous render before deciding whether to rebuild it.
    element.querySelector('.void-hybrid-form-toggle')?.remove();
    element.querySelector('.void-hybrid-form-aura')?.remove();

    if (element.classList.contains(NICE_SHEETS_ID)) {
        _decorateNiceSheet(app, actor, element);
        return;
    }

    const resourceSection = element.querySelector('.character-row .resource-section');
    if (!resourceSection || !isOrderOfTheLycan(actor)) return;

    // Sits as a sibling of the resource and domain sections rather than inside the Hope
    // track, so it reads as its own control instead of a seventh Hope pip.
    resourceSection.insertAdjacentElement('afterend', _buildTransformButton(actor, app.isEditable ?? actor.isOwner));
}

/**
 * The Nice Sheets character sheet has no `.character-row .resource-section`; its Hope track is the
 * `.nice-hope` pill in `.nice-status-row`. The button goes right after that pill, before the rest
 * buttons (which push themselves right with `margin-left: auto`). While transformed, an aura layer
 * is added to `.window-content` — the element Nice Sheets positions its own backdrop and Hope glow
 * against — so the whole sheet reads as transformed, even collapsed, where the header is hidden.
 * @param {foundry.applications.api.ApplicationV2} app
 * @param {foundry.documents.Actor} actor
 * @param {HTMLElement} element
 * @returns {void}
 */
function _decorateNiceSheet(app, actor, element) {
    if (!isOrderOfTheLycan(actor)) return;

    element.querySelector('.nice-status-row .nice-hope')
        ?.insertAdjacentElement('afterend', _buildTransformButton(actor, app.isEditable ?? actor.isOwner));

    if (isInHybridForm(actor)) {
        element.querySelector('.window-content')
            ?.insertAdjacentHTML('beforeend', '<div class="void-hybrid-form-aura" inert></div>');
    }
}

/**
 * Builds the wolf transform button reflecting the actor's current form.
 * Called from `_onRender` via {@link onRenderActorSheet}.
 * @param {foundry.documents.Actor} actor
 * @param {boolean} editable - Whether the sheet is editable by the current user.
 * @returns {HTMLButtonElement}
 */
function _buildTransformButton(actor, editable) {
    const active = isInHybridForm(actor);

    const button = document.createElement('button');
    // No `data-action`: the sheet's ApplicationV2 dispatcher would look for a handler it
    // does not own. The listener below is bound directly instead.
    button.type = 'button';
    button.className = `${MODULE_ID} void-hybrid-form-toggle${active ? ' active' : ''}`;
    button.ariaPressed = String(active);
    button.dataset.tooltip = active ? 'Hybrid Form — revert to human form' : 'Hybrid Form — transform';
    button.innerHTML = `<i class="${WOLF_ICON_CLASS}" inert></i>`;

    if (editable) {
        button.addEventListener('click', () =>
            toggleHybridForm(actor).catch(err => {
                ui.notifications.error(`${MODULE_ID} | Failed to toggle Hybrid Form. See the console.`);
                console.error(`${MODULE_ID} | Failed to toggle Hybrid Form for ${actor.name}:`, err);
            })
        );
    } else {
        button.disabled = true;
    }

    return button;
}
