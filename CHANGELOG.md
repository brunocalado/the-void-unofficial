# Unreleased

- [Breaking][Changed] Requires Daggerheart 2.15.0.
- [Breaking][Changed] The first time a GM opens the world, Regeneration, Shadowed Grit and Power Through Pain are replaced with the new versions on every character. Edits made to those features are lost; edits to other items are not.
- [Changed] Power Through Pain is an option in the attack's damage dialog, where the player picks how many tokens to spend, instead of a separate damage button.
- [Fixed] Regeneration and Shadowed Grit work again when a target is selected.
- [Fixed] Power Through Pain rolls 1d6 for each token spent instead of a single 1d6.

# 1.6.0

- [Breaking][Changed] Requires Daggerheart 2.14.1.
- [Breaking][Changed] The first time a GM opens the world, the 16 changed features (Blood Hunter, Summoner and Power Through Pain) on every character are replaced with the new versions. Edits made to those features are lost; edits to other items are not.
- [Breaking][Removed] The `Set Token Image with {{{path}}}` text in the Hybrid Form description. Images already set that way, or on the Forms tab of Feral Empowerment and Apex Hunter, are moved to the Forms tab of Hybrid Form.
- [Changed] Hybrid Form is a single effect. Feral Empowerment and Apex Hunter raise its die by themselves.
- [Changed] Hopeful Strike and Deathly Warrior are options in the attack's damage dialog instead of separate damage buttons.
- [Added] The summoning circles of Theurgy and Necromancy count their Entities on the sheet.
- [Changed] Ghostly Protectors, Divine Commander and Hunger of the Grave follow those counts by themselves.
- [Fixed] Hybrid Form uses the 1d6 of Feral Empowerment and the 1d8 of Apex Hunter once they are unlocked.
- [Fixed] Regeneration and Shadowed Grit work on attacks with a target, and Regeneration on critical successes.
- [Fixed] Shadowed Grit no longer triggers on reaction rolls.
- [Fixed] Power Through Pain can spend its tokens.
- [Fixed] Divine Commander deals magic damage.
- [Fixed] Crimson Rite's extra dice are magic damage.
- [Fixed] Theurgy uses Knowledge as its Spellcast trait.
- [Fixed] With two GMs connected, only one of them registers the Blood domain and sets up the Hybrid Form items.

# 1.5.0

- works with the [Nice Sheets](https://github.com/brunocalado/dh-nice-sheets) character sheet: the Hybrid Form button now shows there, next to Hope, in the sheet's own style; while transformed, the Hope track turns red and a red aura fills the sheet
- the Blood domain now has a red color instead of black

# 1.4.0

- requires Daggerheart 2.10.11
- compendium items updated to the Daggerheart 2.10.11 actions and effects
- removed content that is no longer part of The Void
- Hybrid Form items have a new Forms tab: set up to 5 token appearances (image, size and scale); with more than one, the player picks which form to take when transforming

# 1.3.3

https://github.com/brunocalado/the-void-unofficial/issues/10

# 1.3.2

- fixed a validation error when transforming into Hybrid Form if the tier's item has no (or an invalid) `Set Token Image with {{{path}}}` marker, e.g. the placeholder was never replaced with real art; the token now falls back to a default wolf image instead of erroring
- Hybrid Form no longer resets the token's mirror (flip) when transforming, only the image and scale change - https://github.com/brunocalado/the-void-unofficial/issues/9

# 1.3.0

https://github.com/brunocalado/the-void-unofficial/issues/8

# 1.2.9

Fixed blood hunter
improved automation for lycan blood hunter
- new `Void.HybridForm()` command, toggles the Order of the Lycan's Hybrid Form (same as the wolf button on the character sheet)
- Hybrid Form now changes the token's image, art scale (1.5x, same grid footprint) and light while transformed, reverting automatically when toggled off; the image is read from a `Set Token Image with {{{path}}}` marker in the Hybrid Form item's description
- the Hybrid Form button now pulses red while active

# 1.2.8

- new `Void.DomainCards()` command, which runs the effect registered for a domain card
- `Void.DomainCards("Lifeblood Talisman")` posts a chat card with the talisman, so players can drag it onto their sheets

# 1.2.7

- summoner-2026_07_09 fix

# 1.2.6

- blood_hunter-2026_07_09 lycan automation
- blood_hunter-2026_07_09 fix

# 1.2.5

- blood_hunter-2026_07_09 fix

# 1.2.3

- blood_hunter-2026_07_09
- summoner-2026_07_09

# 1.2.2

https://github.com/brunocalado/the-void-unofficial/issues/6

# 1.2.1

- https://github.com/brunocalado/the-void-unofficial/issues/3
- removed AI images
- https://github.com/brunocalado/the-void-unofficial/issues/4

# 1.2.0

- v14 only

# 1.1.6
- dread icons fixed
- combo strikes macro improved
- domain icons fix (delete the custom domains, it will create again)
- Umbra Veil added resources

# 1.1.5
- Redcap updated difficult

# 1.1.4
- removed homebrew ancestry
- added adversary features compendium for Adversary Manager module.
- Added some icons to adversary features
- updated adversary features to use action reaction passive from system
- requires 1.4.4 system now

# 1.1.3
- @cptn_cosmo: auto load domains
https://github.com/brunocalado/the-void-unofficial/commit/ac0cd22e6eca3a2bd61cb524ad13a08ecc23fcfc

# 1.1.2
- brawler weapon improv

# 1.1.1
- fix for the system

# 1.1.0
- fix brawler attack

# 1.0.9
- blood hunter fix

# 1.0.8
- Blood hunter

# 1.0.7
- first release