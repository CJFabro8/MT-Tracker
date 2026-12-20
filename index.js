// Mushoku Tensei Tracker — SillyTavern extension (UI layer).
// Read-only: everything shown comes from the story's WORLD STATE panel, the full save,
// and the hidden MT-SHEET block the tracker asks the story to keep. No extra model calls.

import * as MT from './core.js';

const KEY = 'mushoku_tensei_tracker';
const PROMPT_SHEET = 'mt_tracker_sheet';
const IN_CHAT = 1;

const ST = () => globalThis.SillyTavern.getContext();

/* =====================================================================
   Settings and derived state
   ===================================================================== */

function settings() {
    const c = ST();
    c.extensionSettings[KEY] ??= {};
    const s = c.extensionSettings[KEY];
    s.enabled ??= true; s.open ??= true; s.layout ??= 'bar'; s.collapsed ??= s.layout === 'bar'; s.pos ??= { x: null, y: null };
    s.folded ??= {}; s.opacity ??= 0.94; s.askSheet ??= true; s.shareMemory ??= true; s.toasts ??= true; s.onlyMushoku ??= true;
    return s;
}
function saveSettings() { ST().saveSettingsDebounced?.(); }

const ui = { view: 'main', open: {}, lastKey: '', state: MT.emptyState(), seenChanges: null, journalSeen: null };

function chatKey(chat) {
    const last = chat[chat.length - 1];
    return chat.length + ':' + (last ? MT.hash(last.mes || '') + ':' + (last.swipe_id || 0) : '');
}
function refresh({ force = false } = {}) {
    const c = ST(); const chat = c.chat || [];
    const key = (c.chatId || '') + '|' + chatKey(chat);
    if (!force && key === ui.lastKey) return false;
    const chatChanged = !ui.lastKey.startsWith((c.chatId || '') + '|');
    ui.lastKey = key;
    ui.state = MT.foldChat(chat);
    const n = ui.state.changes.length;
    if (chatChanged || ui.seenChanges == null || n < ui.seenChanges) ui.seenChanges = n;
    else if (n > ui.seenChanges) {
        const fresh = ui.state.changes.slice(ui.seenChanges);
        ui.seenChanges = n;
        if (settings().toasts) queueToast(fresh.slice(-3).map(x => x.text).join(' · '), fresh.some(x => x.kind === 'hurt') ? 'alert' : fresh.some(x => x.kind === 'rankup') ? 'gold' : '');
    }
    pushPrompt();
    return true;
}

function isMushokuChat() {
    const c = ST();
    if (ui.state.found) return true;
    const ch = c.characters?.[c.characterId];
    const text = [ch?.name, ch?.data?.name, ch?.data?.creator_notes].join(' ');
    return /mushoku|six-sided world|rudeus|greyrat/i.test(text);
}
function setPrompt(text, depth = 1) {
    const c = ST();
    if (typeof c.setExtensionPrompt !== 'function') return;
    c.setExtensionPrompt(PROMPT_SHEET, text, IN_CHAT, depth, false);
}
function pushPrompt() {
    const s = settings();
    if (!s.enabled || !ST().chatId || (s.onlyMushoku && !isMushokuChat())) { setPrompt(''); return; }
    const parts = [];
    if (s.askSheet) parts.push(MT.SHEET_REQUEST);
    if (s.askSheet && s.shareMemory) { const m = MT.sheetMemory(ui.state); if (m) parts.push(m); }
    setPrompt(parts.join('\n\n'));
}

/* =====================================================================
   Icons (one stroke style) and the sigil
   ===================================================================== */

const P = {
    overview: '<path d="M4 5h16v14H4z"/><path d="M4 9h16M9 9v10"/>',
    magic: '<path d="M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3-5 3 1.4-6.2L4 9l5.8-.7z"/>',
    items: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><path d="M16 5.5a3 3 0 0 1 0 5.5M18 14c2 .8 3 2.8 3 6"/>',
    journal: '<path d="M6 3h11a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1z"/><path d="M5 18a2 2 0 0 1 2-2h12M9 7h6M9 10.5h4"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    collapse: '<path d="M6 14l6-6 6 6"/>', expand: '<path d="M6 10l6 6 6-6"/>',
    back: '<path d="M14 6l-6 6 6 6"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14" rx="1.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/>',
    scroll: '<path d="M7 4h11a2 2 0 0 1 0 4h-1v10a2 2 0 0 1-2 2H6a2 2 0 0 1 0-4h1z"/><path d="M7 16V4M10 9h4M10 12.5h4"/>',
    drop: '<path d="M12 3.5c3.5 4.4 6 7.7 6 10.8a6 6 0 0 1-12 0c0-3.1 2.5-6.4 6-10.8z"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    aura: '<path d="M12 3c1.5 3 4.5 4.2 4.5 8.2A4.5 4.5 0 0 1 12 15.7a4.5 4.5 0 0 1-4.5-4.5C7.5 9 9 8 9.5 6c1 1 1.6 2 1.6 3.3C12.6 8 12.8 5.6 12 3z"/><path d="M5 20h14"/>',
    sword: '<path d="M14.5 4H20v5.5L10 19.5 4.5 14z"/><path d="M7 16.8l-3 3M8.5 12l3.5 3.5"/>',
    coin: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5v9M9.5 9.5c0-1 1.1-1.6 2.5-1.6s2.5.7 2.5 1.7-1.1 1.5-2.5 1.8-2.5.8-2.5 1.8 1.1 1.7 2.5 1.7 2.5-.6 2.5-1.6"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 9.5V20h12V9.5M10 20v-5h4v5"/>',
    gem: '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l3 16 3-16"/>',
    pack: '<path d="M7 7h10a2 2 0 0 1 2 2v10H5V9a2 2 0 0 1 2-2z"/><path d="M9 7V5h6v2M5 13h14M11 13v2h2v-2"/>',
    moon: '<path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z"/>',
    flag: '<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    lang: '<path d="M4 6h9M8.5 4v2M6 6c.5 3 2.5 5.5 5 7M11 6c-.7 3.5-3 6.5-6.5 8.5"/><path d="M13 20l3.5-8 3.5 8M14.2 17.5h4.6"/>',
    spark: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M7 7l2 2M15 15l2 2M17 7l-2 2M9 15l-2 2"/>',
    refresh: '<path d="M19 8a7.5 7.5 0 1 0 .9 6"/><path d="M19.5 4v4.5H15"/>',
    voice: '<path d="M5 9v6M9 6v12M13 9v6M17 11v2"/><path d="M3 3l18 18"/>',
    bolt: '<path d="M13 3L5 13h6l-1 8 8-10h-6z"/>',
    fire: '<path d="M12 3c2 3 5.5 5 5.5 10a5.5 5.5 0 0 1-11 0c0-3 1.7-4.7 2.6-6.6 1 1.2 1.5 2.4 1.5 3.7C12.2 8.4 13 5.6 12 3z"/>',
    wind: '<path d="M3 8.5h11a3 3 0 1 0-3-3M3 12.5h15a3 3 0 1 1-3 3M3 16.5h7"/>',
    earth: '<path d="M2.5 19.5l6.5-11 4 6.2 2.8-3.7 5.7 8.5z"/>',
    cross: '<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z"/>',
    leaf: '<path d="M5 19c0-8 5.5-14 14-14 0 9-6 14-14 14z"/><path d="M5 19l8.5-8.5"/>',
    shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>',
    sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    circle: '<circle cx="12" cy="12" r="8.5"/><path d="M12 4.5l4.4 12.6L5.6 9.3h12.8L7.6 17.1z"/>',
    gravity: '<circle cx="12" cy="12" r="3"/><path d="M4 12a8 8 0 0 1 13.7-5.6M20 12a8 8 0 0 1-13.7 5.6"/>',
    staff: '<path d="M6 21L16.5 8.5"/><circle cx="17.8" cy="6.2" r="2.6"/><path d="M19.6 2.8l.4 1.2M21.4 6.6l-1.2.2"/>',
    cloak: '<path d="M9 3h6l1 3 4 14H4L8 6z"/><path d="M12 6v14"/>',
    flask: '<path d="M10 3h4M10.5 3v5.5L5.5 18a2 2 0 0 0 1.8 3h9.4a2 2 0 0 0 1.8-3L13.5 8.5V3"/><path d="M7.5 14.5h9"/>',
    bread: '<path d="M4 12.5C4 8.5 7.6 6 12 6s8 2.5 8 6.5c0 1-.8 1.5-1.5 1.5V19h-13v-5C4.8 14 4 13.5 4 12.5z"/><path d="M9 9.5l1 2M12.5 9l1 2"/>',
    book: '<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5V19c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5z"/><path d="M12 6v13.5"/>',
    melded: '<circle cx="9" cy="10" r="5"/><circle cx="15" cy="10" r="5"/><circle cx="12" cy="15" r="5"/>',
    ring: '<circle cx="12" cy="14.5" r="5.5"/><path d="M9.5 6.5L12 9l2.5-2.5L12 4z"/>',
};
const ELEMENT_IC = { Fire: 'fire', Water: 'drop', Wind: 'wind', Earth: 'earth', Healing: 'cross', Detoxification: 'leaf', Barrier: 'shield', 'Divine Strike': 'sun', Summoning: 'circle', Melded: 'melded', Unique: 'gravity' };
function icon(name, size = 16, cls = '') {
    const span = document.createElement('span');
    span.className = 'mt-ico' + (cls ? ' ' + cls : '');
    span.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
    return span;
}
// Hexagonal sigil for the Six-Sided World: six faces around a star.
const SIGIL = `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="mtg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0d58a"/><stop offset="1" stop-color="#a8812f"/></linearGradient></defs><path d="M24 3l18.2 10.5v21L24 45 5.8 34.5v-21z" fill="#11161e" stroke="url(#mtg)" stroke-width="1.6"/><path d="M24 9.5l12.6 7.3v14.5L24 38.5l-12.6-7.2V16.8z" fill="none" stroke="#6b5a33" stroke-width=".8"/><path d="M24 14.5l2.4 6.6 6.9.3-5.4 4.3 1.9 6.7L24 28.5l-5.8 3.9 1.9-6.7-5.4-4.3 6.9-.3z" fill="url(#mtg)"/></svg>`;
function sigil(size = 'md') { const d = document.createElement('div'); d.className = 'mt-sigil mt-sigil--' + size; d.innerHTML = SIGIL; return d; }

/* =====================================================================
   Component toolkit
   ===================================================================== */

function h(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
        else if (k === 'style' && typeof v === 'object') for (const [sk, sv] of Object.entries(v)) n.style.setProperty(sk, sv);
        else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false && kid !== '') n.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return n;
}
function iconBtn(ic, onclick, title, cls = '') {
    return h('button', { type: 'button', class: 'mt-iconbtn' + (cls ? ' ' + cls : ''), onclick, title, 'aria-label': title }, icon(ic, 16));
}
function btn(label, onclick, { variant = 'secondary', ic, title } = {}) {
    return h('button', { type: 'button', class: `mt-btn mt-btn--${variant}`, onclick, title: title || null }, ic ? icon(ic, 14) : null, h('span', {}, label));
}
function card(title, opts = {}, ...body) {
    return h('section', { class: 'mt-sec' + (opts.cls ? ' ' + opts.cls : '') },
        title ? h('header', { class: 'mt-sec__head' }, opts.ic ? icon(opts.ic, 13, 'mt-sec__ic') : null, h('h3', { class: 'mt-sec__title' }, title), h('span', { class: 'mt-sec__rule', 'aria-hidden': 'true' }), opts.aside ? h('div', { class: 'mt-sec__aside' }, opts.aside) : null) : null,
        h('div', { class: 'mt-sec__body' }, ...body));
}
function chip(text, tone = 'neutral', ic, title) { return h('span', { class: `mt-chip mt-chip--${tone}`, title: title || null }, ic ? icon(ic, 12) : null, text); }
function empty(ic, title, text) { return h('div', { class: 'mt-empty' }, icon(ic, 22, 'mt-empty__ic'), h('div', { class: 'mt-empty__title' }, title), text ? h('div', { class: 'mt-empty__text' }, text) : null); }
function kv(label, value) { return value ? h('div', { class: 'mt-kv' }, h('dt', {}, label), h('dd', {}, value)) : null; }
function toggle(checked, onchange, label, hint) {
    const input = h('input', { type: 'checkbox', class: 'mt-switch__input', role: 'switch', checked: checked || null, onchange: e => onchange(e.target.checked) });
    return h('label', { class: 'mt-switch' },
        h('span', { class: 'mt-switch__text' }, h('span', { class: 'mt-switch__label' }, label), hint ? h('span', { class: 'mt-switch__hint' }, hint) : null),
        input, h('span', { class: 'mt-switch__track', 'aria-hidden': 'true' }, h('span', { class: 'mt-switch__thumb' })));
}

let toastTimer = null, toastQueued = null;
function queueToast(text, tone) { if (text) toastQueued = [text, tone]; }
function toast(text, tone = '') {
    const t = document.getElementById('mt-toast'); if (!t) return;
    t.className = 'mt-toast is-show' + (tone ? ' mt-toast--' + tone : '');
    t.textContent = text;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('is-show'), 3800);
}

/* =====================================================================
   Shell
   ===================================================================== */

let root, launcher;

function render() {
    if (!root) return;
    const s = settings();
    const chatOpen = !!ST().chatId;
    const relevant = !s.onlyMushoku || isMushokuChat();
    root.style.setProperty('--mt-alpha', s.opacity);
    root.hidden = !(s.enabled && s.open && chatOpen && relevant);
    launcher.hidden = !(s.enabled && chatOpen && relevant) || !root.hidden;
    const v = MT.view(ui.state, ST().name1 || '');
    launcher.replaceChildren(sigil('sm'));
    launcher.classList.toggle('is-alert', !!v.seriousInjuries);
    launcher.title = 'Open Mushoku Tensei Tracker'; launcher.setAttribute('aria-label', launcher.title);
    if (root.hidden) return;

    const prevScroll = root.querySelector('.mt-content')?.scrollTop || 0;
    const prevView = root.dataset.view;
    placePanel();
    root.classList.toggle('is-collapsed', !!s.collapsed && ui.view === 'main');
    root.dataset.view = ui.view; root.dataset.layout = s.layout;
    const parts = s.layout === 'bar' && s.collapsed && ui.view === 'main' ? [] : [appBar(s, v)];
    if (ui.view === 'settings') parts.push(settingsView(s));
    else if (s.collapsed && ui.view === 'main') parts.push(s.layout === 'bar' ? hudBar(v, s) : hero(v, true));
    else {
        const content = h('div', { class: 'mt-content' });
        if (!v.found) content.append(empty('scroll', 'Waiting for the first World State', 'Start or continue a campaign. When the story prints its gold WORLD STATE panel, your sheet fills in here. You can also send [HUD = SHOW].'));
        else if (ui.view === 'journal') content.append(journalView(v));
        else if (s.layout === 'pages') content.append(hero(v, false), pageSwitch(), ui.page === 2 ? h('div', {}, sheetView(v, 'bottom'), journalView(v)) : sheetView(v, 'top'));
        else content.append(hero(v, false), sheetView(v));
        parts.push(content);
    }
    parts.push(h('div', { id: 'mt-toast', class: 'mt-toast', role: 'status', 'aria-live': 'polite' }));
    root.replaceChildren(...parts);
    const sc = root.querySelector('.mt-content'); if (sc && prevView === ui.view) sc.scrollTop = prevScroll;
    if (toastQueued) { const [t, tone] = toastQueued; toastQueued = null; toast(t, tone); }
}

function placePanel() {
    const s = settings();
    if (window.innerWidth <= 640 || s.pos.x == null) { root.style.left = ''; root.style.top = ''; root.style.right = ''; return; }
    root.style.left = Math.max(8, Math.min(window.innerWidth - 120, s.pos.x)) + 'px';
    root.style.top = Math.max(8, Math.min(window.innerHeight - 60, s.pos.y)) + 'px';
    root.style.right = 'auto';
}

function appBar(s, v) {
    const main = ui.view === 'main';
    const unseen = Math.max(0, v.changes.length - (ui.journalSeen ?? v.changes.length));
    const title = ui.view === 'settings' ? 'Settings' : ui.view === 'journal' ? 'Journal' : 'Six-Sided World';
    return h('header', { class: 'mt-appbar', 'data-drag': '' },
        main ? sigil('xs') : iconBtn('back', () => { ui.view = 'main'; render(); }, 'Back to character'),
        h('div', { class: 'mt-appbar__title' }, title),
        h('div', { class: 'mt-appbar__actions' },
            main && s.layout !== 'pages' ? h('button', { type: 'button', class: 'mt-journalbtn', title: 'Open the journal: chronicle, bonds, campaign', onclick: () => { ui.view = 'journal'; ui.journalSeen = v.changes.length; render(); } },
                icon('journal', 14), h('span', {}, 'Journal'), unseen ? h('span', { class: 'mt-journalbtn__n' }, String(unseen)) : null) : null,
            ui.view !== 'settings' ? iconBtn('settings', () => { ui.view = 'settings'; render(); }, 'Settings') : null,
            main ? iconBtn(s.collapsed ? 'expand' : 'collapse', () => { s.collapsed = !s.collapsed; saveSettings(); render(); }, s.collapsed ? 'Expand panel' : 'Collapse panel') : null,
            iconBtn('close', () => { s.open = false; ui.view = 'main'; saveSettings(); render(); }, 'Hide panel')));
}

/* ---------- character header ---------- */

function hero(v, compact) {
    const meta = [v.race, v.age, v.origin].filter(Boolean);
    const date = v.date;
    const hurt = v.seriousInjuries ? 'serious' : v.injuries.length ? 'hurt' : 'ok';
    const healthText = hurt === 'serious' ? 'Seriously hurt' : hurt === 'hurt' ? (v.injuries.length === 1 ? 'Injured' : v.injuries.length + ' injuries') : 'Unhurt';
    if (compact) return h('section', { class: 'mt-hero is-compact' },
        h('div', { class: 'mt-hero__name' }, v.name),
        h('div', { class: 'mt-hero__meta' }, [v.mana.capacity && 'Mana: ' + v.mana.capacity, healthText, v.location && v.locationTrail[v.locationTrail.length - 1]].filter(Boolean).join(' · ')));
    return h('section', { class: 'mt-hero' },
        h('div', { class: 'mt-hero__top' },
            h('div', { class: 'mt-hero__text' },
                h('div', { class: 'mt-hero__name' }, v.name),
                h('div', { class: 'mt-hero__meta' }, meta.join(' · ') || 'Adventurer')),
            v.arcId ? h('span', { class: 'mt-tag mt-tag--gold', title: v.arc || '' }, v.arcId === 'Sandbox' ? 'Sandbox' : 'Arc ' + v.arcId) : null),
        date.raw || v.location ? h('div', { class: 'mt-where' },
            date.raw ? h('div', { class: 'mt-where__row' }, icon('calendar', 13), h('span', { class: 'mt-where__main' }, [date.day, date.year].filter(Boolean).join(', ') || date.raw), date.time ? h('span', { class: 'mt-where__time' }, date.time + (date.part ? ' · ' + date.part : '')) : null) : null,
            v.location ? h('div', { class: 'mt-where__row' }, icon('pin', 13), h('span', { class: 'mt-where__main' }, v.locationTrail.join(' › '))) : null) : null,
        h('div', { class: 'mt-stats' },
            statRow('drop', 'Mana', v.mana.capacity || 'Unknown', segBar(Math.max(0, v.mana.level), 4, 'mana'),
                v.mana.reserve || v.mana.status ? 'Reserve: ' + (v.mana.reserve || v.mana.status) : null),
            statRow('heart', 'Health', healthText, null, v.seriousInjuries || (v.injuries.length ? v.injuries.join('; ') : v.condition && !/^stable$/i.test(v.condition) ? v.condition : null), hurt === 'serious' ? 'danger' : hurt === 'hurt' ? 'warn' : ''),
            v.touki ? statRow('aura', 'Touki', v.toukiState, null, v.touki !== v.toukiState ? v.touki : null) : null,
            v.dreamLink ? statRow('moon', 'Dream Link', v.dreamLink, null, null) : null));
}
function statRow(ic, label, value, extra, sub, tone = '') {
    return h('div', { class: 'mt-stat' + (tone ? ' is-' + tone : '') },
        icon(ic, 13, 'mt-stat__ic'), h('span', { class: 'mt-stat__label' }, label),
        h('span', { class: 'mt-stat__value' }, value), extra,
        sub ? h('div', { class: 'mt-stat__sub' }, sub) : null);
}
function segBar(on, total, tone) {
    return h('span', { class: 'mt-seg mt-seg--' + tone, 'aria-hidden': 'true' }, ...Array.from({ length: total }, (_, i) => h('i', { class: i < on ? 'is-on' : '' })));
}

/* ---------- foldable section ---------- */

function section(id, title, opts, ...body) {
    const s = settings(); s.folded ??= {};
    const folded = !!s.folded[id];
    return h('section', { class: 'mt-sec' + (folded ? ' is-folded' : '') },
        h('button', { type: 'button', class: 'mt-sec__head', 'aria-expanded': String(!folded), onclick: () => { s.folded[id] = !folded; saveSettings(); render(); } },
            h('span', { class: 'mt-sec__title' }, title), h('span', { class: 'mt-sec__aside' }, opts?.aside || ''), icon(folded ? 'expand' : 'collapse', 13, 'mt-sec__chev')),
        folded ? null : h('div', { class: 'mt-sec__body' }, ...body));
}

/* ---------- the one main sheet ---------- */

// The card's own schools get their colour and icon; anything else (a school invented in the campaign) gets a steady colour from its name.
const canonKey = name => Object.keys(MT.SCHOOLS).find(k => k.toLowerCase() === String(name).toLowerCase().replace(/\s+(magic|school)$/i, ''));
function schoolIcon(name) { const k = canonKey(name); return (k && ELEMENT_IC[k]) || (k ? 'gravity' : 'spark'); }
function famOf(row) { const k = canonKey(row.name); return k ? MT.SCHOOLS[k] : hueClass(row.name); }
function hueClass(name) { return 'h' + (Math.abs(parseInt(MT.hash(name), 36)) % 6); }

function sheetView(v, part = 'all') {
    const out = h('div', { class: 'mt-sheet' });
    const top = part !== 'bottom', bottom = part !== 'top';

    // Magic: every school the story names, plus schools implied by known spells.
    const book = v.book;
    if (top) out.append(section('magic', 'Magic', { aside: book.length ? book.length + (book.length === 1 ? ' school' : ' schools') + (v.spells.length ? ' · ' + v.spells.length + ' spells' : '') : null },
        book.length ? h('div', { class: 'mt-schools' }, ...book.map(row => {
            const fam = famOf(row);
            return h('div', { class: 'mt-school mt-fam--' + fam },
                h('div', { class: 'mt-school__top' },
                    icon(schoolIcon(row.name), 14, 'mt-school__ic'),
                    h('span', { class: 'mt-school__name' }, row.name),
                    row.voiceless ? h('span', { class: 'mt-mini-tag', title: 'Can cast without an incantation' }, 'voiceless') : null,
                    h('span', { class: 'mt-school__rank' + (row.rank < 0 ? ' is-unknown' : '') }, row.rank >= 0 ? row.rankName : 'rank not stated')),
                row.rank >= 0 ? rankBar(row.rank, MT.MAGIC_RANKS) : null,
                row.spells.length ? h('div', { class: 'mt-spells' }, ...row.spells.map(sp => h('span', { class: 'mt-spell', title: [sp.rank >= 0 ? MT.MAGIC_RANKS[sp.rank] : '', sp.voiceless ? 'voiceless' : '', sp.notes].filter(Boolean).join(' · ') || null }, sp.name, sp.voiceless ? h('small', {}, ' ✦') : null))) : null,
                row.notes ? h('div', { class: 'mt-school__notes' }, row.notes) : null);
        })) : h('div', { class: 'mt-muted' }, 'No magic learned yet.'),
        !v.sheetSeen && settings().askSheet ? h('div', { class: 'mt-muted mt-hint' }, 'Your spell list appears after the next story reply.') : null));

    // Sword styles and other skills.
    const arts = [...v.sword.map(sw => h('div', { class: 'mt-school mt-fam--sword' },
        h('div', { class: 'mt-school__top' }, icon('sword', 14, 'mt-school__ic'), h('span', { class: 'mt-school__name' }, sw.name), h('span', { class: 'mt-school__rank' + (sw.rank < 0 ? ' is-unknown' : '') }, sw.rank >= 0 ? sw.rankName : 'rank not stated')),
        sw.rank >= 0 ? rankBar(sw.rank, MT.SWORD_RANKS) : null))];
    const gifts = [...v.gifts, ...v.skills.map(x => ['Skill', x])];
    if (top && (arts.length || gifts.length)) out.append(section('arts', 'Sword styles and gifts', {}, ...arts, gifts.length ? h('dl', { class: 'mt-kvs' }, ...gifts.map(([k, val]) => kv(k, val))) : null));

    // Inventory: purse line, then one list.
    const bag = [...v.equipment, ...v.named.map(i => ({ ...i, treasure: true })), ...v.items, ...v.property.map(i => ({ ...i, treasure: true, property: true }))];
    if (bottom) out.append(section('items', 'Inventory', { aside: bag.length ? bag.length + ' items' : null },
        v.money.length ? h('div', { class: 'mt-purse' }, ...v.money.map(m => h('span', { class: 'mt-coin mt-coin--' + coinTone(m) }, h('i', { 'aria-hidden': 'true' }), h('b', {}, m.qty != null ? String(m.qty) : (/(\d[\d,]*)/.exec(m.name)?.[1] || '?')), ' ' + m.name.replace(/^\s*\d[\d,]*\s*/, '')))) : h('div', { class: 'mt-muted' }, 'No money recorded.'),
        bag.length ? h('ul', { class: 'mt-items' }, ...bag.map(it => {
            const eq = /equipped|worn|wielded/i.test(it.note);
            const note = it.note.replace(/^(equipped|worn|wielded)$/i, '');
            return h('li', { class: 'mt-item' + (it.treasure ? ' is-treasure' : '') },
                icon(it.property ? 'home' : itemIcon(it), 14, 'mt-item__ic'),
                h('span', { class: 'mt-item__name' }, it.name, note ? h('small', {}, ' · ' + note) : null),
                eq ? h('span', { class: 'mt-mini-tag' }, 'equipped') : null,
                it.qty != null ? h('span', { class: 'mt-item__qty' }, '×' + it.qty) : null);
        })) : null,
        !v.sheetSeen && !v.equipment.length ? h('div', { class: 'mt-muted mt-hint' }, settings().askSheet ? 'Everyday gear and supplies appear after the next story reply.' : 'Only gold, property and named treasures are shown.') : null));

    // People here.
    if (bottom) out.append(section('people', 'With you', { aside: v.npcs.length ? String(v.npcs.length) : null },
        v.npcs.length || v.party.length ? h('div', { class: 'mt-people' },
            ...v.npcs.map(p => person(p, 'is-present')), ...v.party.filter(p => !v.npcs.some(n => n.name === p.name)).map(p => person({ ...p, note: p.note || 'party' }))) : h('div', { class: 'mt-muted' }, 'Nobody else is in this scene.')));

    // Goals.
    const goals = [...v.goals, ...v.paths];
    if (bottom && goals.length) out.append(section('goals', 'Goals', {}, h('ul', { class: 'mt-goals' }, ...goals.map(g => h('li', {}, g)))));
    return out;
}
function rankBar(rank, ranks) {
    return h('div', { class: 'mt-rank', role: 'img', 'aria-label': ranks[rank] }, ...ranks.map((r, i) => h('i', { class: i <= rank ? 'is-on' : '', title: r })));
}

const ITEM_IC = [[/staff|wand|rod|cane/i, 'staff'], [/sword|blade|dagger|knife|katana|axe|spear|bow/i, 'sword'], [/cloak|robe|coat|armou?r|mail|tunic|boots|gloves|hat|clothes|dress/i, 'cloak'],
    [/potion|salve|flask|elixir|vial|antidote|medicine|tonic/i, 'flask'], [/bread|ration|food|meat|jerky|apple|fruit|cheese|water ?skin|meal/i, 'bread'],
    [/book|tome|textbook|scroll|map|letter|journal|manual/i, 'book'], [/ring|amulet|pendant|necklace|charm|bracelet|earring|brooch/i, 'ring'], [/stone|crystal|gem|ore|core/i, 'gem']];
function itemIcon(it) { for (const [re, ic] of ITEM_IC) if (re.test(it.name + ' ' + it.note)) return ic; return 'pack'; }
function coinTone(m) { const t = m.name + ' ' + m.note; return /gold/i.test(t) ? 'gold' : /silver/i.test(t) ? 'silver' : /copper|bronze/i.test(t) ? 'copper' : 'other'; }
function person(p, cls = '') { return h('div', { class: 'mt-person ' + cls }, h('span', { class: 'mt-person__av', 'aria-hidden': 'true' }, initials(p.name)), h('span', { class: 'mt-person__name' }, p.name), p.note ? h('span', { class: 'mt-person__note' }, p.note) : null); }
function initials(n) { return n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase(); }


/* ---------- layout helpers ---------- */

function pageSwitch() {
    const cur = ui.page === 2 ? 2 : 1;
    const opt = (n, label) => h('button', { type: 'button', class: 'mt-pages__opt' + (cur === n ? ' is-on' : ''), 'aria-pressed': String(cur === n), onclick: () => { ui.page = n; render(); } }, label);
    return h('div', { class: 'mt-pages', role: 'group', 'aria-label': 'Page' }, opt(1, 'Abilities'), opt(2, 'Bag, people and journal'));
}
/** The slim always-visible bar (layout "bar", collapsed). Click to open the full sheet. */
function hudBar(v, s) {
    const hurt = v.seriousInjuries ? 'serious' : v.injuries.length ? 'hurt' : 'ok';
    const top = v.book[0];
    return h('button', { type: 'button', class: 'mt-bar', 'data-drag': '', title: 'Open the full sheet', onclick: () => { s.collapsed = false; saveSettings(); render(); } },
        sigil('xs'),
        h('span', { class: 'mt-bar__name' }, v.name),
        h('span', { class: 'mt-bar__item' }, icon('drop', 12), segBar(Math.max(0, v.mana.level), 4, 'mana')),
        h('span', { class: 'mt-bar__item is-' + hurt }, icon('heart', 12), hurt === 'serious' ? 'Hurt' : hurt === 'hurt' ? 'Injured' : 'OK'),
        top ? h('span', { class: 'mt-bar__item' }, icon(schoolIcon(top.name), 12), top.rank >= 0 ? top.name + ' ' + top.rankName : top.name) : null,
        v.location ? h('span', { class: 'mt-bar__item mt-bar__place' }, icon('pin', 12), v.locationTrail[v.locationTrail.length - 1]) : null,
        icon('expand', 14, 'mt-bar__chev'));
}

/* ---------- the second page: journal ---------- */

const KIND_IC = { rankup: 'spark', magic: 'magic', spell: 'magic', sword: 'sword', gain: 'items', loss: 'items', hurt: 'heart', arc: 'scroll', dream: 'moon' };
function journalView(v) {
    const out = h('div', { class: 'mt-sheet' });
    // Changes grouped by the reply they came from, newest first; only the latest few groups unless asked.
    const groups = [];
    for (const c of v.changes) { const g = groups[groups.length - 1]; if (g && g.at === c.at) g.items.push(c); else groups.push({ at: c.at, date: c.date, items: [c], open: !!(ui.openGroups || {})[c.at] }); }
    groups.reverse();
    ui.chronLimit ??= 6;
    const shown = groups.slice(0, ui.chronLimit);
    out.append(section('j-chron', 'Chronicle', { aside: v.changes.length ? v.changes.length + ' changes' : null },
        groups.length ? h('ol', { class: 'mt-chron' }, ...shown.map(g => h('li', { class: 'mt-chron__group' },
            h('div', { class: 'mt-chron__date' }, MT.parseDate(g.date).day || 'Earlier'),
            h('ul', { class: 'mt-changes' }, ...g.items.slice(0, g.open ? 99 : 4).map(c => h('li', { class: 'mt-change mt-change--' + c.kind }, icon(KIND_IC[c.kind] || 'spark', 12, 'mt-change__ic'), h('span', { class: 'mt-change__text' }, c.text))),
                g.items.length > 4 && !g.open ? h('li', {}, h('button', { type: 'button', class: 'mt-link', onclick: () => { ui.openGroups = { ...(ui.openGroups || {}), [g.at]: true }; render(); } }, '+ ' + (g.items.length - 4) + ' more')) : null))))
            : h('div', { class: 'mt-muted' }, 'Nothing has changed yet. Rank-ups, new spells, items and injuries appear here.'),
        groups.length > shown.length ? h('button', { type: 'button', class: 'mt-link', onclick: () => { ui.chronLimit += 10; render(); } }, 'Show older (' + (groups.length - shown.length) + ' more replies)') : null));
    if (v.bonds.length) out.append(section('j-bonds', 'Bonds', {}, h('div', { class: 'mt-people' }, ...v.bonds.map(p => person(p)))));
    const standing = [...v.social, ...(v.languages.length ? [['Languages', v.languages.join(', ')]] : []), ...(v.literacy ? [['Literacy', v.literacy]] : [])];
    if (standing.length) out.append(section('j-standing', 'Standing and languages', {}, h('dl', { class: 'mt-kvs' }, ...standing.map(([k, val]) => kv(k, val)))));
    const camp = [['Current arc', v.arc], ['Memory', v.memory], ['Canon', v.canon], ...v.changesField.map(c => ['Change', c]), ...Object.entries(v.modes)].filter(x => x[1]);
    if (camp.length) out.append(section('j-camp', 'Campaign', {}, h('dl', { class: 'mt-kvs' }, ...camp.map(([k, val]) => kv(k, val)))));
    const extra = Object.entries(v.extra).filter(([k]) => !/^schema|system revision|mt-control/i.test(k));
    if (extra.length) out.append(section('j-extra', 'Other panel lines', {}, h('dl', { class: 'mt-kvs' }, ...extra.map(([k, val]) => kv(k, val)))));
    return out;
}

/* =====================================================================
   Settings
   ===================================================================== */

function settingsView(s) {
    const set = (k) => (val) => { s[k] = val; saveSettings(); pushPrompt(); syncDrawer(); render(); };
    const range = h('input', { type: 'range', class: 'mt-range', min: '0.7', max: '1', step: '0.01', value: String(s.opacity), 'aria-label': 'Panel opacity',
        oninput: e => { s.opacity = +e.target.value; root.style.setProperty('--mt-alpha', s.opacity); }, onchange: () => saveSettings() });
    return h('div', { class: 'mt-content' }, h('div', { class: 'mt-stack' },
        card('What the story writes', { ic: 'scroll' },
            toggle(s.askSheet, set('askSheet'), 'Ask the story for the full sheet', 'Adds a short hidden note so each reply also lists gear, supplies, coins, spells, languages and goals. Invisible in chat.'),
            toggle(s.shareMemory, set('shareMemory'), 'Remind the story of the last sheet', 'Helps the bot carry items and spells forward. A few dozen tokens.'),
            toggle(s.onlyMushoku, set('onlyMushoku'), 'Only for Mushoku chats', 'Stays hidden and silent with other characters.')),
        card('Layout', { ic: 'overview' },
            h('div', { class: 'mt-pages' }, ...[['sheet', 'One page'], ['pages', 'Two pages'], ['bar', 'Slim bar']].map(([k, label]) =>
                h('button', { type: 'button', class: 'mt-pages__opt' + (s.layout === k ? ' is-on' : ''), 'aria-pressed': String(s.layout === k), onclick: () => { s.layout = k; if (k === 'bar') s.collapsed = true; saveSettings(); render(); } }, label))),
            h('div', { class: 'mt-switch__hint' }, s.layout === 'bar' ? 'A slim bar that opens into the full sheet when clicked.' : s.layout === 'pages' ? 'Abilities on one page; bag, people and journal on the other.' : 'Everything on one scrolling page, journal behind a button.')),
        card('Display', { ic: 'overview' },
            toggle(s.toasts, set('toasts'), 'Pop-ups for rank-ups and new items'),
            h('label', { class: 'mt-field' }, h('span', { class: 'mt-switch__label' }, 'Panel opacity'), range)),
        card('Data', { ic: 'refresh' },
            h('p', { class: 'mt-muted' }, 'Everything is read from the chat, so swipes and deleted messages are always reflected. Nothing here can be edited by hand.'),
            h('div', { class: 'mt-row' },
                btn('Re-read chat', () => { refresh({ force: true }); queueToast('Re-read ' + ui.state.panels + ' panels.'); render(); }, { ic: 'refresh' }),
                btn('Reset position', () => { s.pos = { x: null, y: null }; saveSettings(); render(); })))));
}

let drawerEls = null;
function mountDrawer() {
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host || document.getElementById('mt-settings')) return;
    const s = settings();
    const i = h('input', { type: 'checkbox' }); i.checked = !!s.enabled;
    i.addEventListener('change', () => { s.enabled = i.checked; saveSettings(); pushPrompt(); render(); });
    drawerEls = { enabled: i };
    host.append(h('div', { id: 'mt-settings', class: 'inline-drawer' },
        h('div', { class: 'inline-drawer-toggle inline-drawer-header' }, h('b', {}, 'Mushoku Tensei Tracker'), h('div', { class: 'inline-drawer-icon fa-solid fa-circle-chevron-down down' })),
        h('div', { class: 'inline-drawer-content' }, h('label', { class: 'checkbox_label' }, i, h('span', {}, 'Enabled')),
            h('div', { class: 'flex-container' },
                h('div', { class: 'menu_button', onclick: () => { s.open = true; s.collapsed = false; saveSettings(); render(); } }, 'Show panel'),
                h('div', { class: 'menu_button', onclick: () => { s.pos = { x: null, y: null }; s.open = true; saveSettings(); render(); } }, 'Reset position')),
            h('small', {}, 'Other options are in the panel, under the sliders icon.'))));
}
function syncDrawer() { if (drawerEls) drawerEls.enabled.checked = !!settings().enabled; }

/* =====================================================================
   Hide the MT-SHEET block in chat if a host ever shows it as text
   ===================================================================== */

function hideSheetText() {
    for (const el of document.querySelectorAll('#chat .mes_text')) {
        if (!el.textContent.includes('MT-SHEET')) continue;
        let hiding = false;
        for (const node of [...el.children]) {
            const t = node.textContent || '';
            if (!hiding && t.includes('MT-SHEET')) hiding = true;
            if (hiding) { node.style.display = 'none'; if (t.includes('-->')) hiding = false; }
        }
    }
}

/* =====================================================================
   Dragging (header, desktop only)
   ===================================================================== */

function makeDraggable() {
    let sx, sy, ox, oy, dragging = false;
    const down = e => {
        if (window.innerWidth <= 640) return;
        if (!e.target.closest('[data-drag]') || e.target.closest('button')) return;
        const p = e.touches ? e.touches[0] : e;
        dragging = true; sx = p.clientX; sy = p.clientY;
        const r = root.getBoundingClientRect(); ox = r.left; oy = r.top;
        root.classList.add('is-dragging'); e.preventDefault();
    };
    const move = e => {
        if (!dragging) return;
        const p = e.touches ? e.touches[0] : e;
        root.style.left = Math.max(8, Math.min(window.innerWidth - 120, ox + p.clientX - sx)) + 'px';
        root.style.top = Math.max(8, Math.min(window.innerHeight - 60, oy + p.clientY - sy)) + 'px';
        root.style.right = 'auto';
    };
    const up = () => {
        if (!dragging) return; dragging = false; root.classList.remove('is-dragging');
        const r = root.getBoundingClientRect(); settings().pos = { x: Math.round(r.left), y: Math.round(r.top) }; saveSettings();
    };
    root.addEventListener('mousedown', down); root.addEventListener('touchstart', down, { passive: false });
    window.addEventListener('mousemove', move); window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('mouseup', up); window.addEventListener('touchend', up);
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 120); });
}

/* =====================================================================
   Boot
   ===================================================================== */

function onChange() { refresh(); render(); setTimeout(hideSheetText, 0); }
function onChatChanged() { ui.view = 'main'; ui.lastKey = ''; ui.journalSeen = null; refresh({ force: true }); render(); setTimeout(hideSheetText, 50); }

function init() {
    if (document.getElementById('mt-tracker')) return;
    root = h('aside', { id: 'mt-tracker', class: 'mt-app', 'aria-label': 'Mushoku Tensei Tracker' });
    launcher = h('button', { type: 'button', id: 'mt-launcher', class: 'mt-launcher', onclick: () => { const s = settings(); s.open = true; saveSettings(); render(); } });
    document.body.append(root, launcher);
    makeDraggable();
    mountDrawer();
    const c = ST(), ev = c.eventTypes || c.event_types || {};
    const on = (name, fn) => { if (ev[name]) c.eventSource.on(ev[name], fn); };
    on('CHAT_CHANGED', onChatChanged);
    for (const e of ['MESSAGE_RECEIVED', 'MESSAGE_EDITED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED', 'MESSAGE_UPDATED', 'GENERATION_ENDED']) on(e, onChange);
    on('CHARACTER_MESSAGE_RENDERED', () => setTimeout(hideSheetText, 0));
    on('MORE_MESSAGES_LOADED', () => setTimeout(hideSheetText, 0));
    onChatChanged();
}

if (globalThis.SillyTavern && typeof document !== 'undefined') {
    let done = false;
    const go = () => { if (done) return; done = true; try { init(); } catch (e) { console.error('[MT Tracker]', e); } };
    const c = ST(), ev = c.eventTypes || c.event_types || {};
    if (ev.APP_READY) c.eventSource.on(ev.APP_READY, go);
    if (document.readyState !== 'loading') setTimeout(go, 0); else document.addEventListener('DOMContentLoaded', go);
}
