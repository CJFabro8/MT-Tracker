// Mushoku Tensei Tracker — pure logic (no DOM, no SillyTavern).
import { SPELLBOOK } from './spellbook.js';

// Reads the card's "### WORLD STATE [PANEL] ###" block, the full save block, and the
// tracker's own hidden "<!-- MT-SHEET ... -->" block, and folds a whole chat into one state.

export const MAGIC_RANKS = ['Elementary', 'Intermediate', 'Advanced', 'Saint', 'King', 'Emperor', 'God'];
export const SWORD_RANKS = ['Beginner', 'Intermediate', 'Advanced', 'Saint', 'King', 'Emperor', 'God'];
const RANK_ALIAS = { beginner: 0, elementary: 0, novice: 0, intermediate: 1, advanced: 2, saint: 3, king: 4, emperor: 5, imperial: 5, god: 6, divine: 6 };

export const MANA_SCALE = ['None', 'Modest', 'Above Average', 'Monstrous', 'Laplace Factor'];

// The card's schools (Master Spell Index), with the key used for colour and icon.
export const SCHOOLS = {
    Water: 'water', Fire: 'fire', Wind: 'wind', Earth: 'earth', Melded: 'melded', 'Melded Magic': 'melded',
    Healing: 'healing', Detoxification: 'detox', 'Divine Strike': 'divine', Barrier: 'barrier',
    Summoning: 'summon', Unique: 'unique', 'Unique Magic': 'unique', 'Inherent Magic': 'unique',
    Gravity: 'unique', 'Gravity Magic': 'unique', Teleportation: 'unique', Howling: 'unique', 'Disturb Magic': 'unique', 'Magic Eye': 'unique',
};
const SCHOOL_WORDS = Object.keys(SCHOOLS).sort((a, b) => b.length - a.length);
/** Canonical school name for a label like "Healing Branch (Barrier)" or "Water magic". */
export function canonSchool(label) {
    const t = String(label || '');
    for (const w of ['Divine Strike', 'Detoxification', 'Barrier', 'Summoning', 'Melded', 'Healing', 'Water', 'Fire', 'Wind', 'Earth', 'Unique'])
        if (new RegExp('\\b' + w + '\\b', 'i').test(t)) return w === 'Melded' ? 'Melded' : w;
    return null;
}
/** Look up a spell in the card's spell index. */
export function lookupSpell(name) {
    const k = String(name || '').toLowerCase().trim();
    const hit = SPELLBOOK[k] || SPELLBOOK[k.replace(/\s+/g, '')] || SPELLBOOK[k.replace(/^(an?|the)\s+/, '')];
    return hit ? { school: hit[0], rank: hit[1] } : null;
}

// Fields that describe only the current scene: when a newer panel leaves them out, they are cleared.
const SCENE_FIELDS = ['npcs', 'seriousInjuries', 'injuries', 'encounter'];

/* ------------------------------------------------------------------ */
/* Text helpers                                                         */
/* ------------------------------------------------------------------ */

const LEAD_JUNK = /^[\s\-*•·>|]*(?:[^\x00-\x7F\s]+\s*)?(?:\*\*)?/u; // bullets, one emoji, bold
export function cleanLabel(raw) {
    return String(raw).replace(LEAD_JUNK, '').replace(/\*\*/g, '').replace(/^\[|\]$/g, '').trim();
}
export function cleanValue(raw) {
    return String(raw).replace(/\*\*/g, '').replace(/\s+$/g, '').trim();
}
/** Split a list on commas/semicolons that are not inside brackets. */
export function splitList(s, seps = /[;,]/) {
    const out = []; let depth = 0, cur = '';
    for (const ch of String(s || '')) {
        if ('([{'.includes(ch)) depth++;
        if (')]}'.includes(ch)) depth = Math.max(0, depth - 1);
        if (depth === 0 && seps.test(ch)) { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
        cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out.filter(x => !/^(none|n\/a|nothing|—|-)$/i.test(x));
}
export function hash(s) { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h.toString(36); }

/* ------------------------------------------------------------------ */
/* Finding blocks in a message                                          */
/* ------------------------------------------------------------------ */

/** Returns {kind:'panel'|'save', lines:[...]} for the LAST world state block in the text, or null. */
export function findWorldState(text) {
    const t = String(text || '').replace(/\r/g, '');
    const re = /^[ \t]*#{2,4}[ \t]*(?:[^\sA-Za-z#]+[ \t]*)?WORLD STATE(?:[ \t]*\[(PANEL)\])?[ \t]*#{0,4}[ \t]*$/gim;
    let m, last = null;
    while ((m = re.exec(t))) last = m;
    if (!last) return null;
    const start = last.index + last[0].length;
    const rest = t.slice(start);
    const end = rest.search(/^[ \t]*(?:\*\*\*|---|```|#{2,4}[ \t]*(?:[^\sA-Za-z#]+[ \t]*)?(?:SAVE NOTES|WORLD STATE))/m);
    const body = end >= 0 ? rest.slice(0, end) : rest.split(/\n[ \t]*\n[ \t]*\n/)[0];
    return { kind: last[1] ? 'panel' : 'save', lines: body.split('\n') };
}
/** SAVE NOTES block (full save), lines or null. */
export function findSaveNotes(text) {
    const t = String(text || '').replace(/\r/g, '');
    const m = /^[ \t]*#{2,4}[ \t]*SAVE NOTES[ \t]*#{0,4}[ \t]*$/im.exec(t);
    if (!m) return null;
    const rest = t.slice(m.index + m[0].length);
    const end = rest.search(/^[ \t]*(?:\*\*\*|```)/m);
    return (end >= 0 ? rest.slice(0, end) : rest).split('\n');
}
/** The tracker's own hidden block. */
export function findSheet(text) {
    const t = String(text || '').replace(/\r/g, '');
    const all = [...t.matchAll(/<!--\s*MT-SHEET\b([\s\S]*?)-->/g)];
    if (!all.length) return null;
    return all[all.length - 1][1].split('\n');
}

/** Lines -> ordered [label, value] pairs. A line without a label continues the previous value. */
export function rowsOf(lines) {
    const rows = [];
    for (const raw of lines || []) {
        const line = raw.replace(/\s+$/, '');
        if (!line.trim()) continue;
        const flag = /^\s*\[([^\]:\n]+):\s*([^\]\n]*)\]\s*$/.exec(line); // [DEMON EYE: ...]
        if (flag) { rows.push([cleanLabel(flag[1]), cleanValue(flag[2])]); continue; }
        const m = /^(.{1,48}?):[ \t]*(.*)$/.exec(line);
        if (m && /[A-Za-z]/.test(m[1]) && !/https?$/i.test(m[1])) rows.push([cleanLabel(m[1]), cleanValue(m[2])]);
        else if (rows.length) rows[rows.length - 1][1] += (rows[rows.length - 1][1] ? '; ' : '') + cleanValue(line.replace(/^\s*[-*•]\s*/, ''));
    }
    return rows;
}

/* ------------------------------------------------------------------ */
/* Label -> field mapping                                               */
/* ------------------------------------------------------------------ */

const FIELD_MAP = [
    [/^(armored dragon calendar|date|calendar date)$/i, 'date'],
    [/^time$/i, 'time'],
    [/^location$/i, 'location'],
    [/^(current arc|era \/ arc|arc)$/i, 'arc'],
    [/^(player|name|character)$/i, 'player'],
    [/^race$/i, 'race'], [/^origin$/i, 'origin'], [/^(age|age \/ born|born)$/i, 'age'], [/^memory$/i, 'memory'],
    [/^mana capacity$/i, 'manaCapacity'], [/^mana reserve$/i, 'manaReserve'], [/^mana status$/i, 'manaStatus'], [/^mana$/i, 'manaCapacity'],
    [/^touki( \(battle aura\))?$/i, 'touki'],
    [/^(magic tiers|magic schools|magic)$/i, 'magic'],
    [/^(sword style|sword styles|swordsmanship)$/i, 'sword'],
    [/^(spells|known spells|spell list)$/i, 'spells'],
    [/^(skills|abilities)$/i, 'skills'],
    [/^(demon eye|magic eye)$/i, 'demonEye'], [/^curse$/i, 'curse'], [/^blessing$/i, 'blessing'], [/^drain syndrome$/i, 'drain'],
    [/^curse \/ blessing$/i, 'curse'],
    [/^dream link$/i, 'dreamLink'],
    [/^serious injuries$/i, 'seriousInjuries'], [/^injuries$/i, 'injuries'],
    [/^(condition|status)$/i, 'condition'],
    [/^inventory$/i, 'inventory'], [/^(equipment|gear|equipped)$/i, 'equipment'], [/^(items|supplies|carried)$/i, 'items'], [/^(money|purse|coins|gold)$/i, 'money'],
    [/^(npcs present|present)$/i, 'npcs'],
    [/^renown$/i, 'renown'], [/^party$/i, 'party'], [/^clan$/i, 'clan'], [/^term$/i, 'term'], [/^role$/i, 'role'], [/^(faction|affiliation)$/i, 'faction'], [/^adventurer$/i, 'adventurer'],
    [/^bonds$/i, 'bonds'], [/^(relationships)$/i, 'bonds'],
    [/^(active paths)$/i, 'paths'], [/^(changes|divergence|change)$/i, 'changes'], [/^(goals|objectives|current goal|objective)$/i, 'goals'],
    [/^(canon|canon reference|next canon event|canon begins|world event|next turning point|turning point)$/i, 'canon'],
    [/^languages$/i, 'languages'], [/^literacy$/i, 'literacy'],
    [/^(game mode|narrative mode|guide|calendar profile|rudeus mode)$/i, 'mode'],
    [/^(encounter|enemy|enemies|foe)$/i, 'encounter'],
];
export function fieldOf(label) {
    for (const [re, f] of FIELD_MAP) if (re.test(label)) return f;
    return null;
}

/** Turn [label,value] rows into a {field: value} object. Unknown labels land in extra. */
export function fieldsOf(rows) {
    const out = { extra: {} };
    for (const [label, value] of rows) {
        const f = fieldOf(label);
        if (!f) { if (value) out.extra[label] = value; continue; }
        if (f === 'mode') { (out.modes ??= {})[label] = value; continue; }
        if (out[f] && f !== 'date') out[f] += '; ' + value; else out[f] = value;
    }
    if (out.arc) { const m = /\[MT-ARC:([^\]]+)\]/i.exec(out.arc); out.arcId = m ? m[1].trim() : null; }
    return out;
}

/* ------------------------------------------------------------------ */
/* Value parsers                                                        */
/* ------------------------------------------------------------------ */

export function rankIndex(word) {
    const m = /\b(beginner|elementary|novice|intermediate|advanced|saint|king|emperor|imperial|god|divine)\b/i.exec(String(word || ''));
    return m ? RANK_ALIAS[m[1].toLowerCase()] : -1;
}
function schoolOf(name) {
    const c = canonSchool(name); if (c) return c;
    for (const w of SCHOOL_WORDS) if (new RegExp('\\b' + w + '\\b', 'i').test(name)) return w;
    return null;
}
/** "Wind (Elementary), Water (Intermediate; voiceless)" -> [{name, rank, rankName, notes, family}] */
export function parseSchools(s, ladder = MAGIC_RANKS) {
    const out = [];
    for (const part of splitList(s)) {
        const m = /^(.*?)\s*(?:\((.*)\)|[-—–:]\s*(.+))?\s*$/.exec(part);
        let name = (m?.[1] || part).trim(); const inner = (m?.[2] || m?.[3] || '').trim();
        let rank = rankIndex(inner);
        if (rank < 0) { const r2 = rankIndex(name); if (r2 >= 0 && /\b(beginner|elementary|intermediate|advanced|saint|king|emperor|imperial|god|divine)[- ]?(tier|rank|level)?\s*$/i.test(name) && !/god style/i.test(name)) { rank = r2; name = name.replace(/\s*\b(beginner|elementary|intermediate|advanced|saint|king|emperor|imperial|god|divine)\b[- ]?(tier|rank|level)?\s*$/i, '').trim(); } }
        const notes = inner.replace(/\b(beginner|elementary|novice|intermediate|advanced|saint|king|emperor|imperial|god|divine)\b(-?(tier|rank|level))?/i, '').replace(/\b(voiceless|silent)( casting| incantation)?\b/i, '').replace(/^[\s;,:\-—–]+|[\s;,:\-—–]+$/g, '').trim();
        if (!name) continue;
        const school = schoolOf(name);
        out.push({ name, school: school || name, rank, rankName: rank >= 0 ? ladder[rank] : 'Rank not stated', notes, family: school ? SCHOOLS[school] : 'other', voiceless: /voiceless|silent|incantation-?less/i.test(part) });
    }
    // The same school named twice (two panel rows): keep the highest rank.
    const seen = new Map();
    for (const r of out) { const k = r.name.toLowerCase(); const o = seen.get(k); if (!o || r.rank > o.rank) seen.set(k, r); }
    return [...seen.values()];
}

/** "Water Ball (Water), Stone Cannon (Earth, voiceless)" -> [{name, school, rank, notes, voiceless}]
 * The school comes from the story first, then from the card's spell index. */
export function parseSpells(s) {
    return splitList(s, /[;,]/).map(part => {
        const m = /^(.*?)\s*(?:\((.*)\))?\s*$/.exec(part);
        const name = (m?.[1] || part).trim(); const inner = (m?.[2] || '').trim();
        const book = lookupSpell(name);
        // The school the story wrote, kept as written so invented schools stay themselves.
        const label = inner.split(/[;,]/).map(x => x.trim()).find(x => x && rankIndex(x) < 0 && !/^(voiceless|silent|equipped)$/i.test(x)) || '';
        const school = label || book?.school || schoolOf(name) || 'Other';
        let rank = rankIndex(inner); if (rank < 0 && book) rank = book.rank;
        const notes = inner.split(/[;,]/).map(x => x.trim()).filter(x => x && x !== label && rankIndex(x) < 0 && !/^(voiceless|silent)$/i.test(x)).join(', ');
        return { name, school, rank, notes, voiceless: /voiceless|silent|incantation-?less/i.test(inner), known: !!book };
    }).filter(x => x.name);
}

/** Schools from the panel plus any school implied by known spells, each with its spells. */
export function magicBook(magic, spells) {
    const out = magic.map(s => ({ ...s, spells: [], inferred: false }));
    const low = x => String(x || '').toLowerCase().replace(/\s+(magic|school|arts?)$/i, '').trim();
    // Exact name first (custom schools), then the card's canonical school ("Water magic" -> Water).
    const find = school => out.find(x => low(x.name) === low(school)) || (canonSchool(school) && low(canonSchool(school)) === low(school) ? out.find(x => canonSchool(x.name) === canonSchool(school) && low(x.name) === low(canonSchool(x.name))) : null);
    for (const sp of spells) {
        let row = find(sp.school);
        if (!row) { row = { name: sp.school, school: sp.school, rank: -1, rankName: 'Rank not stated', notes: '', family: SCHOOLS[sp.school] || 'other', voiceless: false, spells: [], inferred: true }; out.push(row); }
        row.spells.push(sp);
    }
    return out.sort((a, b) => (b.rank - a.rank) || (b.spells.length - a.spells.length));
}

/** Mana capacity word -> 0..4 on MANA_SCALE, or -1. */
export function manaLevel(s) {
    const t = String(s || '').toLowerCase();
    if (!t) return -1;
    if (/laplace/.test(t)) return 4;
    if (/monstrous|enormous|immense|vast|massive|huge/.test(t)) return 3;
    if (/above average|large|high|great/.test(t)) return 2;
    if (/modest|average|normal|ordinary|small|low/.test(t)) return 1;
    if (/\bnone\b|no mana/.test(t)) return 0;
    return -1;
}
/** Mana reserve -> fraction 0..1 or null. Accepts "70%", "40/100", "Full", "Low"... */
export function manaReserve(s) {
    const t = String(s || '').toLowerCase();
    if (!t) return null;
    let m = /(\d+(?:\.\d+)?)\s*%/.exec(t); if (m) return Math.max(0, Math.min(1, +m[1] / 100));
    m = /(\d+)\s*\/\s*(\d+)/.exec(t); if (m && +m[2] > 0) return Math.max(0, Math.min(1, +m[1] / +m[2]));
    if (/depleted|empty|exhausted|drained|collapse|none left/.test(t)) return 0.04;
    if (/very low|nearly (empty|spent)|critical/.test(t)) return 0.12;
    if (/\blow\b|strained|spent|tired/.test(t)) return 0.28;
    if (/half|moderate|partial|reduced|recovering/.test(t)) return 0.5;
    if (/high|mostly|good|slightly/.test(t)) return 0.8;
    if (/full|rested|stable|ready|untouched|fresh/.test(t)) return 1;
    return null;
}

const MONEY_RE = /\b(gold|silver|copper|coins?|asura|ranoa|stone coins?|scrap|iron|pieces|pennies|currency|g)\b/i;
/** Inventory-ish lists -> [{name, qty, kind, note}] kind: money|property|named|item */
export function parseItems(s, defaultKind = 'item') {
    return splitList(s).map(raw => {
        let name = raw.replace(/^\s*[-*•]\s*/, '').trim();
        let qty = null, note = '';
        const lab = /^(gold|money|coins|home|house|estate|land|property|weapon|staff|sword|relic|tool)\s*:\s*(.+)$/i.exec(name);
        let kind = defaultKind;
        if (lab) { name = lab[2].trim(); if (/gold|money|coins/i.test(lab[1])) { kind = 'money'; if (/^gold$/i.test(lab[1]) && !MONEY_RE.test(name)) name = name + ' Gold'; } else if (/home|house|estate|land|property/i.test(lab[1])) kind = 'property'; else kind = 'named'; }
        const q1 = /^(\d+)\s*[x×]?\s+(.+)$/i.exec(name), q2 = /^(.+?)\s*[x×]\s*(\d+)$/i.exec(name), q3 = /^(.+?)\s*\((\d+)\)$/.exec(name);
        const q4 = kind === 'money' || MONEY_RE.test(name) ? /^(\D+?)\s+(\d[\d,]*)$/.exec(name) : null;
        if (q4) { name = q4[1].trim(); qty = +q4[2].replace(/,/g, ''); }
        else if (q2) { name = q2[1].trim(); qty = +q2[2]; } else if (q3) { name = q3[1].trim(); qty = +q3[2]; } else if (q1) { qty = +q1[1]; name = q1[2].trim(); }
        const p = /^(.*?)\s*\((.*)\)\s*$/.exec(name);
        if (p) { name = p[1].trim(); note = p[2].trim(); }
        if (kind === defaultKind) {
            if (MONEY_RE.test(name) && (qty != null || /\d/.test(raw)) && !/sword|staff|ring|amulet|robe/i.test(name)) kind = 'money';
            else if (/\b(house|home|estate|manor|land|mansion|villa|plot|residence)\b/i.test(name + ' ' + note)) kind = 'property';
        }
        return { name, qty, kind, note, raw };
    }).filter(x => x.name);
}
/** Total of the first gold amount in money items, for the headline. */
export function goldOf(items) {
    let any = false, total = 0;
    for (const it of items) {
        if (it.kind !== 'money') continue;
        const txt = (it.qty != null ? it.qty + ' ' : '') + it.name + ' ' + it.note;
        if (/gold/i.test(txt)) { const n = /(\d[\d,]*)/.exec(txt); if (n) { total += +n[1].replace(/,/g, ''); any = true; } }
    }
    return any ? total : null;
}

/** "Sylphie (wife, trusted); Paul — father" -> [{name, note}] */
export function parsePeople(s) {
    return splitList(s).map(p => {
        const m = /^(.*?)\s*(?:\((.*)\)|[-—–:]\s+(.+))\s*$/.exec(p);
        return m ? { name: m[1].trim(), note: (m[2] || m[3] || '').trim() } : { name: p.trim(), note: '' };
    }).filter(x => x.name);
}

export function toukiState(s) {
    const t = String(s || '').toLowerCase();
    if (!t) return null;
    if (/cannot|can't|unable|inability|no touki/.test(t)) return 'Cannot use';
    if (/suppress|sealed|blocked/.test(t)) return 'Suppressed';
    if (/untrained|dormant|latent|unawakened/.test(t)) return 'Untrained';
    if (/master|full|complete|strong|fluent/.test(t)) return 'Mastered';
    if (/partial|basic|learning|unstable|limited|faint|weak|developing/.test(t)) return 'Developing';
    return 'Active';
}

/** "K417, Deepfrost 12 (Flameday), 14:00 (Afternoon)" -> {year, rest, time} */
export function parseDate(s) {
    const t = String(s || '');
    const time = /\b(\d{1,2}:\d{2})(?:\s*\(([^)]+)\))?/.exec(t);
    const year = /\bK\.?\s?(\d{3,4})\b/i.exec(t);
    let rest = t.replace(time?.[0] || '\u0000', '').replace(year?.[0] || '\u0000', '').replace(/^[\s,·|—–-]+|[\s,·|—–-]+$/g, '').replace(/\s*[,|·]\s*[,|·]\s*/g, ', ').trim();
    return { year: year ? 'K' + year[1] : null, day: rest || null, time: time ? time[1] : null, part: time?.[2] || null, raw: t };
}

/* ------------------------------------------------------------------ */
/* Folding a chat into state                                            */
/* ------------------------------------------------------------------ */

export function emptyState() {
    return { found: false, panels: 0, lastAt: -1, f: {}, sheetSeen: false, changes: [] };
}

function persistentMerge(st, fields) {
    for (const [k, v] of Object.entries(fields)) {
        if (k === 'extra') { st.f.extra = { ...(st.f.extra || {}), ...v }; continue; }
        if (k === 'modes') { st.f.modes = { ...(st.f.modes || {}), ...v }; continue; }
        if (v == null) continue;
        st.f[k] = v;
    }
}

/** Money comes from the sheet's Money line when there is one, else from the panel's Inventory. */
export function moneyAndHoldings(f) {
    const inv = parseItems(f.inventory || '');
    if (!f.money) return inv;
    const sheetHasGold = /gold/i.test(f.money);
    return [...parseItems(f.money, 'money'), ...inv.filter(i => i.kind !== 'money' || (!sheetHasGold && /gold/i.test(i.raw)))];
}

/** Diff two field sets into readable change notes. */
export function diff(prev, next) {
    const notes = [];
    const pm = parseSchools(prev.magic || ''), nm = parseSchools(next.magic || '');
    for (const s of nm) {
        const o = pm.find(x => x.name.toLowerCase() === s.name.toLowerCase());
        if (!o && prev.magic !== undefined) notes.push({ kind: 'magic', text: `New magic school: ${s.name}${s.rank >= 0 ? ' (' + s.rankName + ')' : ''}` });
        else if (o && s.rank > o.rank) notes.push({ kind: 'rankup', text: `${s.name} rose to ${s.rankName}` });
        if (o && s.voiceless && !o.voiceless) notes.push({ kind: 'magic', text: `Voiceless casting: ${s.name}` });
    }
    const ps = parseSchools(prev.sword || '', SWORD_RANKS), ns = parseSchools(next.sword || '', SWORD_RANKS);
    for (const s of ns) {
        const o = ps.find(x => x.name.toLowerCase() === s.name.toLowerCase());
        if (!o && prev.sword !== undefined) notes.push({ kind: 'sword', text: `New sword style: ${s.name}` });
        else if (o && s.rank > o.rank) notes.push({ kind: 'rankup', text: `${s.name} rose to ${s.rankName}` });
    }
    if (prev.spells !== undefined || next.spells) {
        const pn = new Set(parseSpells(prev.spells || '').map(x => x.name.toLowerCase()));
        for (const sp of parseSpells(next.spells || '')) if (!pn.has(sp.name.toLowerCase()) && prev.spells !== undefined) notes.push({ kind: 'spell', text: `Learned ${sp.name}` });
    }
    for (const key of ['inventory', 'equipment', 'items']) {
        if (prev[key] === undefined || next[key] === undefined) continue;
        const a = parseItems(prev[key]).filter(i => i.kind !== 'money'), b = parseItems(next[key]).filter(i => i.kind !== 'money');
        const an = new Set(a.map(i => i.name.toLowerCase())), bn = new Set(b.map(i => i.name.toLowerCase()));
        for (const i of b) if (!an.has(i.name.toLowerCase())) notes.push({ kind: 'gain', text: `Gained ${i.qty != null ? i.qty + ' ' : ''}${i.name}` });
            else { const o = a.find(x => x.name.toLowerCase() === i.name.toLowerCase()); if (o && o.qty != null && i.qty != null && o.qty !== i.qty) notes.push({ kind: i.qty > o.qty ? 'gain' : 'loss', text: `${i.name}: ${o.qty} → ${i.qty}` }); }
        for (const i of a) if (!bn.has(i.name.toLowerCase())) notes.push({ kind: 'loss', text: `No longer has ${i.name}` });
    }
    const g0 = goldOf(moneyAndHoldings(prev)), g1 = goldOf(moneyAndHoldings(next));
    if (g0 != null && g1 != null && g0 !== g1) notes.push({ kind: g1 > g0 ? 'gain' : 'loss', text: `Gold ${g1 > g0 ? '+' : '−'}${Math.abs(g1 - g0)} (now ${g1})` });
    if (next.seriousInjuries && next.seriousInjuries !== prev.seriousInjuries) notes.push({ kind: 'hurt', text: `Serious injury: ${next.seriousInjuries}` });
    if (prev.arcId && next.arcId && prev.arcId !== next.arcId) notes.push({ kind: 'arc', text: `New arc: ${next.arcId}` });
    if (prev.manaCapacity && next.manaCapacity && manaLevel(next.manaCapacity) > manaLevel(prev.manaCapacity)) notes.push({ kind: 'rankup', text: `Mana capacity grew: ${next.manaCapacity}` });
    if (next.dreamLink && prev.dreamLink !== undefined && next.dreamLink.replace(/\(.*?\)/g, '').trim() !== String(prev.dreamLink || '').replace(/\(.*?\)/g, '').trim()) notes.push({ kind: 'dream', text: `Dream Link: ${next.dreamLink}` });
    if (prev.touki !== undefined && next.touki && toukiState(next.touki) !== toukiState(prev.touki)) notes.push({ kind: 'rankup', text: `Touki: ${toukiState(next.touki)}` });
    return notes;
}

/**
 * Fold the chat (array of {is_user, is_system, mes}) into state.
 * Persistent facts carry forward; scene facts are replaced by each new panel.
 */
export function foldChat(chat) {
    const st = emptyState();
    (chat || []).forEach((m, i) => {
        if (!m || m.is_user || m.is_system) return;
        const ws = findWorldState(m.mes);
        const sheet = findSheet(m.mes);
        const notes = findSaveNotes(m.mes);
        if (!ws && !sheet && !notes) return;
        const before = { ...st.f };
        const incoming = {};
        if (notes) Object.assign(incoming, fieldsOf(rowsOf(notes)));
        if (ws) {
            const wf = fieldsOf(rowsOf(ws.lines));
            if (ws.kind === 'panel') for (const k of SCENE_FIELDS) if (!(k in wf)) st.f[k] = undefined;
            for (const [k, v] of Object.entries(wf)) if (k === 'extra' || k === 'modes') incoming[k] = { ...(incoming[k] || {}), ...v }; else incoming[k] = v;
            st.panels++;
        }
        if (sheet) {
            st.sheetSeen = true;
            const sf = fieldsOf(rowsOf(sheet));
            for (const [k, v] of Object.entries(sf)) { if (k === 'extra' || k === 'modes') incoming[k] = { ...(incoming[k] || {}), ...v }; else if (v) incoming[k] = v; }
        }
        persistentMerge(st, incoming);
        if (st.found) for (const n of diff(before, st.f)) st.changes.push({ ...n, at: i, date: st.f.date || '' });
        st.found = true; st.lastAt = i;
    });
    if (st.changes.length > 60) st.changes = st.changes.slice(-60);
    return st;
}

/** Everything the interface needs, derived once. */
export function view(st, persona = '') {
    const f = st.f || {};
    const inv = moneyAndHoldings(f);
    const equipment = parseItems(f.equipment || '', 'item');
    const items = parseItems(f.items || '', 'item');
    // Items the full save lists in more than one place are shown once.
    const seen = new Set();
    const dedupe = arr => arr.filter(i => { const k = i.kind + ':' + i.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    const money = dedupe(inv.filter(i => i.kind === 'money'));
    const property = dedupe(inv.filter(i => i.kind === 'property'));
    const namedAll = inv.filter(i => i.kind !== 'money' && i.kind !== 'property');
    const treasure = new Set(namedAll.map(i => i.name.toLowerCase()));
    const gear = dedupe(equipment).map(i => ({ ...i, treasure: treasure.has(i.name.toLowerCase()) }));
    const inGear = new Set(gear.map(i => i.name.toLowerCase()));
    const named = dedupe(namedAll.filter(i => !inGear.has(i.name.toLowerCase())));
    return {
        name: (f.player && f.player.split(/[|(,]/)[0].trim()) || persona || 'You',
        race: f.race || null, origin: f.origin || null, age: f.age || null, memory: f.memory || null,
        date: parseDate(f.date || ''), location: f.location || null, locationTrail: splitList(f.location || '', /[>→]/),
        arc: f.arc || null, arcId: f.arcId || null,
        mana: { capacity: f.manaCapacity || null, level: manaLevel(f.manaCapacity), reserve: f.manaReserve || null, reserveFrac: manaReserve(f.manaReserve || f.manaStatus), status: f.manaStatus || null },
        magic: parseSchools(f.magic || ''), sword: parseSchools(f.sword || '', SWORD_RANKS),
        spells: parseSpells(f.spells || ''), book: magicBook(parseSchools(f.magic || ''), parseSpells(f.spells || '')), touki: f.touki || null, toukiState: toukiState(f.touki),
        skills: splitList(f.skills || ''), gifts: [['Demon Eye', f.demonEye], ['Curse', f.curse], ['Blessing', f.blessing], ['Drain Syndrome', f.drain]].filter(x => x[1]),
        dreamLink: f.dreamLink || null,
        seriousInjuries: f.seriousInjuries || null, injuries: splitList(f.injuries || ''), condition: f.condition || null,
        money, gold: goldOf(money), property, named, equipment: gear, items: dedupe(items),
        npcs: parsePeople(f.npcs || ''), party: parsePeople(f.party || ''), bonds: parsePeople(f.bonds || ''),
        social: [['Renown', f.renown], ['Clan', f.clan], ['Faction', f.faction], ['Adventurer', f.adventurer], ['Term', f.term], ['Role', f.role]].filter(x => x[1]),
        paths: splitList(f.paths || ''), changesField: splitList(f.changes || ''), goals: splitList(f.goals || ''), canon: f.canon || null,
        languages: splitList(f.languages || ''), literacy: f.literacy || null,
        modes: f.modes || {}, extra: f.extra || {},
        changes: st.changes || [], found: st.found, sheetSeen: st.sheetSeen,
    };
}

/* ------------------------------------------------------------------ */
/* Prompt text                                                          */
/* ------------------------------------------------------------------ */

export const SHEET_REQUEST = [
    '[MT TRACKER — hidden character sheet]',
    'After the WORLD STATE panel (and its MT-CONTROL tag), on its own lines, add one hidden HTML comment with the player character\'s full sheet. It is not shown to the reader, so it does not break the panel rules. Use exactly this shape and keep only established facts; leave a line out when it has nothing:',
    '<!-- MT-SHEET',
    'Equipment: worn and carried gear the character owns, e.g. Oak staff (equipped), Traveling cloak',
    'Items: supplies and consumables with counts, e.g. Rations x3, Healing salve x1',
    'Money: every currency held, exact counts, e.g. Asura gold 2, Asura silver 14',
    'Spells: each learned spell as Name (School). Use the card\'s schools (Water, Fire, Wind, Earth, Melded, Healing, Detoxification, Divine Strike, Barrier, Summoning, Unique) or, for a school invented in this campaign, its own name exactly as in Magic Tiers. e.g. Waterball (Water), Magic Shield (Barrier), Ash Veil (Cinder Arts)',
    'Languages: spoken and read languages',
    'Condition: fatigue, hunger, illness, mana exhaustion, or Stable',
    'Goals: the player\'s own current objectives',
    '-->',
    'Repeat the whole sheet every reply that has a panel, carrying unchanged facts forward. Change it only when the story actually changes it. Never invent items, coins or spells.',
].join('\n');

export function sheetMemory(st) {
    const f = st.f || {};
    const lines = [['Equipment', f.equipment], ['Items', f.items], ['Money', f.money], ['Spells', f.spells], ['Languages', f.languages], ['Condition', f.condition], ['Goals', f.goals]]
        .filter(x => x[1]).map(([k, v]) => `${k}: ${v}`);
    return lines.length ? 'Last recorded MT-SHEET (carry forward unless the story changed it):\n' + lines.join('\n') : '';
}
