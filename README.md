# Mushoku Tensei Tracker (SillyTavern extension) v0.4.1

A character-sheet panel for the **Mushoku Tensei RPG: Six-Sided World** card (v2.5.x Panel HUD edition). It reads the story and shows your magic, mana, items, wounds and the people around you. It is read-only: nothing can be edited by hand, so nothing can be cheated. It makes no extra model calls.

## Install
1. Copy the `MushokuTensei-Tracker` folder into `SillyTavern/public/scripts/extensions/third-party/`, or put it in a GitHub repo and use **Extensions → Install extension** with the repo URL.
2. Reload SillyTavern and open a Mushoku chat. The panel opens at the top right. Drag it by its header. When hidden, the gold hexagon button brings it back.
3. Options are under the sliders icon in the panel. **Extensions → Mushoku Tensei Tracker** can turn it off or bring the panel back.

## Where the numbers come from
* **The card's gold WORLD STATE panel** (every reply): date and time, location, arc, race, mana capacity and reserve, magic schools and ranks, sword style, Touki, Dream Link, injuries, gold, property, named treasures, NPCs present, renown, party, bonds, goals.
* **A full save** (`Mushoku_Save`) is read too, including SAVE NOTES.
* **A hidden MT-SHEET note** (on by default). The card's panel leaves out everyday gear, supplies, coins other than gold, the spell list, languages and condition. The tracker adds a short instruction asking the bot to write those in an HTML comment after the panel. The comment is invisible in chat. Turn it off in settings if you only want what the card shows.

Everything is rebuilt from the chat each time, so swipes, edits and deleted messages are always reflected. Scene facts (people present, injuries) clear when a new panel leaves them out; lasting facts (spells, ranks, items) carry forward.

## Layout
One main sheet that scrolls, plus a Journal page behind the **Journal** button in the header.
* **Top:** name, race, arc, date and time, location, then Mana, Health, Touki and Dream Link as plain rows.
* **Magic:** every school the story names, each with its Elementary → God bar and the spells you know listed under it. It covers all the card's schools: Water, Fire, Wind, Earth, Melded, Healing, Detoxification, Divine Strike, Barrier, Summoning and Unique, plus any school invented in your campaign (for example "Ash Veil (Cinder Arts)"), which keeps its exact name and gets its own colour. The tracker carries the card's spell index (`spellbook.js`, 349 spells, built by `tools/build_spellbook.py`), so a spell like "Magic Shield" lands under Barrier even when the story doesn't say its school. A school you only know from your spells shows "rank not stated".
* **Sword styles and gifts**, **Inventory** (coins, then one item list), **With you** (people in the scene and party), **Goals**.
* Click any section title to fold it; the panel remembers.
* **Layouts** (Settings > Layout; default is *Slim bar*): *One page* (everything in one scroll, Journal behind a button), *Two pages* (Abilities | Bag, people and journal), or *Slim bar* (a one-line strip that opens the full sheet on click).
* **Journal page:** the chronicle, grouped by reply with the newest first, 6 replies and 4 changes each shown at once ("+N more" and "Show older" open the rest), of rank-ups, new spells, gains, losses and injuries, plus bonds, standing, languages and campaign settings. The button shows how many changes you haven't looked at.

## Look
Flat ink-blue with one thin gold frame. Gold is only for headings; each school has one colour. No glows, gradients or animation. 360 px wide on desktop; a bottom sheet on phones (640 px and below).

## Tests
`node tests/core.test.mjs` (parser), `node tests/ui.mjs` and `node tests/layouts.mjs` (needs a local server on port 8766 at the mushoku-tensei folder and Playwright). Tested in a mock SillyTavern page, not yet in a live SillyTavern install.
