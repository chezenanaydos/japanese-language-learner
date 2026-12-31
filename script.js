// =============================================
//  PREFERENCES, SOUND & ACCOUNT MENU
// =============================================

// The small script in each page's <head> applies the saved mode before the first paint.
const PREFS_KEY = 'hirakata-prefs-v1';
const prefs = { mode: 'light', volume: 60, muted: false, romaji: true, motion: false };
const darkDevice = window.matchMedia('(prefers-color-scheme: dark)');

function loadPrefs() {
    try {
        const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {};
        if (['light', 'dark', 'auto'].includes(saved.mode)) prefs.mode = saved.mode;
        if (Number.isFinite(saved.volume)) prefs.volume = Math.min(100, Math.max(0, saved.volume));
        ['muted', 'romaji', 'motion'].forEach(key => { if (typeof saved[key] === 'boolean') prefs[key] = saved[key]; });
    } catch (e) { /* storage unavailable */ }
}

function applyPrefs() {
    const root = document.documentElement;
    root.dataset.theme = prefs.mode === 'dark' || (prefs.mode === 'auto' && darkDevice.matches) ? 'dark' : 'light';
    root.dataset.romaji = prefs.romaji ? 'on' : 'off';
    root.dataset.motion = prefs.motion ? 'reduced' : 'full';
}

function savePrefs() {
    applyPrefs();
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* storage unavailable */ }
}

// Short tones made in the browser: [frequency in Hz, start, length] in seconds.
const SOUNDS = {
    key:     { type: 'sine', gain: 0.10, notes: [[620, 0, 0.04]] },
    wrong:   { type: 'triangle', gain: 0.22, notes: [[196, 0, 0.12]] },
    correct: { type: 'sine', gain: 0.22, notes: [[660, 0, 0.09], [880, 0.07, 0.14]] },
    undo:    { type: 'sine', gain: 0.16, notes: [[520, 0, 0.09], [392, 0.07, 0.12]] },
    finish:  { type: 'sine', gain: 0.24, notes: [[523, 0, 0.16], [659, 0.12, 0.16], [784, 0.24, 0.32]] }
};
let audioCtx = null;

function playSound(name) {
    const sound = SOUNDS[name];
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!sound || !Ctx || prefs.muted || !prefs.volume) return;
    try {
        audioCtx = audioCtx || new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const peak = Math.max(0.0002, sound.gain * prefs.volume / 100);
        sound.notes.forEach(([freq, start, length]) => {
            const at = audioCtx.currentTime + start;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = sound.type;
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.0001, at);
            gain.gain.exponentialRampToValueAtTime(peak, at + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
            osc.connect(gain).connect(audioCtx.destination);
            osc.start(at);
            osc.stop(at + length + 0.02);
        });
    } catch (e) { /* no sound device */ }
}

function initAccountMenu() {
    const box = document.getElementById('account');
    const button = document.getElementById('account-btn');
    const menu = document.getElementById('account-menu');
    if (!box || !button || !menu) return;
    const byId = id => document.getElementById(id);
    const range = byId('volume-range');
    const mute = byId('volume-mute');

    const sync = () => {
        const silent = prefs.muted || !prefs.volume;
        range.value = prefs.muted ? 0 : prefs.volume;
        byId('volume-value').textContent = silent ? 'Off' : `${prefs.volume}%`;
        range.setAttribute('aria-valuetext', silent ? 'Off' : `${prefs.volume}%`);
        mute.setAttribute('aria-pressed', String(silent));
        mute.firstElementChild.className = `bx ${silent ? 'bx-volume-mute' : prefs.volume < 50 ? 'bx-volume-low' : 'bx-volume-full'}`;
        menu.querySelectorAll('.mode-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === prefs.mode)));
        byId('set-romaji').checked = prefs.romaji;
        byId('set-motion').checked = prefs.motion;
    };
    const learnedTotal = () => grammarLearned.size + vocabLearned.words.size + vocabLearned.phrases.size + kanjiLearned.size + learnDoneTotal();
    const showConfirm = show => {
        byId('reset-confirm').hidden = !show;
        byId('reset-open').hidden = show;
    };
    const setOpen = (open, refocus = false) => {
        menu.hidden = !open;
        button.setAttribute('aria-expanded', String(open));
        if (open) {
            showConfirm(false);
            byId('reset-note').textContent = '';
            sync();
        } else if (refocus) {
            button.focus();
        }
    };

    button.addEventListener('click', () => setOpen(menu.hidden));
    document.addEventListener('pointerdown', ev => {
        if (!menu.hidden && !box.contains(ev.target)) setOpen(false);
    });
    document.addEventListener('keydown', ev => {
        if (ev.key === 'Escape' && !menu.hidden) setOpen(false, true);
    });
    box.addEventListener('focusout', ev => {
        if (ev.relatedTarget && !box.contains(ev.relatedTarget)) setOpen(false);
    });

    range.addEventListener('input', () => {
        prefs.volume = Number(range.value);
        prefs.muted = false;
        savePrefs();
        sync();
    });
    range.addEventListener('change', () => playSound('correct'));
    mute.addEventListener('click', () => {
        if (prefs.muted || !prefs.volume) {
            prefs.muted = false;
            if (!prefs.volume) prefs.volume = 60;
        } else {
            prefs.muted = true;
        }
        savePrefs();
        sync();
        playSound('correct');
    });
    menu.querySelectorAll('.mode-btn').forEach(b => b.addEventListener('click', () => {
        prefs.mode = b.dataset.mode;
        savePrefs();
        sync();
    }));
    byId('set-romaji').addEventListener('change', ev => { prefs.romaji = ev.target.checked; savePrefs(); });
    byId('set-motion').addEventListener('change', ev => { prefs.motion = ev.target.checked; savePrefs(); });
    darkDevice.addEventListener('change', applyPrefs);

    byId('reset-open').addEventListener('click', () => {
        const total = learnedTotal();
        if (!total) {
            byId('reset-note').textContent = 'Nothing to reset yet.';
            return;
        }
        byId('reset-note').textContent = '';
        byId('reset-text').textContent = `Clear ${total} learned ${total === 1 ? 'item' : 'items'}, including finished levels? You cannot undo this.`;
        showConfirm(true);
        byId('reset-no').focus();
    });
    byId('reset-no').addEventListener('click', () => {
        showConfirm(false);
        byId('reset-open').focus();
    });
    byId('reset-yes').addEventListener('click', () => {
        vocabLearned.words.clear();
        vocabLearned.phrases.clear();
        kanjiLearned.clear();
        grammarLearned.clear();
        saveGrammarLearned();
        saveVocabLearned();
        saveKanjiLearned();
        learnProgress = {};
        saveLearnProgress();
        initLearnPage();
        renderVocab();
        renderKanjiPage();
        renderGrammarPage();
        showConfirm(false);
        byId('reset-note').textContent = 'Done. Everything is cleared.';
        byId('reset-open').focus();
    });
    sync();
}

loadPrefs();
applyPrefs();

// =============================================
//  PAGE SWITCHER
// =============================================

let menuSlide = null;

/** Slides the menu's left edge from its old width to the new one. The right edge stays put. */
function slideMenu(from) {
    const bar = document.getElementById('sidebar');
    const logo = bar.querySelector('.sidebar-logo');
    const to = bar.getBoundingClientRect().width;
    const calm = document.documentElement.dataset.motion === 'reduced'
        || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm || Math.abs(to - from) < 2) return;

    const home = document.getElementById('page-home').classList.contains('active');
    const timing = { duration: 450, easing: 'cubic-bezier(0.3, 0, 0.15, 1)' };
    bar.classList.add('is-sliding');
    const slide = bar.animate([{ width: from + 'px' }, { width: to + 'px' }], timing);
    const wasHome = bar.dataset.logo !== 'off';
    const fade = logo.animate(
        home ? [{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }]
            : [{ opacity: wasHome ? 1 : 0 }, { opacity: 0, offset: 0.3 }, { opacity: 0 }],
        { duration: timing.duration });
    menuSlide = { stop() { slide.cancel(); fade.cancel(); bar.classList.remove('is-sliding'); menuSlide = null; } };
    slide.onfinish = menuSlide.stop;
}

function showPage(pageId, linkEl) {
    const bar = document.getElementById('sidebar');
    const barWidth = bar.getBoundingClientRect().width;
    bar.dataset.logo = document.getElementById('page-home').classList.contains('active') ? 'on' : 'off';
    if (menuSlide) menuSlide.stop();

    // Kanji is a tab of Vocabulary
    if (pageId === 'kanji') {
        showVocabTab('kanji');
        pageId = 'vocab';
        linkEl = document.getElementById('nav-vocabulary');
    }
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const target = document.getElementById('page-' + pageId);
    if (target) target.classList.add('active');
    window.scrollTo(0, 0);      // every page opens at its title

    document.querySelectorAll('.nav-link:not(.disabled)').forEach(l => l.classList.remove('active'));
    if (linkEl) linkEl.classList.add('active');

    // Reset letter panel when navigating away
    if (pageId !== 'letters') closePanel(true);
    else requestAnimationFrame(updateLetterPeeks);

    // Focus typing input when opening Typing Test
    if (pageId === 'typing') {
        const ttInput = document.getElementById('typing-input');
        if (ttInput) setTimeout(() => ttInput.focus(), 40);
    }

    slideMenu(barWidth);
}

const VOCAB_TAB_KEY = 'hirakata-vocab-tab';

/** Switches Vocabulary between "words" (with phrases), "kanji" and "grammar". */
function showVocabTab(name) {
    const tab = ['kanji', 'grammar'].includes(name) ? name : 'words';
    document.querySelectorAll('.vocab-tab').forEach(btn => {
        const on = btn.dataset.tab === tab;
        btn.setAttribute('aria-selected', String(on));
        btn.tabIndex = on ? 0 : -1;
        document.getElementById('vocab-panel-' + btn.dataset.tab).hidden = !on;
    });
    try { localStorage.setItem(VOCAB_TAB_KEY, tab); } catch (e) { /* storage unavailable */ }
}

function initVocabTabs() {
    const tabs = [...document.querySelectorAll('.vocab-tab')];
    tabs.forEach((btn, i) => {
        btn.addEventListener('click', () => showVocabTab(btn.dataset.tab));
        btn.addEventListener('keydown', ev => {
            if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
            const next = tabs[(i + (ev.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
            showVocabTab(next.dataset.tab);
            next.focus();
        });
    });
    try { showVocabTab(localStorage.getItem(VOCAB_TAB_KEY)); } catch (e) { /* storage unavailable */ }
}

// =============================================
//  LEARN PAGE — THE PANDA'S TRIP
// =============================================
// Three looks: Japan (chapters) → the islands (units) → one island (levels).
// The scenery is a picture in learn/; buttons, signs and progress sit on top,
// placed in the picture's own coordinates. Each look is one full-screen map:
// drag to move, scroll or pinch to zoom.

// Preview: true opens every chapter and level so they can be looked at.
// Set it to false before publishing. Saved progress is not changed by it.
const LEARN_PREVIEW = true;

const LEARN_CHAPTERS = [
    { id: 'islands', title: 'The Islands', note: 'Learn to read, one island at a time', open: true,
        spot: [407, 943.5], tag: [500, 922, 'l'], line: 'M421 951L520 958' },
    { id: 'kyushu', title: 'The Struggle', note: 'First conversations in Kyushu',
        spot: [506.7, 718.4], tag: [374, 699, 'r'], line: 'M506.700 718.400L368 724' },
    { id: 'fukuoka', title: 'The Airport', note: 'Fukuoka',
        spot: [501.4, 627.7], tag: [374, 557, 'r'], line: 'M501.400 627.700L368 582' },
    { id: 'osaka', title: 'The Landing', note: 'Osaka',
        spot: [695.4, 577.4], tag: [690, 702, 'l'], line: 'M695.400 577.400L738 712' }
];

// Each island gets its own scenery picture. To open another one, give it
// `levels` and a `map`, like Yonaguni.
const LEARN_UNITS = [
    {
        id: 'yonaguni', name: 'Yonaguni', jp: '与那国島', stamp: '与', topic: 'Hiragana, first half', next: 'Ishigaki',
        spot: [180, 806], tag: [70, 872, 'l'],
        levels: [
            { glyph: 'あ', name: 'A-row', row: 0 },
            { glyph: 'か', name: 'Ka-row', row: 1 },
            { glyph: 'さ', name: 'Sa-row', row: 2 },
            { glyph: 'た', name: 'Ta-row', row: 3 },
            { glyph: 'な', name: 'Na-row', row: 4 },
            { glyph: '★', name: 'Master level', hint: 'Read the bottle note',
                note: { jp: 'きたに いけ', romaji: 'kita ni ike', en: 'Go north.' } }
        ],
        map: {
            art: 'yonaguni', box: [-1200, -900, 4200, 2960], view: [0, 0, 1780, 1160], fit: [60, 40, 1700, 1090], door: [70, 719, 0.13],
            road: ['M240 965C280 949 365 902 450 880', 'C536 858 612 886 690 850', 'C768 814 799 753 860 690', 'C921 627 940 558 1010 520', 'C1080 482 1162 522 1230 490', 'C1298 458 1317 406 1370 350', 'C1423 294 1483 224 1510 195'],
            stops: [[450, 880], [690, 850], [860, 690], [1010, 520], [1230, 490], [1370, 350]],
            end: { panda: [1424, 196], sign: [1668, 196] }
        }
    },
    { id: 'ishigaki', name: 'Ishigaki', jp: '石垣島', stamp: '石', spot: [432, 704], tag: [380, 586, 'r'] },
    { id: 'miyako', name: 'Miyako', jp: '宮古島', stamp: '宮', spot: [640, 820], tag: [548, 888, 'l'] },
    { id: 'okinawa', name: 'Okinawa', jp: '沖縄', stamp: '沖', spot: [868, 566], tag: [926, 600, 'l'] },
    { id: 'amami', name: 'Amami', jp: '奄美大島', stamp: '奄', spot: [1030, 330], tag: [1050, 378, 'l'] },
    { id: 'yakushima', name: 'Yakushima', jp: '屋久島', stamp: '屋', spot: [846, 176], tag: [738, 84, 'r'] }
];

// box: what the picture covers. view: the part that carries the buttons. fit: what must be visible when zoomed all the way out.
// door: where the picture sits on the wider map (left, top, scale), so zooming in runs from one into the other.
const LEARN_MAPS = {
    japan: { art: 'japan', box: [-1700, -1100, 4700, 2640], view: [0, 0, 1280, 1070], fit: [130, 22, 970, 1024] },
    islands: { art: 'islands', box: [-640, -1100, 2560, 2540], view: [0, 0, 1280, 1000], fit: [40, 6, 1220, 974], door: [141, 694, 0.42] },
    // Later chapters: scenery and town names only, until they get units
    kyushu: { art: 'kyushu', box: [-1400, -1000, 4100, 3000], view: [0, 0, 1280, 1000], fit: [240, 0, 800, 1000], door: [417.97, 602.86, 0.15], panda: [640, 610],
        towns: [['Fukuoka', '福岡', 556, 166], ['Nagasaki', '長崎', 416, 424], ['Kumamoto', '熊本', 637, 470], ['Kagoshima', '鹿児島', 592, 770], ['Miyazaki', '宮崎', 811, 678], ['Oita', '大分', 856, 276]] },
    fukuoka: { art: 'fukuoka', box: [-1400, -1000, 4100, 3000], view: [0, 0, 1280, 1000], fit: [190, 90, 900, 820], door: [469.22, 599.31, 0.055], panda: [760, 690],
        towns: [['Fukuoka', '福岡', 584, 525], ['Kitakyushu', '北九州', 904, 308], ['Itoshima', '糸島', 432, 575], ['Saga', '佐賀', 501, 800], ['Dazaifu', '太宰府', 661, 610]] },
    osaka: { art: 'osaka', box: [-1400, -1000, 4100, 3000], view: [0, 0, 1280, 1000], fit: [190, 90, 900, 890], door: [661.51, 552.88, 0.05], panda: [720, 720],
        towns: [['Osaka', '大阪', 678, 491], ['Kobe', '神戸', 441, 481], ['Kyoto', '京都', 877, 193], ['Nara', '奈良', 907, 500], ['Wakayama', '和歌山', 434, 917]] }
};
const LEARN_PROGRESS_KEY = 'hirakata-learn-progress';
const LEARN_VIEW_KEY = 'hirakata-learn-view';

let learnView = 'japan';           // 'japan', a chapter id or a unit id
let learnPictures = [];            // kept ready, so a zoom never opens on an empty sea
let learnProgress = {};            // unit id → levels finished

function loadLearnState() {
    try {
        const saved = JSON.parse(localStorage.getItem(LEARN_PROGRESS_KEY)) || {};
        LEARN_UNITS.forEach(unit => {
            const n = Math.floor(Number(saved[unit.id]));
            if (unit.levels && n > 0) learnProgress[unit.id] = Math.min(n, unit.levels.length);
        });
        const view = localStorage.getItem(LEARN_VIEW_KEY);
        if (LEARN_CHAPTERS.some(c => c.id === view && learnChapterOpen(c)) || LEARN_UNITS.some(u => u.id === view && u.levels)) learnView = view;
    } catch (e) { /* storage unavailable */ }
}

function saveLearnProgress() {
    try { localStorage.setItem(LEARN_PROGRESS_KEY, JSON.stringify(learnProgress)); } catch (e) { /* storage unavailable */ }
}

const learnChapterOpen = chapter => chapter.open || LEARN_PREVIEW;
const learnDone = unit => learnProgress[unit.id] || 0;
const learnDoneTotal = () => LEARN_UNITS.reduce((n, unit) => n + learnDone(unit), 0);

/** Places a point of the picture on the stage, in percent. */
function learnAt([vx, vy, vw, vh], x, y) {
    return `left:${((x - vx) / vw * 100).toFixed(2)}%;top:${((y - vy) / vh * 100).toFixed(2)}%`;
}

/** The picture reaches past the buttons on every side, so wide screens see more sea. */
function learnStage(kind, { art, box, view }, lines, inner) {
    return `
        <div class="trip-stage trip-stage--${kind}" id="trip-stage">
            <img class="trip-art" decoding="sync" src="learn/${art}.svg" alt="" width="${box[2]}" height="${box[3]}" draggable="false">
            <div class="trip-signs"><svg class="trip-lines" viewBox="${view.join(' ')}" aria-hidden="true" focusable="false">${lines}</svg>${inner}</div>
        </div>
        <div class="trip-tools" role="group" aria-label="Map view">
            <span class="trip-hint" id="trip-hint" ${learnCam.used ? 'hidden' : ''}>${kind === 'japan' ? '' : 'Drag to move, '}${learnTouch.matches ? 'pinch to zoom' : 'scroll to zoom'}</span>
            <button type="button" data-zoom="in" aria-label="Zoom in"><i class='bx bx-plus' aria-hidden="true"></i></button>
            <button type="button" data-zoom="out" aria-label="Zoom out"><i class='bx bx-minus' aria-hidden="true"></i></button>
            <button type="button" data-zoom="fit" aria-label="Show the whole map"><i class='bx bx-fullscreen' aria-hidden="true"></i></button>
        </div>`;
}

const learnBadge = status => status === 'done' ? `<span class="spot-badge" aria-hidden="true"><i class='bx bx-check'></i></span>`
    : status === 'locked' ? `<span class="spot-badge" aria-hidden="true"><i class='bx bx-lock-keyhole'></i></span>` : '';

const learnBar = (done, total) => `
        <div class="trip-progress">
            <div class="trip-bar" role="progressbar" aria-label="Levels finished" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><span style="width:${done / total * 100}%"></span></div>
            <span>${done} of ${total} levels</span>
        </div>`;

function learnJapanHtml() {
    const unit = LEARN_UNITS[0];
    const done = learnDone(unit);
    const finished = done >= unit.levels.length;
    const { view } = LEARN_MAPS.japan;
    const lines = LEARN_CHAPTERS.map(c => `<path d="${c.line}"/>`).join('');
    const names = [['Hokkaido', '北海道', 978, 172], ['Honshu', '本州', 869, 443], ['Shikoku', '四国', 617, 635], ['Kyushu', '九州', 522, 680]]
        .map(([en, jp, x, y]) => `<span class="trip-place" style="${learnAt(view, x, y)}">${en}<small lang="ja">${jp}</small></span>`).join('');
    const spots = LEARN_CHAPTERS.map((c, i) => {
        const open = learnChapterOpen(c);
        const go = open ? `data-go="${c.id}"` : 'disabled';
        const state = c.open ? 'You are here' : open ? 'Preview' : 'Coming soon';
        const [tx, ty, side] = c.tag;
        return `<span class="chapter-dot${c.open ? ' is-open' : ''}" style="${learnAt(view, ...c.spot)}" aria-hidden="true">${i + 1}</span>
            <button type="button" class="chapter-tag is-${side}${c.open ? ' is-open' : open ? ' is-preview' : ''}" style="${learnAt(view, tx, ty)}" ${go}>
                <span class="chapter-num" aria-hidden="true">${open ? i + 1 : `<i class='bx bx-lock-keyhole'></i>`}</span>
                <span><small>Chapter ${i + 1} · ${state}</small><strong>${c.title}</strong></span>
            </button>`;
    }).join('');
    const panda = `<img class="trip-panda" src="mascot/panda-wave.svg" alt="" style="${learnAt(view, 190, 1012)}">`;
    const button = finished ? `<button type="button" class="trip-btn" data-go="islands">See the islands</button>`
        : `<button type="button" class="trip-btn" data-go="${unit.id}">${done ? `Continue: Level ${done + 1}` : 'Start the trip'}</button>`;
    return `
        <header class="trip-card">
            <span class="trip-kicker">Your journey</span>
            <h1 tabindex="-1">Across Japan</h1>
            <p>Pada washed ashore and forgot his Japanese. Travel up the country and learn it again with him.</p>
            ${learnBar(done, unit.levels.length)}
            ${button}
        </header>
        ${learnStage('japan', LEARN_MAPS.japan, lines, names + panda + spots)}`;
}

function learnIslandsHtml() {
    const { view } = LEARN_MAPS.islands;
    const status = unit => !unit.levels ? 'locked' : learnDone(unit) >= unit.levels.length ? 'done' : 'current';
    const about = unit => unit.levels ? unit.topic : 'Coming soon';
    const spots = LEARN_UNITS.map((unit, i) => {
        const state = status(unit);
        const go = unit.levels ? `data-go="${unit.id}"` : 'disabled';
        const [tx, ty, side] = unit.tag;
        return `<button type="button" class="spot is-${state}" style="${learnAt(view, ...unit.spot)}" ${go} aria-label="Unit ${i + 1}: ${unit.name}, ${about(unit)}${state === 'done' ? ', finished' : ''}">
                <span lang="ja">${unit.stamp}</span>${learnBadge(state)}
            </button>
            <span class="spot-tag is-${side} is-${state}" style="${learnAt(view, tx, ty)}" ${unit.levels ? go : ''} aria-hidden="true">
                <small>Unit ${i + 1}</small><strong>${unit.name} <span lang="ja">${unit.jp}</span></strong><em>${about(unit)}</em>
            </span>`;
    }).join('');
    const stamps = LEARN_UNITS.map(unit => status(unit) === 'done'
        ? `<li class="is-in" lang="ja" aria-label="${unit.name} stamp">${unit.stamp}</li>` : '<li aria-hidden="true"></li>').join('');
    const got = LEARN_UNITS.filter(unit => status(unit) === 'done').length;
    const panda = `<img class="trip-panda" src="mascot/panda-wave.svg" alt="" style="${learnAt(view, 268, 840)}">`;
    const [tag, more, num] = LEARN_PREVIEW ? ['button', ' is-preview" type="button" data-go="kyushu', 2] : ['span', ' is-static', `<i class='bx bx-lock-keyhole'></i>`];
    const chapter2 = `<${tag} class="chapter-tag is-r${more}" style="${learnAt(view, 1250, 60)}"><span class="chapter-num">${num}</span><span><small>Chapter 2</small><strong>The Struggle</strong></span></${tag}>`;
    return `
        <header class="trip-card">
            <button type="button" class="trip-back" data-go="japan"><i class='bx bx-arrow-left' aria-hidden="true"></i>Across Japan</button>
            <span class="trip-kicker">Chapter 1</span>
            <h1 tabindex="-1">The Islands</h1>
            <p>Read your first Japanese, one island at a time.</p>
            <ul class="trip-stamps" aria-label="Island stamps">${stamps}</ul>
            <span class="trip-note">Island stamps: ${got} of ${LEARN_UNITS.length}</span>
        </header>
        ${learnStage('islands', LEARN_MAPS.islands, '', spots + panda + chapter2)}`;
}

/** A later chapter that has no units yet. */
function learnChapterHtml(chapter) {
    const map = LEARN_MAPS[chapter.id], i = LEARN_CHAPTERS.indexOf(chapter), next = LEARN_CHAPTERS[i + 1];
    const towns = map.towns.map(([en, jp, x, y]) => `<span class="trip-place" style="${learnAt(map.view, x, y)}">${en}<small lang="ja">${jp}</small></span>`).join('');
    const panda = `<img class="trip-panda" src="mascot/panda-wave.svg" alt="" style="${learnAt(map.view, ...map.panda)}">`;
    return `
        <header class="trip-card">
            <button type="button" class="trip-back" data-go="japan"><i class='bx bx-arrow-left' aria-hidden="true"></i>Across Japan</button>
            <span class="trip-kicker">Chapter ${i + 1}</span>
            <h1 tabindex="-1">${chapter.title}</h1>
            <p>${chapter.note}</p>
            <span class="trip-note">Preview: units and levels are not made yet.</span>
            ${next ? `<div><button type="button" class="trip-btn" data-go="${next.id}">Next: ${next.title}</button></div>` : ''}
        </header>
        ${learnStage('chapter', map, '', towns + panda)}`;
}

function learnUnitHtml(unit) {
    const { view, stops, end, road } = unit.map;
    const total = unit.levels.length;
    const done = learnDone(unit);
    const finished = done >= total;
    const walked = `<path class="trip-walked" d="${road.slice(0, finished ? undefined : done + 1).join('')}"/>`;
    const spots = unit.levels.map((level, i) => {
        const state = i < done ? 'done' : i === done ? 'current' : LEARN_PREVIEW ? 'open' : 'locked';
        const at = learnAt(view, ...stops[i]);
        const hint = level.hint || DATA.hiragana.rows[level.row].map(k => k.c).join('');
        const open = state === 'locked' ? '' : `data-level="${i}"`;
        const says = state === 'done' ? 'finished' : state === 'current' ? 'up next' : state;
        return `<button type="button" class="spot spot--level is-${state}${level.note ? ' is-master' : ''}" style="${at}" ${open || 'disabled'} aria-label="Level ${i + 1}: ${level.name}, ${says}">
                ${state === 'current' ? `<span class="spot-callout" aria-hidden="true">${done ? 'Next up' : 'Start here'}</span>` : ''}
                <span class="spot-num" aria-hidden="true">${i + 1}</span><span lang="ja">${level.glyph}</span>${learnBadge(state)}
            </button>
            <span class="spot-tag is-under${level.note ? ' is-master' : ''} is-${state}" style="${at}" ${open} aria-hidden="true">
                <small>Level ${i + 1}</small><strong>${level.name}</strong><em${level.hint ? '' : ' lang="ja"'}>${hint}</em>
            </span>`;
    }).join('');
    const [px, py] = finished ? end.panda : [stops[done][0] - (done === total - 1 ? 142 : 128), stops[done][1] - 34];
    const panda = `<img class="trip-panda" src="mascot/panda-${finished ? 'cheer' : 'wave'}.svg" alt="" draggable="false" style="${learnAt(view, px, py)}">`;
    const boat = `<span class="spot-tag is-under is-boat" style="${learnAt(view, ...end.sign)}"><small>Next unit</small><strong>Boat to ${unit.next}</strong><em>Coming soon</em></span>`;
    return `
        <header class="trip-card">
            <button type="button" class="trip-back" data-go="islands"><i class='bx bx-arrow-left' aria-hidden="true"></i>The Islands</button>
            <span class="trip-kicker">Chapter 1 · Unit ${LEARN_UNITS.indexOf(unit) + 1}</span>
            <h1 tabindex="-1">${unit.name} <span lang="ja">${unit.jp}</span></h1>
            <p>${finished ? `Finished! The boat to ${unit.next} is coming soon.` : unit.topic}</p>
            ${learnBar(done, total)}
        </header>
        ${learnStage('unit', unit.map, walked, spots + panda + boat)}`;
}

// ---------- Moving around the map ----------
// learnCam holds the point of the map in the middle of the free space, and the zoom (screen pixels per map unit).
const learnTouch = window.matchMedia('(pointer: coarse)');
const learnCam = { x: 0, y: 0, s: 0, look: '', goal: null, frame: 0, drawn: 0, used: false };
const learnRoot = () => document.getElementById('learn-trip');
const learnUnitOpen = () => LEARN_UNITS.find(u => u.id === learnView && u.levels);
const learnChapterView = () => LEARN_CHAPTERS.find(c => c.id === learnView && c.id !== 'islands');
const learnClosest = () => !!(learnUnitOpen() || learnChapterView());    // nothing closer to zoom into
const learnMap = () => { const unit = learnUnitOpen(); return unit ? unit.map : LEARN_MAPS[learnView]; };
const clampTo = (n, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, n));

/** The part of the screen that the menu and the title card leave free, with the zoom limits for it. */
function learnSpace() {
    const root = learnRoot(), card = root.querySelector('.trip-card');
    const W = root.clientWidth, H = root.clientHeight;
    const narrow = W < 1000;
    const left = narrow ? 10 : learnView === 'japan' ? 200 : learnChapterView() ? 380 : 24;
    const top = narrow ? card.offsetTop + card.offsetHeight + 10 : 86;
    const w = Math.max(80, W - left - (narrow ? 10 : 24)), h = Math.max(80, H - top - 18);
    const [, , fw, fh] = learnMap().fit;
    const min = Math.min(w / fw, h / fh);
    return { left, top, w, h, min, max: Math.max(learnClosest() ? 1.7 : 1.1, min * 1.8) };
}

/** Keeps the zoom in range and the map on the screen. */
function learnLimit(cam, space = learnSpace()) {
    const [fx, fy, fw, fh] = learnMap().fit;
    const s = clampTo(cam.s, space.min, space.max);
    const hw = space.w / 2 / s, hh = space.h / 2 / s;
    return { s, x: clampTo(cam.x, fx + hw, fx + fw - hw), y: clampTo(cam.y, fy + hh, fy + fh - hh) };
}

/** live: mid-move, so only stretch what is already drawn. Drawing it all again on every frame is slow. */
function drawLearnCam(live = false) {
    const stage = document.getElementById('trip-stage');
    const { box, view } = learnMap(), { x, y, s } = learnCam, space = learnSpace();
    if (live && learnCam.drawn) {
        stage.style.willChange = 'transform';
        stage.style.transform = `translate(${space.left + space.w / 2 - (x - view[0]) * s}px, ${space.top + space.h / 2 - (y - view[1]) * s}px) scale(${s / learnCam.drawn})`;
        return;
    }
    learnCam.drawn = s;
    stage.style.willChange = '';
    const left = Math.round(space.left + space.w / 2 - (x - view[0]) * s);
    const top = Math.round(space.top + space.h / 2 - (y - view[1]) * s);
    stage.style.width = `${view[2] * s}px`;
    stage.style.height = `${view[3] * s}px`;
    stage.style.setProperty('--u', `${s}px`);
    stage.style.transform = `translate(${left}px, ${top}px)`;
    stage.classList.toggle('is-far', s < (learnRoot().clientWidth < 1000 ? 0.65 : 0.5));
    stage.classList.toggle('is-tiny', s < 0.36 && !!learnUnitOpen());
    stage.querySelector('.trip-art').style.transform = `translate(${(box[0] - view[0]) * s}px, ${(box[1] - view[1]) * s}px) scale(${s})`;
    const root = learnRoot();
    root.querySelector('[data-zoom="in"]').disabled = learnClosest() && s >= space.max - 0.001;
    root.querySelector('[data-zoom="out"]').disabled = learnView === 'japan' && s <= space.min + 0.001;
}

const learnStill = () => document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Moves the map, gliding there unless motion is reduced. */
function moveLearnCam(to, glide = false) {
    const goal = learnLimit(to);
    cancelAnimationFrame(learnCam.frame);
    learnCam.goal = null;
    if (!glide || learnStill()) {
        Object.assign(learnCam, goal);
        drawLearnCam(learnRoot().classList.contains('is-dragging'));
        return;
    }
    // Zooming out: draw it once at its final size first. Zooming in: that happens at the end.
    if (goal.s < learnCam.drawn - 0.001) {
        const { x, y, s } = learnCam;
        Object.assign(learnCam, goal);
        drawLearnCam();
        Object.assign(learnCam, { x, y, s });
    }
    drawLearnCam(true);
    learnCam.goal = goal;
    let last = performance.now();
    const step = now => {
        const k = 1 - Math.exp(-Math.min(50, Math.max(0, now - last)) / 70);
        last = now;
        const near = Math.abs(goal.s - learnCam.s) < 0.001 && Math.hypot(goal.x - learnCam.x, goal.y - learnCam.y) < 0.4;
        ['x', 'y', 's'].forEach(key => { learnCam[key] = near ? goal[key] : learnCam[key] + (goal[key] - learnCam[key]) * k; });
        if (near) learnCam.goal = null;
        else learnCam.frame = requestAnimationFrame(step);
        drawLearnCam(!near);
    };
    learnCam.frame = requestAnimationFrame(step);
}

/** Zooms while the map point under (px, py) stays where it is. */
function zoomLearn(factor, px, py, glide = false) {
    const space = learnSpace(), from = learnCam.goal || learnCam;
    const s = clampTo(from.s * factor, space.min, space.max);
    const dx = (px ?? space.left + space.w / 2) - space.left - space.w / 2;
    const dy = (py ?? space.top + space.h / 2) - space.top - space.h / 2;
    moveLearnCam({ s, x: from.x + dx / from.s - dx / s, y: from.y + dy / from.s - dy / s }, glide);
}

/** The point to open on: the panda's next level, or the whole of Japan. */
function learnFocus() {
    const unit = learnUnitOpen(), chapter = learnChapterView();
    if (chapter) { const [x, y, w, h] = LEARN_MAPS[chapter.id].fit; return [x + w / 2, y + h / 2]; }
    if (!unit) return learnView === 'islands' ? LEARN_UNITS[0].spot : [0, 0];
    return unit.map.stops[learnDone(unit)] || unit.map.end.panda;
}

/** The zoom a look opens with. */
function learnOpenZoom() {
    const space = learnSpace();
    return learnView === 'japan' || learnChapterView() ? space.min : Math.max(space.min * 1.3, clampTo(space.w / 900, learnView === 'islands' ? 0.4 : 0.6, 1));
}

function openLearnCam() {
    const [x, y] = learnFocus();
    moveLearnCam({ x, y, s: learnOpenZoom() });
    learnCam.look = learnView;
}

function learnUsed() {
    learnCam.used = true;
    const hint = document.getElementById('trip-hint');
    if (hint) hint.hidden = true;
}

/** Draws the current look. Called when Learn opens and after every change. */
function initLearnPage() {
    const root = learnRoot();
    if (!root) return;
    endLearnShift();
    cancelAnimationFrame(learnCam.frame);
    learnCam.goal = null;
    learnCam.drawn = 0;
    const unit = learnUnitOpen(), chapter = learnChapterView();
    root.dataset.look = unit ? 'unit' : learnView;
    root.innerHTML = unit ? learnUnitHtml(unit) : chapter ? learnChapterHtml(chapter) : learnView === 'islands' ? learnIslandsHtml() : learnJapanHtml();
    if (!root.clientWidth) learnCam.look = '';      // hidden: placed when the page opens
    else if (learnCam.look === learnView) moveLearnCam(learnCam);
    else openLearnCam();
}

/** Opens another look. zoomed: came here by zooming in, so start with the whole map in view. */
function goLearn(view, zoomed = false, then = null) {
    if (view === learnView) return;
    const depth = v => v === 'japan' ? 0 : LEARN_MAPS[v] ? 1 : 2;
    // Japan to an island passes through The Islands
    if (learnView === 'japan' && depth(view) === 2 && !learnStill()) {
        goLearn('islands', true, () => goLearn(view));
        return;
    }
    // One chapter to another goes out to Japan and in again
    if (depth(learnView) === 1 && depth(view) === 1 && !learnStill()) {
        goLearn('japan', false, () => goLearn(view));
        return;
    }
    cancelAnimationFrame(learnCam.frame);
    learnCam.goal = null;
    learnRoot().classList.remove('is-dragging');
    if (learnCam.s) drawLearnCam();
    const from = { stage: document.getElementById('trip-stage'), map: learnMap(), space: learnSpace(), x: learnCam.x, y: learnCam.y, s: learnCam.s };
    const closer = depth(view) > depth(learnView);
    learnView = view;
    learnCam.look = '';
    try { localStorage.setItem(LEARN_VIEW_KEY, view); } catch (e) { /* storage unavailable */ }
    initLearnPage();
    if (zoomed) {
        const [x, y] = learnFocus();
        moveLearnCam({ x, y, s: from.s * learnMap().door[2] * 1.2 });
    }
    document.querySelector('#learn-trip h1').focus({ preventScroll: true });
    if (from.s && learnCam.s && !learnStill()) shiftLearn(from, closer, then);
    else if (then) then();
}

let learnShift = null;             // the running change between two looks

function endLearnShift() {
    if (!learnShift) return;
    const { ghost, moves } = learnShift;
    learnShift = null;
    moves.forEach(move => move.cancel());
    ghost.remove();
    learnRoot().classList.remove('is-shifting');
}

/** One long zoom between two looks: the closer picture grows out of its place on the wider one. */
function shiftLearn(from, closer, then) {
    const root = learnRoot(), ghost = from.stage;
    const to = { stage: document.getElementById('trip-stage'), map: learnMap(), space: learnSpace(), x: learnCam.x, y: learnCam.y, s: learnCam.s };
    const [wide, near] = closer ? [from, to] : [to, from];
    const [doorX, doorY, doorK] = near.map.door;
    const at = { x: doorX + near.x * doorK, y: doorY + near.y * doorK };    // middle of the near look, on the wide map
    const middle = look => [look.space.left + look.space.w / 2, look.space.top + look.space.h / 2];
    const [nx, ny] = middle(near), [mx, my] = middle(wide);
    const wx = mx + (at.x - wide.x) * wide.s, wy = my + (at.y - wide.y) * wide.s;
    const small = doorK * wide.s / near.s;       // size of the near picture while it still fits the wide map
    const ramp = (p, a, b) => clampTo((p - a) / (b - a), 0, 1);
    const [bx, by, bw, bh] = near.map.box;
    let cover = 0;                               // the near picture fades in once it fills the screen, so its edges never show
    const frames = { wide: [], near: [], fade: [], wideSigns: [], nearSigns: [] };
    for (let i = 0; i <= 40; i++) {
        const t = i / 40, p = t * t * (3 - 2 * t);
        const k = small ** (1 - p);
        const go = Math.abs(1 - small) < 0.05 ? p : (k - small) / (1 - small);
        const x = wx + (nx - wx) * go, y = wy + (ny - wy) * go;
        const put = (look, cx, cy, scale) => ({ transform: `translate(${x - (cx - look.map.view[0]) * look.s * scale}px, ${y - (cy - look.map.view[1]) * look.s * scale}px) scale(${scale})` });
        frames.wide.push(put(wide, at.x, at.y, k / small));
        frames.near.push(put(near, near.x, near.y, k));
        const scale = near.s * k, left = x + (bx - near.x) * scale, top = y + (by - near.y) * scale;
        if (left > 0 || top > 0 || left + bw * scale < root.clientWidth || top + bh * scale < root.clientHeight) cover = p;
        frames.fade.push(p);
        frames.wideSigns.push({ opacity: 1 - ramp(p, 0, 0.25) });
        frames.nearSigns.push({ opacity: ramp(p, 0.75, 1) });
    }
    const fadeAt = clampTo(cover, 0.35, 0.7);
    frames.fade = frames.fade.map(p => ({ opacity: ramp(p, fadeAt, fadeAt + 0.3) }));
    ghost.removeAttribute('id');
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    root.append(ghost);
    root.classList.add('is-shifting');
    near.stage.style.zIndex = 1;
    const run = (el, list) => el.animate(closer ? list : list.reverse(), { duration: 750, fill: 'both' });
    const moves = [
        run(wide.stage, frames.wide), run(near.stage, frames.near), run(near.stage, frames.fade),
        run(wide.stage.querySelector('.trip-signs'), frames.wideSigns), run(near.stage.querySelector('.trip-signs'), frames.nearSigns)
    ];
    const shift = learnShift = { ghost, moves };
    moves[0].finished.then(() => {
        if (learnShift !== shift) return;
        endLearnShift();
        if (then) then();
    }, () => { if (learnShift === shift) endLearnShift(); });
}

/** Zooms, and at the end of the zoom carries on into the closer or wider look. Returns true when the look changed. */
function zoomLearnOn(factor, px, py, glide = true) {
    if (learnShift) return false;
    const space = learnSpace(), closer = factor > 1, now = (learnCam.goal || learnCam).s;
    if (closer ? now < space.max - 0.001 : now > space.min + 0.001) {
        zoomLearn(factor, px, py, glide);
        return false;
    }
    return leaveLearnLook(closer, px, py);
}

/** Goes to the closer or wider look. Returns false when there is none. */
function leaveLearnLook(closer, px, py) {
    const space = learnSpace();
    if (!closer) {
        if (learnView === 'japan') return false;
        goLearn(learnUnitOpen() ? 'islands' : 'japan');
        return true;
    }
    if (learnClosest()) return false;
    // The open chapter or island closest to the pointer
    const x = learnCam.x + ((px ?? space.left + space.w / 2) - space.left - space.w / 2) / learnCam.s;
    const y = learnCam.y + ((py ?? space.top + space.h / 2) - space.top - space.h / 2) / learnCam.s;
    const far = place => Math.hypot(place.spot[0] - x, place.spot[1] - y);
    if (learnView === 'japan') {
        goLearn(LEARN_CHAPTERS.filter(learnChapterOpen).sort((a, b) => far(a) - far(b))[0].id, true);
        return true;
    }
    goLearn(LEARN_UNITS.filter(unit => unit.levels).sort((a, b) => far(a) - far(b))[0].id, true);
    return true;
}

/** One scroll: the next look, or on an island between its normal view and close up. */
function stepLearn(closer, px, py) {
    if (learnClosest()) {
        const home = learnOpenZoom(), space = learnSpace();
        if (closer) { zoomLearn((learnCam.s < home * 0.95 ? home : space.max) / learnCam.s, px, py, true); return; }
        if (learnCam.s > home * 1.05) { zoomLearn(home / learnCam.s, px, py, true); return; }
    }
    leaveLearnLook(closer, px, py);
}

function setupLearnCam(root) {
    // Scroll: one scroll is one step, Japan → the islands → an island → close up, and back.
    let lastWheel = 0, blockedAt = -1e9, push = 0;
    root.addEventListener('wheel', ev => {
        ev.preventDefault();
        if (!ev.deltaY) return;
        const now = ev.timeStamp, gap = now - lastWheel, quiet = gap > 150;
        lastWheel = now;
        if (learnShift || learnCam.goal) { blockedAt = now; push = 0; return; }
        // The tail of the same swipe is not a new scroll
        if (!quiet && now - blockedAt < 600) return;
        const delta = ev.deltaY * (ev.deltaMode === 1 ? 33 : ev.deltaMode === 2 ? 300 : 1);
        push = gap > 400 || Math.sign(push) !== Math.sign(delta) ? delta : push + delta;
        if (Math.abs(push) < (ev.ctrlKey ? 4 : 20)) return;
        const closer = push < 0, rect = root.getBoundingClientRect();
        push = 0;
        learnUsed();
        stepLearn(closer, ev.clientX - rect.left, ev.clientY - rect.top);
        blockedAt = now;
    }, { passive: false });

    // Drag to move; two fingers to zoom.
    const fingers = new Map();
    let dragged = false, start = null, pinch = 1;
    const middle = () => {
        const all = [...fingers.values()], rect = root.getBoundingClientRect();
        const x = all.reduce((n, p) => n + p.x, 0) / all.length - rect.left, y = all.reduce((n, p) => n + p.y, 0) / all.length - rect.top;
        return { x, y, gap: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
    };
    root.addEventListener('pointerdown', ev => {
        if (ev.button || learnShift || ev.target.closest('.trip-card, .trip-tools')) return;
        if (!fingers.size) dragged = false;
        fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        start = middle();
        pinch = 1;
        if (learnCam.goal) moveLearnCam(learnCam);
    });
    root.addEventListener('pointermove', ev => {
        if (!fingers.has(ev.pointerId)) return;
        fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        const at = middle();
        if (!dragged) {
            if (fingers.size < 2 && Math.hypot(at.x - start.x, at.y - start.y) < 6) return;
            dragged = true;
            root.classList.add('is-dragging');
            learnUsed();
        }
        fingers.forEach((_, id) => { if (!root.hasPointerCapture(id)) root.setPointerCapture(id); });
        if (start.gap && at.gap) {
            const factor = at.gap / start.gap, space = learnSpace();
            const stuck = factor > 1 ? learnCam.s >= space.max - 0.001 : learnCam.s <= space.min + 0.001;
            pinch = stuck ? pinch * factor : 1;
            if (stuck && (pinch > 1.15 || pinch < 0.87) && zoomLearnOn(pinch, start.x, start.y)) {
                fingers.clear();
                root.classList.remove('is-dragging');
                return;
            }
            zoomLearn(factor, start.x, start.y);
        }
        moveLearnCam({ s: learnCam.s, x: learnCam.x - (at.x - start.x) / learnCam.s, y: learnCam.y - (at.y - start.y) / learnCam.s });
        start = at;
    });
    const lift = ev => {
        if (!fingers.delete(ev.pointerId)) return;
        if (fingers.size) start = middle();
        else if (root.classList.contains('is-dragging')) {
            root.classList.remove('is-dragging');
            if (!learnCam.goal) drawLearnCam();
        }
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => root.addEventListener(type, lift));
    window.addEventListener('pointerup', lift);
    // Letting go of a drag is not a tap
    root.addEventListener('click', ev => {
        if (dragged && ev.detail) { ev.stopPropagation(); ev.preventDefault(); }
        dragged = false;
    }, true);

    // Keyboard: arrows move, + and - zoom, and Tab brings hidden buttons into view.
    root.addEventListener('keydown', ev => {
        if (ev.ctrlKey || ev.metaKey || ev.altKey || learnShift) return;
        const from = learnCam.goal || learnCam, d = 120 / from.s;
        const by = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[ev.key];
        if (by) moveLearnCam({ s: from.s, x: from.x + by[0], y: from.y + by[1] }, true);
        else if (ev.key === '+' || ev.key === '=') zoomLearnOn(1.3);
        else if (ev.key === '-') zoomLearnOn(1 / 1.3);
        else return;
        learnUsed();
        ev.preventDefault();
    });
    root.addEventListener('focusin', ev => {
        const button = ev.target.closest('.trip-stage button');
        if (!button || !button.matches(':focus-visible')) return;
        const r = button.getBoundingClientRect(), rect = root.getBoundingClientRect(), space = learnSpace();
        const x = r.left + r.width / 2 - rect.left - space.left, y = r.top + r.height / 2 - rect.top - space.top;
        if (x > 50 && y > 50 && x < space.w - 50 && y < space.h - 50) return;
        moveLearnCam({ s: learnCam.s, x: learnCam.x + (x - space.w / 2) / learnCam.s, y: learnCam.y + (y - space.h / 2) / learnCam.s }, true);
    });

    // Opening the page or turning the phone: fit again.
    new ResizeObserver(() => {
        if (!root.clientWidth) { learnCam.look = ''; return; }
        if (learnCam.look !== learnView || learnView === 'japan') openLearnCam();
        else moveLearnCam(learnCam);
    }).observe(root);
}

// One letter at a time: the plain letter, then the same letter with its picture hint
let lessonRow = [];
let lessonAt = 0;

function showLessonLetter(at) {
    const dialog = document.getElementById('level-dialog');
    lessonAt = Math.max(0, Math.min(lessonRow.length - 1, at));
    const { c, r } = lessonRow[lessonAt];
    const art = LETTER_ART[c];
    const plain = `<svg viewBox="0 0 200 200" role="img" aria-label="${c}"><path class="letter-plain" d="${art.shape}"/></svg>`;
    const picture = art.art
        ? `<svg viewBox="-4 -4 208 208" role="img" aria-label="${art.hint}"><path class="letter-pale" d="${art.shape}"/><g class="letter-art">${art.art}</g></svg>` : '';
    dialog.querySelector('.letter-stage').innerHTML = `
        <div class="letter-pair${picture ? '' : ' is-single'}">${plain}${picture}</div>
        <p class="letter-say">${art.word
            ? `<span lang="ja">${c}</span> sounds like the “${art.word[1]}” in “${art.word[0]}<u>${art.word[1]}</u>${art.word[2]}”.`
            : `<span lang="ja">${c}</span> is read “${r}”.`}</p>
        ${art.hint ? `<p class="letter-hint">${art.hint}</p>` : ''}`;
    dialog.querySelector('.letter-play span').textContent = c;
    dialog.querySelector('.letter-play small').textContent = r;
    dialog.querySelector('.letter-play').setAttribute('aria-label', `Play the sound of ${c}, ${r}`);
    dialog.querySelector('.letter-note').textContent = '';
    dialog.querySelectorAll('[data-letter]').forEach((b, i) => {
        if (i === lessonAt) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
    });
    const last = lessonAt === lessonRow.length - 1;
    const next = dialog.querySelector('[data-step="1"]');
    const end = dialog.querySelector('.letter-end');
    const hadFocus = document.activeElement === next;
    dialog.querySelector('[data-step="-1"]').disabled = lessonAt === 0;
    next.hidden = last;
    end.hidden = !last;
    if (last && hadFocus) end.focus();
}

// Reads a letter with the Japanese voice of the browser or device
function speakJapanese(text) {
    const note = document.querySelector('#level-dialog .letter-note');
    note.textContent = '';
    if (prefs.muted || !prefs.volume) { note.textContent = 'Sound is off. Turn it on in the account menu.'; return; }
    const voices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    const voice = voices.find(v => /^ja/i.test(v.lang));
    if (!window.speechSynthesis || (voices.length && !voice)) {
        note.textContent = 'This browser has no Japanese voice, so the sound cannot play here.';
        return;
    }
    const line = new SpeechSynthesisUtterance(text);
    line.lang = 'ja-JP';
    if (voice) line.voice = voice;
    line.rate = 0.8;
    line.volume = prefs.volume / 100;
    line.onerror = ev => {
        if (ev.error !== 'canceled' && ev.error !== 'interrupted') note.textContent = 'The sound could not play. Please try again.';
    };
    speechSynthesis.cancel();
    speechSynthesis.speak(line);
}

function openLearnLevel(index) {
    const unit = LEARN_UNITS.find(u => u.id === learnView);
    const level = unit && unit.levels[index];
    const done = learnDone(unit);
    if (!level || (index > done && !LEARN_PREVIEW)) return;
    const dialog = document.getElementById('level-dialog');
    const again = index !== done;           // finished before, or opened early in preview
    const body = level.note
        ? `<p>Pada opens the bottle. You know every letter in this note, so try to read it.</p>
            <div class="level-paper"><span lang="ja">${level.note.jp}</span></div>
            <details class="level-answer"><summary>Check your reading</summary><p><strong>${level.note.romaji}</strong> ${level.note.en}</p></details>`
        : `<div class="letter-tabs">${DATA.hiragana.rows[level.row].map((k, i) => `<button type="button" data-letter="${i}" lang="ja">${k.c}</button>`).join('')}</div>
            <div class="letter-stage" aria-live="polite"></div>
            <button type="button" class="letter-play"><i class='bx bx-volume-full' aria-hidden="true"></i><span lang="ja"></span><small></small></button>
            <p class="letter-note" role="status"></p>`;
    const actions = level.note
        ? (again ? '<button type="button" class="trip-btn" data-close>Back to the island</button>'
            : `<button type="button" class="trip-btn trip-btn--quiet" data-close>Not yet</button>
                <button type="button" class="trip-btn" data-finish="${index}">I read it</button>`)
        : `<button type="button" class="trip-btn trip-btn--quiet" data-step="-1">Back</button>
                <button type="button" class="trip-btn" data-step="1">Next letter</button>
                ${again ? '<button type="button" class="trip-btn letter-end" data-close>Back to the island</button>'
                    : `<button type="button" class="trip-btn letter-end" data-finish="${index}">I can read these</button>`}`;
    dialog.innerHTML = `
        <header class="level-head">
            <div><small>${unit.name} · Level ${index + 1}</small><h2 id="level-title">${level.name}</h2></div>
            <button type="button" class="level-close" data-close aria-label="Close"><i class='bx bx-x' aria-hidden="true"></i></button>
        </header>
        <div class="level-body">
            ${body}
            <div class="level-actions${level.note ? '' : ' is-steps'}">
                ${actions}
            </div>
        </div>`;
    if (!level.note) {
        lessonRow = DATA.hiragana.rows[level.row];
        showLessonLetter(0);
    }
    dialog.showModal();
}

function finishLearnLevel(index) {
    const unit = LEARN_UNITS.find(u => u.id === learnView);
    if (!unit || index !== learnDone(unit)) return;
    learnProgress[unit.id] = index + 1;
    saveLearnProgress();
    const finished = index + 1 >= unit.levels.length;
    playSound(finished ? 'finish' : 'correct');
    document.getElementById('level-dialog').close();
    initLearnPage();
    document.getElementById('learn-status').textContent = finished
        ? `${unit.name} finished. You earned its stamp.` : `Level ${index + 1} finished. Level ${index + 2} is open.`;
    const next = document.querySelector(finished ? '#learn-trip .trip-back' : '#learn-trip .spot--level.is-current');
    next.focus({ preventScroll: true });
    const [x, y] = learnFocus();
    moveLearnCam({ s: learnCam.s, x, y }, true);
}

function setupLearnPage() {
    const root = document.getElementById('learn-trip');
    const dialog = document.getElementById('level-dialog');
    if (!root || !dialog) return;
    loadLearnState();
    learnPictures = ['japan', ...LEARN_CHAPTERS.filter(learnChapterOpen).map(c => c.id), ...LEARN_UNITS.filter(u => u.map).map(u => u.map.art)].map(art => Object.assign(new Image(), { src: `learn/${art}.svg` }));
    setupLearnCam(root);
    root.addEventListener('click', ev => {
        const target = ev.target.closest('[data-go], [data-level], [data-zoom]');
        if (!target || learnShift) return;
        if (target.dataset.zoom) {
            learnUsed();
            if (target.dataset.zoom === 'fit') moveLearnCam({ x: 0, y: 0, s: 0 }, true);
            else if (zoomLearnOn(target.dataset.zoom === 'in' ? 1.4 : 1 / 1.4)) {
                const same = root.querySelector(`[data-zoom="${target.dataset.zoom}"]`);
                if (!same.disabled) same.focus({ preventScroll: true });
            }
            return;
        }
        if (target.dataset.go) goLearn(target.dataset.go);
        else openLearnLevel(Number(target.dataset.level));
    });
    dialog.addEventListener('click', ev => {
        const finish = ev.target.closest('[data-finish]');
        const step = ev.target.closest('[data-step]');
        const letter = ev.target.closest('[data-letter]');
        if (step) showLessonLetter(lessonAt + Number(step.dataset.step));
        else if (letter) showLessonLetter(Number(letter.dataset.letter));
        else if (ev.target.closest('.letter-play')) speakJapanese(lessonRow[lessonAt].c);
        else if (finish) finishLearnLevel(Number(finish.dataset.finish));
        else if (ev.target === dialog || ev.target.closest('[data-close]')) dialog.close();
    });
    if (window.speechSynthesis) speechSynthesis.getVoices();   // starts loading the voice list
    dialog.addEventListener('close', () => { if (window.speechSynthesis) speechSynthesis.cancel(); });
    initLearnPage();
}

// Letter shapes (M PLUS Rounded 1c) on a 200 x 200 grid. Letters with a picture hint also have
// the English word that carries the sound: [before, sound, after]. All pictures are original.
const LETTER_ART = {
    'あ': { shape: 'M112 105Q112 104 112 104Q112 103 111 103Q106 103 98 104Q96 104 96 106L96 128Q96 128 96 128Q97 129 97 128Q106 118 112 105M50 135Q50 148 60 149Q61 149 62 149Q62 148 62 147L62 117Q62 116 61 117Q50 125 50 135M112 71Q148 71 167 87Q186 102 186 129Q186 150 173 166Q161 181 139 188Q134 190 130 187Q126 185 125 180L121 170Q120 166 122 161Q124 157 129 155Q138 151 144 144Q150 137 150 129Q150 120 146 115Q146 114 145 114Q145 114 144 115Q130 147 107 164Q84 181 58 181Q38 181 26 170Q14 158 14 139Q14 119 26 103Q38 88 61 79Q62 79 62 77L62 63Q62 61 60 61L35 61Q31 61 27 58Q24 54 24 50L24 43Q24 38 27 35Q31 31 35 31L60 31Q62 31 62 29L62 23Q62 18 65 15Q69 11 73 11L85 11Q89 11 93 15Q96 18 96 23L96 29Q96 31 98 31L165 31Q169 31 173 35Q176 38 176 43L176 50Q176 54 173 58Q169 61 165 61L98 61Q96 61 96 63L96 70Q96 72 98 72Q104 71 112 71', word: ["y","a","rn"], hint: "A ball of yarn with two knitting needles.",
        art: '<path class="w" d="M99 74C146 68 183 90 183 129C183 166 148 186 100 186C52 186 17 170 17 134C17 98 55 78 99 74z"/><path d="M124 74C118 116 86 158 42 176M148 82C144 128 112 166 72 184M80 82C76 112 78 140 88 166M62 88C58 116 60 144 70 170M150 104C166 128 160 156 128 172"/><path class="n" d="M80 18V80M36 47H164"/><path class="k" d="M80 20V78M38 47H162"/><circle class="r" cx="80" cy="15" r="9"/><circle class="r" cx="32" cy="47" r="9"/><path d="M148 178Q168 196 188 184"/>' },
    'い': { shape: 'M133 27L146 24Q151 22 155 24Q160 26 161 31Q182 81 184 143Q184 148 181 151Q177 155 173 155L157 155Q153 155 149 151Q146 148 146 143Q144 90 126 41Q125 37 127 33Q129 29 133 27M105 105L115 109Q120 110 122 115Q124 119 122 123Q111 149 96 163Q81 177 66 177Q48 177 32 153Q16 129 16 95Q16 64 24 34Q25 29 29 26Q33 23 38 24L53 25Q57 26 60 30Q62 33 61 38Q54 68 54 95Q54 104 56 113Q57 121 59 127Q62 132 64 135Q67 139 69 139Q72 139 78 132Q83 124 90 111Q92 107 96 105Q100 103 105 105', word: ["l","ea","f"], hint: "Two leaves, one long and one short.",
        art: '<path class="g" d="M42 14C62 40 54 80 58 108C62 138 72 146 82 124C88 110 96 102 124 104C120 146 96 182 68 180C26 174 12 100 20 62C24 42 32 26 42 14z"/><path d="M42 40C32 96 40 142 68 160C84 160 98 142 106 122M37 78L52 70M37 78L24 68M40 108L55 100M40 108L24 100M50 138L62 130M50 138L34 134"/><path class="g" d="M140 14C168 34 190 98 178 168C156 154 144 126 143 96C142 66 126 46 140 14z"/><path d="M144 38C158 76 168 116 176 150M154 70L148 56M154 70L166 60M163 100L150 88M163 100L176 90M170 126L156 116"/>' },
    'う': { shape: 'M114 67Q145 67 161 79Q178 91 178 113Q178 173 73 184Q68 184 65 181Q61 178 60 174L58 163Q58 158 61 155Q63 151 68 150Q107 145 123 137Q140 128 140 115Q140 108 133 104Q127 101 112 101Q88 101 39 111Q34 112 30 110Q26 107 25 103L22 92Q21 87 24 83Q26 79 31 78Q78 67 114 67M63 16Q102 20 139 21Q143 21 147 24Q150 28 150 32L150 43Q150 48 146 52Q143 55 138 55Q99 54 59 49Q55 49 52 45Q49 41 49 37L50 26Q51 21 55 19Q59 16 63 16', word: ["m","oo","n"], hint: "A sleepy moon under a small cloud.",
        art: '<path class="y" d="M22 98C62 64 122 54 156 76C190 100 186 146 144 168C120 181 92 186 62 178C104 168 140 146 140 122C140 96 88 96 22 98z"/><path d="M146 98q7 7 14 1M160 122q7 6 13 -1M146 138q8 4 12 -3"/><path class="w" d="M58 56C38 56 38 34 56 34C58 16 82 10 94 22C106 12 126 16 128 30C148 26 160 40 152 50C148 58 138 57 132 57z"/><path class="y" d="M50 128l4 9l9 1l-7 6l2 9l-8 -5l-8 5l2 -9l-7 -6l9 -1z"/>' },
    'え': { shape: 'M179 160L181 169Q182 174 179 178Q176 182 172 183Q161 184 151 184Q130 184 120 179Q109 173 107 160Q105 152 103 149Q101 146 99 146Q96 146 88 151Q81 156 44 180Q40 183 35 182Q31 181 28 177L21 168Q19 164 19 159Q20 155 24 152L113 95Q114 95 114 95Q114 94 113 94L42 94Q37 94 34 91Q31 88 31 83L31 74Q31 69 34 66Q37 62 42 62L153 62Q158 62 161 66Q165 69 165 74L165 88Q165 100 155 106L128 124L128 124Q131 124 134 128Q137 132 139 138Q141 147 143 149Q146 151 155 151Q158 151 165 151Q170 150 174 153Q178 155 179 160M62 16Q101 20 137 20Q142 20 145 24Q149 27 149 32L149 42Q149 47 145 50Q142 53 137 53Q98 52 58 48Q53 47 50 44Q47 40 48 35L49 26Q50 21 54 18Q57 15 62 16', word: ["","e","xit"], hint: "The running person on an exit sign.",
        art: '<circle class="w" cx="98" cy="36" r="21"/><path d="M108 36v4M114 47q-6 3 -9 0"/><path class="r" d="M74 30C74 6 118 4 122 24L148 28Q150 34 144 36Z"/><path class="g" d="M42 64H150Q164 64 164 78Q163 92 146 101L122 120Q138 122 142 148H168Q180 149 180 165Q180 181 166 181H134Q116 180 112 164L106 147Q100 142 92 149L44 182Q32 186 24 170Q18 158 28 151L108 95H44Q32 94 32 79Q32 65 42 64z"/><path d="M60 64V95M160 148V181M28 151L46 181"/>' },
    'お': { shape: 'M63 145L63 123Q63 122 62 122Q62 122 61 122Q45 128 45 140Q45 145 49 149Q53 153 57 153Q61 153 62 151Q63 150 63 145M101 82L105 82Q134 82 153 96Q171 111 171 132Q171 176 124 186Q120 187 116 184Q111 182 110 177L108 167Q107 162 109 158Q112 155 116 153Q126 151 130 146Q134 141 134 134Q134 126 126 121Q118 116 105 116L101 116Q99 116 99 118L99 148Q99 170 91 178Q83 186 61 186Q39 186 24 173Q9 160 9 140Q9 122 23 108Q36 94 61 87Q63 87 63 85L63 67Q63 66 61 66L30 66Q26 66 22 62Q19 59 19 54L19 47Q19 43 22 39Q26 36 30 36L61 36Q63 36 63 34L63 25Q63 21 66 17Q70 14 74 14L88 14Q92 14 96 17Q99 21 99 25L99 34Q99 36 101 36L126 36Q130 36 134 39Q137 43 137 47L137 54Q137 59 134 62Q130 66 126 66L101 66Q99 66 99 67L99 80Q99 82 101 82M189 67Q192 71 190 75Q189 80 185 82L179 85Q175 87 170 86Q166 85 163 80Q156 67 147 53Q144 49 145 44Q146 39 150 37L156 34Q160 31 165 32Q169 33 172 37Q180 51 189 67', word: ["gh","o","st"], hint: "A little ghost in a headband, with its blue flame.",
        art: '<path class="w" d="M80 10C112 10 126 34 130 62C134 82 178 96 174 138C173 152 170 164 164 176Q146 192 134 174Q118 196 100 176Q82 196 64 176Q46 194 28 172C6 150 10 116 26 102C34 92 32 78 34 62C38 32 52 10 80 10z"/><path class="o" d="M22 38H134Q139 50 134 62H22Q17 50 22 38z"/><path class="o" d="M58 63L79 20L100 63z"/><ellipse class="f" cx="62" cy="104" rx="8" ry="12"/><ellipse class="f" cx="108" cy="104" rx="8" ry="12"/><path d="M77 124q8 9 16 0"/><path class="b" d="M164 20C166 36 176 34 178 24C194 42 200 62 190 76C180 88 162 84 158 68C156 52 166 44 164 20z"/><path d="M178 74C170 68 174 60 180 54"/>' },
    'か': { shape: 'M76 49L83 49Q94 49 100 49Q105 49 112 50Q119 51 121 52Q123 53 127 57Q130 62 131 65Q131 68 132 77Q133 86 133 93Q133 100 133 115Q133 155 124 172Q114 189 95 189Q82 189 62 184Q58 183 55 179Q53 174 54 170L56 160Q58 155 62 153Q66 151 70 152Q83 155 87 155Q95 155 95 109Q95 88 94 84Q92 81 83 81L69 81Q68 81 67 82Q56 131 39 180Q37 185 33 187Q29 189 24 187L15 184Q11 183 9 179Q6 175 8 170Q22 127 33 83Q33 81 31 81L19 81Q14 81 11 77Q7 74 7 69L7 60Q7 56 11 52Q14 49 19 49L38 49Q40 49 40 47Q41 40 44 22Q45 17 49 14Q53 11 58 11L68 12Q72 13 75 16Q78 20 78 24Q76 36 74 47Q74 49 76 49M169 48Q182 85 192 126Q194 130 191 134Q189 138 184 139L171 143Q167 144 163 141Q159 139 158 134Q148 98 134 56Q133 52 135 48Q137 44 141 43L154 40Q159 38 163 41Q167 43 169 48' },
    'き': { shape: 'M138 68L170 67Q175 67 178 70Q182 73 182 78L182 85Q182 89 179 93Q176 97 171 97Q164 97 150 98Q148 98 149 99Q154 109 158 116Q160 120 159 124Q158 128 154 130L136 137Q126 141 115 138Q102 133 90 133Q66 133 66 143Q66 150 75 153Q84 156 108 156Q122 156 145 154Q149 153 153 156Q157 159 157 163L159 172Q159 177 156 180Q153 184 149 185Q128 187 108 187Q67 187 47 176Q28 165 28 143Q28 126 44 115Q60 105 90 105Q103 105 114 107L114 107L114 107Q114 106 113 104Q112 102 111 100Q110 99 109 99Q73 100 29 100Q24 100 21 97Q18 93 18 89L18 82Q18 77 21 74Q24 70 29 70Q60 70 99 69Q100 69 100 67Q100 67 99 65Q99 63 99 62Q98 61 97 61Q49 62 39 62Q34 62 31 59Q28 55 28 50L28 43Q28 39 31 35Q34 32 39 32Q56 32 92 31Q94 31 93 29Q93 29 93 28Q93 26 93 26Q92 21 96 18Q99 14 103 14L117 13Q121 13 125 16Q128 19 129 24Q129 24 129 26Q129 27 129 28Q129 30 131 30Q153 29 164 28Q169 28 172 31Q176 35 176 39L176 46Q176 51 173 55Q170 58 165 58Q156 59 136 60Q135 60 135 61Q135 62 136 64Q136 66 136 66Q137 68 138 68' },
    'く': { shape: 'M160 157Q164 160 165 165Q165 169 162 173L153 183Q150 187 145 188Q140 188 136 185Q108 164 75 141Q55 128 48 121Q41 115 38 110Q35 105 35 96Q35 83 42 76Q48 69 75 52Q106 33 132 15Q136 12 141 13Q145 13 148 17L157 29Q159 33 159 37Q158 42 154 44Q130 61 99 80Q87 88 83 91Q79 94 79 96Q79 98 83 101Q86 104 97 112Q132 135 160 157' },
    'け': { shape: 'M162 52L175 52Q179 52 183 55Q186 58 186 63L186 72Q186 77 183 80Q179 84 175 84L162 84Q160 84 160 85L160 102Q160 139 149 156Q138 173 107 183Q102 184 98 182Q94 180 92 175L88 164Q86 160 88 156Q90 152 95 150Q114 144 119 136Q124 127 124 102L124 85Q124 84 122 84L83 84Q79 84 75 80Q72 77 72 72L72 63Q72 58 75 55Q79 52 83 52L122 52Q124 52 124 50L124 27Q124 22 127 19Q131 16 135 16L149 16Q153 16 157 19Q160 22 160 27L160 50Q160 52 162 52M35 19L50 20Q55 21 57 25Q60 28 59 33Q52 64 52 102Q52 139 59 170Q60 175 57 179Q55 182 50 183L35 184Q30 185 26 182Q22 179 21 175Q14 140 14 102Q14 63 21 29Q22 24 26 21Q30 18 35 19' },
    'こ': { shape: 'M54 20L154 20Q158 20 162 23Q165 27 165 31L165 42Q165 46 162 50Q158 53 154 53L54 53Q50 53 46 50Q43 46 43 42L43 31Q43 27 46 23Q50 20 54 20M172 147L175 159Q176 163 173 168Q171 172 166 173Q131 180 103 180Q66 180 46 167Q25 155 25 134Q25 123 31 113Q36 102 50 88Q53 84 58 84Q63 84 67 87L77 93Q80 96 81 100Q81 105 78 108Q64 123 64 130Q64 137 74 142Q83 146 103 146Q127 146 159 139Q164 138 167 140Q171 143 172 147' },
    'さ': { shape: 'M137 35L170 33Q175 33 178 36Q182 40 182 44L182 53Q182 58 179 62Q176 65 171 65Q166 66 157 66Q147 66 142 66Q140 66 141 68Q145 85 156 103Q158 107 157 111Q155 115 151 117L137 123Q128 127 117 123Q103 117 88 117Q77 117 71 121Q66 125 66 133Q66 143 76 149Q86 155 106 155Q119 155 144 151Q149 150 153 153Q157 155 158 160L160 170Q161 174 158 178Q155 182 151 183Q127 187 106 187Q68 187 48 172Q28 157 28 131Q28 110 43 97Q58 85 86 85Q97 85 109 88L110 88L110 87Q106 79 104 69Q104 68 102 68Q53 69 29 69Q24 69 21 65Q18 62 18 57L18 48Q18 44 21 40Q24 37 29 37Q59 37 97 36Q99 36 99 34L98 26Q98 21 101 18Q104 15 109 14L122 13Q127 13 130 16Q134 20 134 24Q134 29 135 33Q135 35 137 35' },
    'し': { shape: 'M154 99L167 104Q171 106 173 110Q175 114 173 118Q159 153 138 168Q117 184 90 184Q65 184 52 177Q38 170 32 153Q26 136 26 104Q26 67 28 27Q28 23 32 19Q35 16 40 16L56 17Q61 17 64 20Q67 24 67 28Q65 66 65 104Q65 122 67 132Q70 141 75 145Q80 148 90 148Q104 148 116 138Q128 128 139 105Q141 101 146 99Q150 97 154 99' },
    'す': { shape: 'M79 114Q83 118 89 118Q95 118 99 114Q103 111 103 106Q103 100 99 97Q95 94 89 94Q83 94 79 97Q75 100 75 106Q75 111 79 114M138 30L177 30Q181 30 185 33Q188 36 188 41L188 48Q188 53 185 56Q181 60 177 60L138 60Q136 60 136 61L136 94Q136 95 137 97Q143 110 143 124Q143 153 126 168Q110 184 71 188Q66 189 63 186Q59 183 58 178L56 169Q55 164 58 161Q61 157 65 157Q81 155 89 153Q96 151 100 149Q103 147 105 143Q105 143 105 143Q105 142 105 142L105 142L105 142Q94 146 84 146Q64 146 52 135Q40 124 40 106Q40 87 52 76Q65 66 86 66Q92 66 99 68L100 68Q100 68 100 67L100 61Q100 60 98 60L23 60Q19 60 15 56Q12 53 12 48L12 41Q12 36 15 33Q19 30 23 30L98 30Q100 30 100 28L100 23Q100 18 103 15Q107 12 111 12L125 12Q129 12 133 15Q136 18 136 23L136 28Q136 30 138 30' },
    'せ': { shape: 'M176 43Q181 43 184 47Q188 50 188 54L188 64Q188 68 185 72Q182 75 177 75L164 76Q162 76 162 78L162 107Q162 123 155 130Q148 137 134 137Q123 137 103 133Q99 132 96 128Q93 124 94 120L96 109Q97 105 101 102Q105 99 109 100Q118 101 122 101Q125 101 126 100Q127 99 127 94L127 79Q127 77 126 77Q120 77 111 78Q101 78 93 78Q85 78 78 78Q76 78 76 80L76 134Q76 143 78 146Q81 150 87 152Q93 153 108 153Q130 153 156 150Q161 150 164 153Q168 156 168 160L169 171Q170 176 167 179Q164 183 159 183Q131 186 108 186Q80 186 66 181Q52 177 46 166Q40 155 40 134L40 81Q40 79 39 79Q36 79 31 79Q25 79 23 79Q18 79 15 76Q12 72 12 68L12 58Q12 54 15 50Q18 47 23 47Q26 47 31 47Q36 47 39 47Q40 47 40 45L40 29Q40 25 44 21Q47 18 52 18L65 18Q69 18 73 21Q76 25 76 29L76 45Q76 46 78 46Q85 46 93 46Q101 46 111 46Q120 45 126 45Q127 45 127 43L127 25Q127 21 131 17Q134 14 139 14L151 14Q155 14 159 17Q162 21 162 25L162 42Q162 44 164 44Q166 44 170 44Q174 44 176 43' },
    'そ': { shape: 'M186 84L186 94Q187 98 183 102Q180 106 176 106L126 109Q124 109 123 110Q114 116 109 123Q104 130 104 136Q104 143 110 147Q117 150 132 150Q145 150 159 148Q163 147 167 150Q171 153 171 157L173 168Q173 173 170 176Q168 180 163 181Q150 183 132 183Q64 183 64 141Q64 125 77 113Q77 113 77 113Q77 112 77 112L26 116Q22 117 18 113Q14 110 14 106L14 96Q14 92 17 88Q20 84 24 84Q47 82 64 75Q80 67 106 50L106 49Q106 49 106 49L55 49Q51 49 47 46Q44 42 44 38L44 28Q44 24 47 20Q51 17 55 17L155 17Q159 17 163 20Q166 24 166 28L166 38Q166 43 163 48Q161 52 156 55Q132 70 117 78Q117 78 117 78Q117 78 117 78L174 74Q178 73 182 77Q186 80 186 84' },
    'た': { shape: 'M169 74Q173 74 177 77Q180 81 180 85L180 94Q180 98 177 102Q174 105 169 105Q143 105 110 108Q105 108 101 105Q98 102 97 98L97 89Q97 85 100 81Q103 77 108 77Q142 74 169 74M183 161L184 171Q184 176 182 179Q179 183 174 184Q158 186 143 186Q114 186 96 175Q79 164 79 147Q79 136 89 125Q96 117 108 121L116 124Q119 125 120 129Q121 133 118 136Q115 140 115 143Q115 148 122 151Q129 154 143 154Q158 154 170 152Q175 151 178 154Q182 157 183 161M142 66L82 66Q80 66 80 68Q69 126 53 178Q51 183 47 185Q43 188 38 187L24 183Q20 182 17 179Q15 175 17 170Q32 122 43 68Q43 66 42 66L31 66Q26 66 23 63Q19 59 19 55L19 45Q19 41 23 37Q26 34 31 34L48 34Q49 34 50 32Q50 31 51 28Q51 25 51 23Q52 19 56 16Q60 13 64 13L78 14Q83 14 85 18Q88 22 87 26Q87 27 87 29Q87 31 86 32Q86 34 88 34L142 34Q146 34 150 37Q153 41 153 45L153 55Q153 59 150 63Q146 66 142 66' },
    'ち': { shape: 'M97 35L171 35Q175 35 179 38Q182 42 182 46L182 55Q182 60 179 63Q175 67 171 67L90 67Q89 67 88 69Q85 80 83 86L83 87L83 87Q100 83 114 83Q142 83 157 96Q172 109 172 133Q172 157 151 172Q131 187 96 187Q76 187 55 183Q50 182 48 178Q45 174 46 170L48 160Q49 155 53 153Q57 150 61 151Q81 155 96 155Q114 155 124 148Q134 142 134 131Q134 115 112 115Q92 115 75 124Q64 130 54 126L43 121Q38 119 37 115Q35 111 37 107Q47 84 51 69Q52 67 50 67L29 67Q25 67 21 63Q18 60 18 55L18 46Q18 42 21 38Q25 35 29 35L57 35Q59 35 59 33Q60 27 61 24Q61 19 65 16Q69 13 73 13L87 14Q91 15 94 18Q97 21 97 26Q97 27 96 30Q96 32 96 33Q95 35 97 35' },
    'つ': { shape: 'M107 26Q185 26 185 91Q185 131 155 152Q126 173 62 174Q57 175 54 171Q50 168 50 163L49 150Q49 145 52 142Q55 139 59 138Q91 138 110 132Q129 127 136 118Q144 109 144 95Q144 78 134 70Q125 63 103 63Q83 63 32 73Q27 74 23 72Q20 69 19 65L15 51Q14 46 17 42Q19 38 24 37Q80 26 107 26' },
    'て': { shape: 'M172 21Q176 21 180 24Q183 27 184 32L184 43Q184 48 181 51Q178 55 173 55Q135 59 115 73Q96 87 96 107Q96 124 107 134Q119 144 138 144Q144 144 150 143Q155 143 158 146Q162 148 163 153L164 165Q165 170 162 174Q159 177 154 178Q145 179 136 179Q99 179 77 161Q55 142 55 111Q55 98 63 83Q71 68 84 58Q85 58 85 57Q85 57 84 57Q56 58 27 58Q23 58 19 55Q16 51 16 47L16 36Q16 31 19 28Q23 24 27 24Q105 24 172 21' },
    'と': { shape: 'M171 155L172 167Q173 172 170 175Q167 179 162 180Q134 184 102 184Q28 184 28 132Q28 106 55 86Q57 85 56 83Q50 57 46 31Q45 27 48 23Q50 19 55 18L71 16Q76 15 80 18Q84 21 85 25Q89 49 93 64Q93 66 95 65Q120 55 155 47Q159 46 163 48Q167 51 168 55L170 67Q171 72 169 76Q166 80 162 81Q115 92 91 105Q68 119 68 130Q68 140 76 145Q84 150 102 150Q129 150 158 146Q163 145 167 148Q170 151 171 155' },
    'な': { shape: 'M109 158Q116 158 119 155Q122 151 123 140Q123 138 121 138Q115 134 109 134Q101 134 97 138Q93 141 93 146Q93 152 97 155Q101 158 109 158M179 39Q184 39 187 43Q190 47 189 52L188 61Q187 66 184 69Q180 71 175 71Q166 70 160 69Q159 69 159 71L159 123Q159 125 160 126Q171 133 184 146Q188 150 188 154Q188 159 185 163L178 170Q175 173 170 174Q166 174 162 171Q161 170 159 168Q157 166 156 165Q155 164 154 165Q143 188 109 188Q84 188 70 177Q57 166 57 146Q57 127 70 116Q84 104 109 104Q115 104 121 106Q123 106 123 105L123 48Q123 43 126 40Q129 36 134 37Q159 37 179 39M97 68L73 68Q72 68 71 70Q59 117 45 157Q43 161 39 163Q34 165 30 164L18 160Q14 158 12 154Q10 150 11 146Q26 105 35 70Q36 68 34 68L24 68Q19 68 16 65Q13 62 13 57L13 48Q13 43 16 40Q19 36 24 36L42 36Q44 36 44 35Q46 26 47 21Q48 17 52 14Q56 11 61 12L72 13Q77 14 80 17Q82 21 81 26Q81 27 80 30Q80 33 79 35Q79 36 81 36L97 36Q102 36 105 40Q109 43 109 48L109 57Q109 62 105 65Q102 68 97 68' },
    'に': { shape: 'M101 29L165 29Q169 29 173 32Q176 36 176 40L176 51Q176 55 173 59Q169 62 165 62L101 62Q96 62 93 59Q89 55 89 51L89 40Q89 36 93 32Q96 29 101 29M40 17L55 19Q60 19 62 23Q65 27 64 31Q57 63 57 100Q57 137 64 169Q65 173 62 177Q60 181 55 181L40 183Q36 183 32 180Q28 178 27 173Q19 139 19 100Q19 61 27 27Q28 22 32 19Q36 17 40 17M179 149L181 160Q181 165 179 168Q176 172 171 173Q153 177 133 177Q104 177 88 165Q71 154 71 134Q71 127 76 117Q80 107 88 97Q91 94 96 93Q101 93 105 96L113 102Q117 105 117 109Q118 114 115 118Q108 126 108 131Q108 137 114 140Q120 143 133 143Q148 143 166 140Q171 139 174 142Q178 145 179 149' },
    'ぬ': { shape: 'M146 151Q147 149 145 148Q142 146 138 146Q135 146 133 148Q130 150 130 153Q130 155 132 157Q134 159 136 159Q143 159 146 151M93 73Q93 72 92 72Q92 71 92 71Q83 73 75 76Q74 76 74 78Q76 85 80 97Q80 98 81 98Q81 98 81 98Q89 82 93 73M48 145Q52 145 58 137Q59 135 59 134Q53 117 48 102Q48 102 47 102Q47 102 47 102Q42 112 42 123Q42 129 43 135Q44 140 45 142Q47 145 48 145M183 145Q189 153 190 153Q192 157 192 162Q191 167 187 170L180 176Q177 178 173 178Q169 177 167 174Q166 173 165 174Q152 187 136 187Q121 187 110 177Q100 168 100 153Q100 138 111 128Q121 119 138 119Q144 119 148 119Q150 120 150 118L150 111Q150 100 145 92Q139 83 130 78Q128 77 128 78Q107 129 86 155Q65 181 48 181Q30 181 19 166Q8 151 8 123Q8 86 34 62Q35 61 35 59Q34 57 32 49Q30 40 29 36Q28 31 30 27Q33 23 37 22L47 20Q52 19 56 21Q60 24 61 29Q61 31 62 35Q64 40 64 41Q64 43 66 43Q83 37 102 37L105 37Q106 37 107 35L111 22Q113 18 117 15Q121 13 125 14L137 16Q141 16 144 20Q146 24 145 29Q144 31 143 36Q141 41 141 42Q140 44 142 44Q162 53 174 71Q186 89 186 111Q186 127 182 141Q182 143 183 145' },
    'ね': { shape: 'M144 139Q145 138 144 137Q137 130 130 130Q123 130 120 133Q116 136 116 140Q116 145 119 148Q123 151 128 151Q135 151 139 149Q142 146 144 139M182 136Q184 138 186 141Q189 145 190 146Q192 150 192 155Q191 159 188 163L181 168Q178 171 174 171Q169 170 167 167Q166 165 165 167Q150 181 128 181Q108 181 96 170Q84 159 84 141Q84 123 96 112Q108 101 128 101Q138 101 146 104Q147 105 147 104Q147 80 143 73Q138 66 126 66Q118 66 108 73Q97 79 79 96Q78 97 78 98L78 176Q78 180 75 184Q71 187 67 187L56 187Q51 187 48 184Q44 180 44 176L44 133Q44 133 44 133Q43 132 43 133L36 141Q33 144 28 144Q23 145 20 141L12 134Q8 130 8 126Q8 121 11 117Q29 97 43 83Q44 82 44 80L44 71Q44 69 42 69L22 69Q17 69 14 66Q10 62 10 58L10 50Q10 46 14 42Q17 39 22 39L42 39Q44 39 44 37L44 24Q44 20 48 16Q51 13 56 13L67 13Q71 13 75 16Q78 20 78 24L78 49Q78 51 80 50Q105 31 128 31Q158 31 171 48Q184 65 184 107Q184 122 182 133Q181 135 182 136' },
    'の': { shape: 'M50 131Q55 142 58 142Q61 142 65 134Q69 127 74 107Q79 88 84 59Q84 58 84 58Q83 57 83 57Q65 63 56 77Q46 90 46 110Q46 121 50 131M108 20Q143 20 167 42Q190 65 190 100Q190 132 175 153Q159 174 133 180Q128 181 124 178Q120 175 119 171L117 159Q116 154 118 150Q121 147 125 145Q154 135 154 100Q154 84 146 72Q138 61 124 56Q122 55 122 57Q116 94 110 118Q103 142 95 155Q87 168 78 173Q70 178 58 178Q40 178 25 158Q10 138 10 110Q10 70 37 45Q64 20 108 20' }
};

// =============================================
//  LETTER DATA
// =============================================

const DATA = {

    hiragana: {
        label:    'Hiragana',
        subtitle: 'ひらがな · 46 characters',
        glyph:    'あ',
        color:    '#c43c22',
        bg:       'rgba(196, 60, 34, 0.08)',
        type:     'syllabary',
        rows: [
            [{c:'あ',r:'a'},  {c:'い',r:'i'},  {c:'う',r:'u'},   {c:'え',r:'e'},  {c:'お',r:'o'}],
            [{c:'か',r:'ka'}, {c:'き',r:'ki'}, {c:'く',r:'ku'},  {c:'け',r:'ke'}, {c:'こ',r:'ko'}],
            [{c:'さ',r:'sa'}, {c:'し',r:'shi'},{c:'す',r:'su'},  {c:'せ',r:'se'}, {c:'そ',r:'so'}],
            [{c:'た',r:'ta'}, {c:'ち',r:'chi'},{c:'つ',r:'tsu'}, {c:'て',r:'te'}, {c:'と',r:'to'}],
            [{c:'な',r:'na'}, {c:'に',r:'ni'}, {c:'ぬ',r:'nu'},  {c:'ね',r:'ne'}, {c:'の',r:'no'}],
            [{c:'は',r:'ha'}, {c:'ひ',r:'hi'}, {c:'ふ',r:'fu'},  {c:'へ',r:'he'}, {c:'ほ',r:'ho'}],
            [{c:'ま',r:'ma'}, {c:'み',r:'mi'}, {c:'む',r:'mu'},  {c:'め',r:'me'}, {c:'も',r:'mo'}],
            [{c:'や',r:'ya'}, null,             {c:'ゆ',r:'yu'},  null,            {c:'よ',r:'yo'}],
            [{c:'ら',r:'ra'}, {c:'り',r:'ri'}, {c:'る',r:'ru'},  {c:'れ',r:'re'}, {c:'ろ',r:'ro'}],
            [{c:'わ',r:'wa'}, null,             null,             null,            {c:'を',r:'wo'}],
        ],
        extra: [{c:'ん', r:'n'}]
    },

    katakana: {
        label:    'Katakana',
        subtitle: 'カタカナ · 46 characters',
        glyph:    'ア',
        color:    '#2d754b',
        bg:       'rgba(45, 117, 75, 0.08)',
        type:     'syllabary',
        rows: [
            [{c:'ア',r:'a'},  {c:'イ',r:'i'},  {c:'ウ',r:'u'},   {c:'エ',r:'e'},  {c:'オ',r:'o'}],
            [{c:'カ',r:'ka'}, {c:'キ',r:'ki'}, {c:'ク',r:'ku'},  {c:'ケ',r:'ke'}, {c:'コ',r:'ko'}],
            [{c:'サ',r:'sa'}, {c:'シ',r:'shi'},{c:'ス',r:'su'},  {c:'セ',r:'se'}, {c:'ソ',r:'so'}],
            [{c:'タ',r:'ta'}, {c:'チ',r:'chi'},{c:'ツ',r:'tsu'}, {c:'テ',r:'te'}, {c:'ト',r:'to'}],
            [{c:'ナ',r:'na'}, {c:'ニ',r:'ni'}, {c:'ヌ',r:'nu'},  {c:'ネ',r:'ne'}, {c:'ノ',r:'no'}],
            [{c:'ハ',r:'ha'}, {c:'ヒ',r:'hi'}, {c:'フ',r:'fu'},  {c:'ヘ',r:'he'}, {c:'ホ',r:'ho'}],
            [{c:'マ',r:'ma'}, {c:'ミ',r:'mi'}, {c:'ム',r:'mu'},  {c:'メ',r:'me'}, {c:'モ',r:'mo'}],
            [{c:'ヤ',r:'ya'}, null,             {c:'ユ',r:'yu'},  null,            {c:'ヨ',r:'yo'}],
            [{c:'ラ',r:'ra'}, {c:'リ',r:'ri'}, {c:'ル',r:'ru'},  {c:'レ',r:'re'}, {c:'ロ',r:'ro'}],
            [{c:'ワ',r:'wa'}, null,             null,             null,            {c:'ヲ',r:'wo'}],
        ],
        extra: [{c:'ン', r:'n'}]
    },

    kanji: {
        label:    'Kanji',
        subtitle: '漢字 · JLPT N5 Essentials',
        glyph:    '漢',
        color:    '#b57314',
        bg:       'rgba(181, 115, 20, 0.08)',
        type:     'kanji',
        chars: [
            {c:'日', r:'nichi / jitsu', m:'sun · day'},
            {c:'月', r:'getsu / tsuki', m:'moon · month'},
            {c:'火', r:'ka / hi',       m:'fire'},
            {c:'水', r:'sui / mizu',    m:'water'},
            {c:'木', r:'moku / ki',     m:'tree · wood'},
            {c:'金', r:'kin / kane',    m:'gold · money'},
            {c:'土', r:'do / tsuchi',   m:'earth · soil'},
            {c:'人', r:'jin / hito',    m:'person'},
            {c:'大', r:'dai / oo',      m:'big · large'},
            {c:'小', r:'shoo / chii',   m:'small · little'},
            {c:'山', r:'san / yama',    m:'mountain'},
            {c:'川', r:'sen / kawa',    m:'river'},
            {c:'田', r:'ta / da',       m:'rice field'},
            {c:'子', r:'ko / shi',      m:'child'},
            {c:'女', r:'joo / onna',    m:'woman'},
            {c:'男', r:'dan / otoko',   m:'man'},
            {c:'上', r:'joo / ue',      m:'up · above'},
            {c:'下', r:'ka / shita',    m:'down · below'},
            {c:'中', r:'chuu / naka',   m:'middle · inside'},
            {c:'口', r:'koo / kuchi',   m:'mouth'},
            {c:'耳', r:'ji / mimi',     m:'ear'},
            {c:'目', r:'moku / me',     m:'eye'},
            {c:'手', r:'shu / te',      m:'hand'},
            {c:'足', r:'soku / ashi',   m:'foot · leg'},
            {c:'学', r:'gaku',          m:'study · learn'},
            {c:'校', r:'koo',           m:'school'},
            {c:'先', r:'sen',           m:'previous · ahead'},
            {c:'生', r:'sei',           m:'life · birth'},
            {c:'年', r:'nen / toshi',   m:'year'},
            {c:'本', r:'hon',           m:'book · origin'},
            {c:'国', r:'koku / kuni',   m:'country'},
            {c:'語', r:'go',            m:'language · word'},
            {c:'私', r:'shi / watashi', m:'I · private'},
            {c:'何', r:'ka / nani',     m:'what'},
            {c:'時', r:'ji / toki',     m:'time · hour'},
            {c:'分', r:'fun / bun',     m:'minute · part'},
            {c:'円', r:'en',            m:'yen · circle'},
            {c:'百', r:'hyaku',         m:'hundred'},
            {c:'千', r:'sen',           m:'thousand'},
            {c:'万', r:'man',           m:'ten thousand'},
        ]
    },

    phrases: {
        label:    'Phrases',
        subtitle: 'フレーズ · Everyday Japanese',
        glyph:    '話',
        color:    '#b5476d',
        bg:       'rgba(181, 71, 109, 0.08)',
        type:     'phrases',
        list: [
            {jp:'おはようございます',          roma:'Ohayou gozaimasu',           en:'Good morning (formal)'},
            {jp:'おはよう',                    roma:'Ohayou',                     en:'Good morning (casual)'},
            {jp:'こんにちは',                  roma:'Konnichiwa',                 en:'Hello / Good afternoon'},
            {jp:'こんばんは',                  roma:'Konbanwa',                   en:'Good evening'},
            {jp:'さようなら',                  roma:'Sayounara',                  en:'Goodbye'},
            {jp:'ありがとうございます',        roma:'Arigatou gozaimasu',         en:'Thank you (formal)'},
            {jp:'ありがとう',                  roma:'Arigatou',                   en:'Thank you (casual)'},
            {jp:'すみません',                  roma:'Sumimasen',                  en:'Excuse me / Sorry'},
            {jp:'ごめんなさい',                roma:'Gomennasai',                 en:'I am sorry'},
            {jp:'はい',                        roma:'Hai',                        en:'Yes'},
            {jp:'いいえ',                      roma:'Iie',                        en:'No'},
            {jp:'わかりません',                roma:'Wakarimasen',                en:'I don\'t understand'},
            {jp:'もう一度お願いします',        roma:'Mou ichido onegaishimasu',   en:'Please say that again'},
            {jp:'名前は何ですか',              roma:'Namae wa nan desu ka?',      en:'What is your name?'},
            {jp:'私の名前は___です',           roma:'Watashi no namae wa ___ desu', en:'My name is ___'},
            {jp:'どこですか',                  roma:'Doko desu ka?',              en:'Where is it?'},
            {jp:'いくらですか',                roma:'Ikura desu ka?',             en:'How much is it?'},
            {jp:'お願いします',                roma:'Onegaishimasu',              en:'Please'},
            {jp:'おいしい',                    roma:'Oishii',                     en:'Delicious'},
            {jp:'好きです',                    roma:'Suki desu',                  en:'I like it'},
        ]
    }
};

// =============================================
//  CATEGORY SELECTION
// =============================================

let activeCategory = null;

/**
 * Press a card to expand that same card in place; press it again (or its
 * Collapse pill) to fold it back. Everything stays inside #letters-grid,
 * so there is no separate panel or tab bar swap.
 */
function toggleLetterCard(category, cardEl) {
    if (activeCategory === category) {
        closePanel();
        return;
    }
    openLetterCard(category, cardEl);
}

function openLetterCard(category, cardEl) {
    const grid = document.getElementById('letters-grid');
    if (!grid || !cardEl) return;

    activeCategory = category;
    grid.classList.add('is-expanded');

    const cards = [...grid.querySelectorAll('.letter-card')];
    let railIndex = 0;

    cards.forEach(card => {
        const isActive = card === cardEl;
        card.classList.toggle('is-expanded', isActive);
        card.classList.remove('rail-1', 'rail-2', 'rail-3');
        card.setAttribute('aria-expanded', String(isActive));

        const full = card.querySelector('.kana-full, .kanji-full, .phrases-full');
        if (full) full.setAttribute('aria-hidden', String(!isActive));

        if (!isActive) {
            railIndex += 1;
            card.classList.add('rail-' + railIndex);
        }
    });

    // On tablet / phone the open card jumps to the top of the grid, so make
    // sure it is actually on screen after the reflow.
    setTimeout(() => {
        const r = cardEl.getBoundingClientRect();
        if (r.top < 80 || r.bottom > window.innerHeight + 20) {
            cardEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, 80);

    requestAnimationFrame(updateLetterPeeks);
}

/** Fold the open card back into the four-card landing grid. */
function closePanel(silent = false) {
    const grid = document.getElementById('letters-grid');
    if (!grid) return;

    const previous = grid.querySelector('.letter-card.is-expanded');

    grid.classList.remove('is-expanded');
    grid.querySelectorAll('.letter-card').forEach(card => {
        card.classList.remove('is-expanded', 'rail-1', 'rail-2', 'rail-3');
        card.setAttribute('aria-expanded', 'false');
        const full = card.querySelector('.kana-full, .kanji-full, .phrases-full');
        if (full) full.setAttribute('aria-hidden', 'true');
    });
    activeCategory = null;

    if (previous && !silent) {
        const r = previous.getBoundingClientRect();
        if (r.top < 80 || r.bottom > window.innerHeight) {
            previous.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }

    requestAnimationFrame(updateLetterPeeks);
}

// =============================================
//  LETTERS LANDING — KANA PREVIEWS
// =============================================

/** Arrange a kana chart for the compact landing preview (10 rows × 5 columns). */
function kanaPeekRows(kana) {
    const rows = kana.rows.map(row => row.slice());
    const extra = (kana.extra || [])[0];
    if (extra && rows.length) {
        // Tuck ん / ン into the last row after を, like a printed gojūon chart.
        const last = rows[rows.length - 1];
        const kept = last.filter(Boolean);
        rows[rows.length - 1] = [kept[0] || null, null, null, kept[1] || null, extra];
    }
    return rows;
}

/** Build the cells of a kana preview grid from the same DATA used by the full chart. */
function renderKanaPeek(kana) {
    let html = '';
    kanaPeekRows(kana).forEach(row => {
        row.forEach(cell => {
            html += cell
                ? `<span class="kana-tile"><b>${cell.c}</b><i>${cell.r}</i></span>`
                : `<span class="kana-tile is-blank"></span>`;
        });
    });
    return html;
}

/** Show as many whole rows as the card has room for, so no row is cut in half. */
function updateLetterPeeks() {
    const minRow = 34;
    document.querySelectorAll('#letters-grid .kana-peek').forEach(peek => {
        const grid = peek.querySelector('.kana-peek-grid');
        const head = peek.querySelector('.kana-peek-head');
        if (!grid || !grid.children.length || !peek.clientHeight) return;

        const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
        const room = peek.clientHeight - (head ? head.offsetHeight + 5 : 0);
        const rows = Math.max(1, Math.floor((room + gap) / (minRow + gap)));
        [...grid.children].forEach((tile, i) => { tile.hidden = i >= rows * 5; });
    });
}

/** Full 46-kana chart for the expanded card: two 5 x 5 blocks of large tiles. */
function renderKanaFull(kana) {
    const rows = kanaPeekRows(kana);
    const head = '<div class="kana-peek-head"><span>a</span><span>i</span><span>u</span><span>e</span><span>o</span></div>';

    const block = list => `<div class="kana-full-block">${head}<div class="kana-full-grid">${
        list.map(row => row.map(cell => cell
            ? `<span class="kana-tile"><b>${cell.c}</b><i>${cell.r}</i></span>`
            : `<span class="kana-tile is-blank"></span>`).join('')).join('')
    }</div></div>`;

    return `<div class="kana-full-blocks">${block(rows.slice(0, 5))}${block(rows.slice(5))}</div>`;
}

/** All 40 N5 kanji, shown inside the expanded Kanji card. */
function renderKanjiFull(data) {
    return `<div class="kanji-grid">${data.chars.map(k => `
        <div class="kanji-cell">
            <span class="char">${k.c}</span>
            <span class="reading">${k.r}</span>
            <span class="meaning">${k.m}</span>
        </div>`).join('')}</div>`;
}

/** All 20 phrases as tiles, shown inside the expanded Phrases card. */
function renderPhrasesFull(data) {
    return `<div class="phrases-grid">${data.list.map(p => `
        <div class="phrase-tile">
            <span class="pt-jp">${p.jp}</span>
            <span class="pt-roma">${p.roma}</span>
            <span class="pt-en">${p.en}</span>
        </div>`).join('')}</div>`;
}

function initLettersPage() {
    [['hiragana', 'peek-hiragana', 'full-hiragana'], ['katakana', 'peek-katakana', 'full-katakana']].forEach(([key, peekId, fullId]) => {
        const peek = document.getElementById(peekId);
        if (peek) peek.innerHTML = renderKanaPeek(DATA[key]);
        const full = document.getElementById(fullId);
        if (full) full.innerHTML = renderKanaFull(DATA[key]);
    });

    const fullKanji = document.getElementById('full-kanji');
    if (fullKanji) fullKanji.innerHTML = renderKanjiFull(DATA.kanji);
    const fullPhrases = document.getElementById('full-phrases');
    if (fullPhrases) fullPhrases.innerHTML = renderPhrasesFull(DATA.phrases);

    const peeks = document.querySelectorAll('#letters-grid .kana-peek');
    if (window.ResizeObserver) {
        const observer = new ResizeObserver(() => updateLetterPeeks());
        peeks.forEach(peek => observer.observe(peek));
    }
    window.addEventListener('resize', updateLetterPeeks);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(updateLetterPeeks);
    requestAnimationFrame(updateLetterPeeks);

    // Let keyboard users expand / collapse a card with Enter or Space.
    document.querySelectorAll('#letters-grid .letter-card').forEach(card => {
        card.addEventListener('keydown', ev => {
            if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault();
                card.click();
            }
        });
    });
}

// =============================================
//  TRY JAPANESE — KANA ENGINE
// =============================================

/** Romaji -> Kana map, built from the Hiragana data plus digraphs. */
const ROMAJI_TO_KANA = (() => {
    const map = {};

    const add = (roma, kana) => { if (!map[roma]) map[roma] = kana; };

    DATA.hiragana.rows.forEach(row => row.forEach(cell => {
        if (cell) add(cell.r, cell.c);
    }));
    DATA.hiragana.extra.forEach(cell => add(cell.r, cell.c));

    // Voiced and semi-voiced sounds
    const voiced = {
        ga:'が', gi:'ぎ', gu:'ぐ', ge:'げ', go:'ご',
        za:'ざ', ji:'じ', zu:'ず', ze:'ぜ', zo:'ぞ',
        da:'だ', di:'ぢ', du:'づ', de:'で', do:'ど',
        ba:'ば', bi:'び', bu:'ぶ', be:'べ', bo:'ぼ',
        pa:'ぱ', pi:'ぴ', pu:'ぷ', pe:'ぺ', po:'ぽ',
        vu:'ゔ'
    };
    Object.keys(voiced).forEach(k => add(k, voiced[k]));

    // Combined sounds (kya, sha, ja...)
    const digraphs = {
        kya:'きゃ', kyu:'きゅ', kyo:'きょ',
        gya:'ぎゃ', gyu:'ぎゅ', gyo:'ぎょ',
        sha:'しゃ', shu:'しゅ', sho:'しょ', sya:'しゃ', syu:'しゅ', syo:'しょ',
        ja:'じゃ', ju:'じゅ', jo:'じょ', jya:'じゃ', jyu:'じゅ', jyo:'じょ',
        zya:'じゃ', zyu:'じゅ', zyo:'じょ',
        cha:'ちゃ', chu:'ちゅ', cho:'ちょ', cya:'ちゃ', cyu:'ちゅ', cyo:'ちょ',
        tya:'ちゃ', tyu:'ちゅ', tyo:'ちょ',
        nya:'にゃ', nyu:'にゅ', nyo:'にょ',
        hya:'ひゃ', hyu:'ひゅ', hyo:'ひょ',
        bya:'びゃ', byu:'びゅ', byo:'びょ',
        pya:'ぴゃ', pyu:'ぴゅ', pyo:'ぴょ',
        mya:'みゃ', myu:'みゅ', myo:'みょ',
        rya:'りゃ', ryu:'りゅ', ryo:'りょ',
        fa:'ふぁ', fi:'ふぃ', fe:'ふぇ', fo:'ふぉ'
    };
    Object.keys(digraphs).forEach(k => add(k, digraphs[k]));

    // Explicit favourites
    add('wo', 'を');
    add('n', 'ん');

    return map;
})();

/** Reverse map (Kana -> Romaji), preferring the standard reading. */
const KANA_TO_ROMAJI = (() => {
    const map = {};
    Object.keys(ROMAJI_TO_KANA).forEach(roma => {
        const kana = ROMAJI_TO_KANA[roma];
        if (map[kana] === undefined) map[kana] = roma;
    });
    return map;
})();

const SMALL_KANA = {
    'あ':'ぁ','い':'ぃ','う':'ぅ','え':'ぇ','お':'ぉ',
    'や':'ゃ','ゆ':'ゅ','よ':'ょ','つ':'っ','わ':'ゎ'
};

/** Convert katakana to hiragana (for matching and display). */
function kataToHira(text) {
    return text.replace(/[\u30a1-\u30f6]/g, ch =>
        String.fromCharCode(ch.charCodeAt(0) - 0x60)
    );
}

/** Convert hiragana to katakana (for katakana typing practice). */
function hiraToKata(text) {
    return text.replace(/[\u3041-\u3096]/g, ch =>
        String.fromCharCode(ch.charCodeAt(0) + 0x60)
    );
}

/** Convert a typed romaji string into kana, leaving anything else untouched. */
function romajiToKana(source) {
    const s = source.toLowerCase();
    let out = '';
    let i = 0;

    while (i < s.length) {
        const ch = s[i];

        // Already kana or kanji or punctuation: keep it
        if (!/[a-z]/.test(ch)) { out += source[i]; i++; continue; }

        // Double consonant -> small tsu (kk, tt, ss...)
        if (i + 1 < s.length && s[i] === s[i + 1] && /[bcdfghjklmpqrstvwxyz]/.test(ch)) {
            out += 'っ'; i++; continue;
        }

        // Try the longest syllable match first
        let matched = false;
        for (let len = 4; len >= 2; len--) {
            if (i + len > s.length) continue;
            const chunk = s.substr(i, len);
            if (ROMAJI_TO_KANA[chunk]) {
                out += ROMAJI_TO_KANA[chunk];
                i += len;
                matched = true;
                break;
            }
        }
        if (matched) continue;

        // Lone "n" handling
        if (ch === 'n') {
            const next = s[i + 1];
            if (next === undefined) { out += 'n'; i++; continue; }   // keep pending
            if (next === 'n') {
                // "nn" is ん, unless a vowel follows (nni -> んに)
                const after = s[i + 2];
                out += 'ん';
                i += (after && /[aiueoy]/.test(after)) ? 1 : 2;
                continue;
            }
            if (/[bcdfghjklmpqrstvwxz]/.test(next)) { out += 'ん'; i++; continue; }
            out += 'n'; i++; continue;
        }

        // Single kana
        if (ROMAJI_TO_KANA[ch]) { out += ROMAJI_TO_KANA[ch]; i++; continue; }

        // Unknown letter: keep as typed
        out += source[i]; i++;
    }

    return out;
}

/** Convert kana back into readable romaji for the helper line. */
function kanaToRomaji(text) {
    const s = kataToHira(text);
    let out = '';
    let i = 0;

    while (i < s.length) {
        const ch = s[i];

        if (ch === 'っ') {
            const next = KANA_TO_ROMAJI[s.substr(i + 1, 2)] || KANA_TO_ROMAJI[s[i + 1]] || '';
            if (/^[bcdfghjklmnpqrstvwxyz]/.test(next)) out += next[0];
            i++; continue;
        }
        if (ch === 'ー') { out += '-'; i++; continue; }

        const pair = s.substr(i, 2);
        if (KANA_TO_ROMAJI[pair]) { out += KANA_TO_ROMAJI[pair]; i += 2; continue; }

        if (KANA_TO_ROMAJI[ch]) { out += KANA_TO_ROMAJI[ch]; i++; continue; }

        out += ch; i++;
    }

    return out;
}

/** dakuten / handakuten maps for the on-screen marks */
const DAKUTEN = { 'か':'が','き':'ぎ','く':'ぐ','け':'げ','こ':'ご','さ':'ざ','し':'じ','す':'ず','せ':'ぜ','そ':'ぞ','た':'だ','ち':'ぢ','つ':'づ','て':'で','と':'ど','は':'ば','ひ':'び','ふ':'ぶ','へ':'べ','ほ':'ぼ','う':'ゔ' };
const HANDAKUTEN = { 'は':'ぱ','ひ':'ぴ','ふ':'ぷ','へ':'ぺ','ほ':'ぽ' };

// Katakana versions of the two maps above
[DAKUTEN, HANDAKUTEN].forEach(src => {
    Object.keys(src).forEach(k => {
        const kk = String.fromCharCode(k.charCodeAt(0) + 0x60);
        const vk = String.fromCharCode(src[k].charCodeAt(0) + 0x60);
        src[kk] = vk;
    });
});

// =============================================
//  TRY JAPANESE — WORD DICTIONARY
// =============================================

const DICTIONARY = [
    // Greetings and everyday phrases
    { kana:'おはようございます', roma:'ohayou gozaimasu', en:'Good morning (polite)' },
    { kana:'おはよう', roma:'ohayou', en:'Good morning' },
    { kana:'こんにちは', roma:'konnichiwa', en:'Hello / Good afternoon' },
    { kana:'こんにちわ', roma:'konnichiwa', en:'Hello / Good afternoon' },
    { kana:'こんばんは', roma:'konbanwa', en:'Good evening' },
    { kana:'おやすみなさい', roma:'oyasuminasai', en:'Good night (polite)' },
    { kana:'おやすみ', roma:'oyasumi', en:'Good night' },
    { kana:'さようなら', roma:'sayounara', en:'Goodbye' },
    { kana:'またね', roma:'matane', en:'See you later' },
    { kana:'じゃあね', roma:'jaane', en:'See ya' },
    { kana:'ありがとうございます', roma:'arigatou gozaimasu', en:'Thank you very much' },
    { kana:'ありがとう', roma:'arigatou', en:'Thank you' },
    { kana:'すみません', roma:'sumimasen', en:'Excuse me / Sorry' },
    { kana:'ごめんなさい', roma:'gomen nasai', en:'I am sorry' },
    { kana:'はい', roma:'hai', en:'Yes' },
    { kana:'いいえ', roma:'iie', en:'No' },
    { kana:'どうぞ', roma:'douzo', en:'Please / Go ahead' },
    { kana:'おねがいします', kanji:'お願いします', roma:'onegaishimasu', en:'Please (a request)' },
    { kana:'いただきます', roma:'itadakimasu', en:'Thanks for the meal (before eating)' },
    { kana:'ごちそうさま', roma:'gochisousama', en:'Thank you for the meal' },
    { kana:'はじめまして', roma:'hajimemashite', en:'Nice to meet you' },
    { kana:'よろしくおねがいします', kanji:'よろしくお願いします', roma:'yoroshiku onegaishimasu', en:'Nice to meet you / Please treat me well' },
    { kana:'おげんきですか', kanji:'お元気ですか', roma:'ogenki desu ka', en:'How are you?' },
    { kana:'げんきです', kanji:'元気です', roma:'genki desu', en:'I am fine' },
    { kana:'なまえはなんですか', kanji:'名前は何ですか', roma:'namae wa nan desu ka', en:'What is your name?' },
    { kana:'いくらですか', roma:'ikura desu ka', en:'How much is it?' },
    { kana:'どこですか', roma:'doko desu ka', en:'Where is it?' },
    { kana:'わかりません', roma:'wakarimasen', en:'I do not understand' },
    { kana:'わかりました', roma:'wakarimashita', en:'I understand' },
    { kana:'だいじょうぶ', kanji:'大丈夫', roma:'daijoubu', en:'It is okay' },
    { kana:'がんばって', roma:'ganbatte', en:'Do your best!' },
    { kana:'すきです', kanji:'好きです', roma:'suki desu', en:'I like it' },
    { kana:'だいすき', kanji:'大好き', roma:'daisuki', en:'I love it' },
    { kana:'おいしいです', roma:'oishii desu', en:'It is delicious' },
    { kana:'かわいいですね', kanji:'可愛いですね', roma:'kawaii desu ne', en:'It is cute, is it not?' },

    // Sentences
    { kana:'わたしはにほんごをべんきょうします', kanji:'私は日本語を勉強します', roma:'watashi wa nihongo wo benkyou shimasu', en:'I study Japanese' },
    { kana:'わたしわにほんごをべんきょうします', kanji:'私は日本語を勉強します', roma:'watashi wa nihongo wo benkyou shimasu', en:'I study Japanese' },
    { kana:'にほんごをべんきょうします', kanji:'日本語を勉強します', roma:'nihongo wo benkyou shimasu', en:'I study Japanese' },
    { kana:'ほんをよみます', kanji:'本を読みます', roma:'hon wo yomimasu', en:'I read a book' },
    { kana:'にほんへいきます', kanji:'日本へ行きます', roma:'nihon e ikimasu', en:'I go to Japan' },
    { kana:'ともだちです', kanji:'友達です', roma:'tomodachi desu', en:'It is a friend' },

    // People and family
    { kana:'わたし', kanji:'私', en:'I / me' },
    { kana:'ひと', kanji:'人', en:'person' },
    { kana:'おとこ', kanji:'男', en:'man' },
    { kana:'おんな', kanji:'女', en:'woman' },
    { kana:'こども', kanji:'子供', en:'child' },
    { kana:'ともだち', kanji:'友達', en:'friend' },
    { kana:'かぞく', kanji:'家族', en:'family' },
    { kana:'おかあさん', kanji:'お母さん', en:'mother' },
    { kana:'おとうさん', kanji:'お父さん', en:'father' },
    { kana:'あに', kanji:'兄', en:'older brother' },
    { kana:'あね', kanji:'姉', en:'older sister' },
    { kana:'おとうと', kanji:'弟', en:'younger brother' },
    { kana:'いもうと', kanji:'妹', en:'younger sister' },
    { kana:'せんせい', kanji:'先生', en:'teacher' },
    { kana:'がくせい', kanji:'学生', en:'student' },
    { kana:'なまえ', kanji:'名前', en:'name' },

    // Animals and nature
    { kana:'ねこ', kanji:'猫', en:'cat' },
    { kana:'いぬ', kanji:'犬', en:'dog' },
    { kana:'とり', kanji:'鳥', en:'bird' },
    { kana:'さかな', kanji:'魚', en:'fish' },
    { kana:'うま', kanji:'馬', en:'horse' },
    { kana:'うし', kanji:'牛', en:'cow' },
    { kana:'くま', kanji:'熊', en:'bear' },
    { kana:'やま', kanji:'山', en:'mountain' },
    { kana:'かわ', kanji:'川', en:'river' },
    { kana:'うみ', kanji:'海', en:'sea' },
    { kana:'そら', kanji:'空', en:'sky' },
    { kana:'つき', kanji:'月', en:'moon / month' },
    { kana:'たいよう', kanji:'太陽', en:'sun' },
    { kana:'ほし', kanji:'星', en:'star' },
    { kana:'あめ', kanji:'雨', en:'rain' },
    { kana:'ゆき', kanji:'雪', en:'snow' },
    { kana:'かぜ', kanji:'風', en:'wind' },
    { kana:'はな', kanji:'花', en:'flower' },
    { kana:'き', kanji:'木', en:'tree' },
    { kana:'みず', kanji:'水', en:'water' },
    { kana:'ひ', kanji:'火', en:'fire' },

    // Places and things
    { kana:'にほん', kanji:'日本', en:'Japan' },
    { kana:'にほんご', kanji:'日本語', en:'Japanese language' },
    { kana:'えいご', kanji:'英語', en:'English language' },
    { kana:'ことば', kanji:'言葉', en:'word / language' },
    { kana:'がっこう', kanji:'学校', en:'school' },
    { kana:'えき', kanji:'駅', en:'train station' },
    { kana:'まち', kanji:'町', en:'town' },
    { kana:'みち', kanji:'道', en:'road' },
    { kana:'いえ', kanji:'家', en:'house / home' },
    { kana:'ほん', kanji:'本', en:'book' },
    { kana:'つくえ', kanji:'机', en:'desk' },
    { kana:'いす', kanji:'椅子', en:'chair' },
    { kana:'えんぴつ', kanji:'鉛筆', en:'pencil' },
    { kana:'かみ', kanji:'紙', en:'paper' },
    { kana:'でんわ', kanji:'電話', en:'telephone' },
    { kana:'くるま', kanji:'車', en:'car' },
    { kana:'でんしゃ', kanji:'電車', en:'train' },
    { kana:'じてんしゃ', kanji:'自転車', en:'bicycle' },
    { kana:'ひこうき', kanji:'飛行機', en:'airplane' },
    { kana:'ふね', kanji:'船', en:'boat' },
    { kana:'おかね', kanji:'お金', en:'money' },
    { kana:'しごと', kanji:'仕事', en:'work / job' },
    { kana:'べんきょう', kanji:'勉強', en:'study' },
    { kana:'しゅくだい', kanji:'宿題', en:'homework' },
    { kana:'えいが', kanji:'映画', en:'movie' },
    { kana:'おんがく', kanji:'音楽', en:'music' },

    // Food
    { kana:'ごはん', kanji:'ご飯', en:'rice / meal' },
    { kana:'おちゃ', kanji:'お茶', en:'tea' },
    { kana:'たまご', kanji:'卵', en:'egg' },
    { kana:'にく', kanji:'肉', en:'meat' },
    { kana:'やさい', kanji:'野菜', en:'vegetable' },
    { kana:'くだもの', kanji:'果物', en:'fruit' },
    { kana:'りんご', kanji:'林檎', en:'apple' },
    { kana:'みかん', kanji:'蜜柑', en:'orange' },
    { kana:'いちご', kanji:'苺', en:'strawberry' },
    { kana:'すし', kanji:'寿司', en:'sushi' },
    { kana:'おいしい', kanji:'美味しい', en:'delicious' },
    { kana:'おはし', kanji:'お箸', en:'chopsticks' },
    { kana:'コーヒー', roma:'koohii', alt:['こおひい'], en:'coffee' },
    { kana:'パン', roma:'pan', alt:['ぱん'], en:'bread' },
    { kana:'ラーメン', roma:'raamen', alt:['らあめん','らーめん'], en:'ramen' },

    // Verbs and adjectives
    { kana:'たべる', kanji:'食べる', en:'to eat' },
    { kana:'のむ', kanji:'飲む', en:'to drink' },
    { kana:'いく', kanji:'行く', en:'to go' },
    { kana:'くる', kanji:'来る', en:'to come' },
    { kana:'みる', kanji:'見る', en:'to see / watch' },
    { kana:'きく', kanji:'聞く', en:'to listen / ask' },
    { kana:'はなす', kanji:'話す', en:'to speak' },
    { kana:'よむ', kanji:'読む', en:'to read' },
    { kana:'かく', kanji:'書く', en:'to write' },
    { kana:'まなぶ', kanji:'学ぶ', en:'to learn' },
    { kana:'すき', kanji:'好き', en:'to like' },
    { kana:'きらい', kanji:'嫌い', en:'to dislike' },
    { kana:'げんき', kanji:'元気', en:'healthy / energetic' },
    { kana:'かわいい', kanji:'可愛い', en:'cute' },
    { kana:'きれい', kanji:'綺麗', en:'beautiful / clean' },
    { kana:'おおきい', kanji:'大きい', en:'big' },
    { kana:'ちいさい', kanji:'小さい', en:'small' },
    { kana:'あたらしい', kanji:'新しい', en:'new' },
    { kana:'ふるい', kanji:'古い', en:'old' },
    { kana:'たかい', kanji:'高い', en:'expensive / tall' },
    { kana:'やすい', kanji:'安い', en:'cheap' },
    { kana:'おもしろい', kanji:'面白い', en:'interesting' },
    { kana:'むずかしい', kanji:'難しい', en:'difficult' },
    { kana:'かんたん', kanji:'簡単', en:'easy' },

    // Time and numbers
    { kana:'いま', kanji:'今', en:'now' },
    { kana:'きょう', kanji:'今日', en:'today' },
    { kana:'あした', kanji:'明日', en:'tomorrow' },
    { kana:'きのう', kanji:'昨日', en:'yesterday' },
    { kana:'あさ', kanji:'朝', en:'morning' },
    { kana:'ひる', kanji:'昼', en:'noon' },
    { kana:'よる', kanji:'夜', en:'night' },
    { kana:'じかん', kanji:'時間', en:'time / hour' },
    { kana:'いち', kanji:'一', en:'one' },
    { kana:'に', kanji:'二', en:'two' },
    { kana:'さん', kanji:'三', en:'three' },
    { kana:'よん', kanji:'四', en:'four' },
    { kana:'ご', kanji:'五', en:'five' },
    { kana:'ろく', kanji:'六', en:'six' },
    { kana:'なな', kanji:'七', en:'seven' },
    { kana:'はち', kanji:'八', en:'eight' },
    { kana:'きゅう', kanji:'九', en:'nine' },
    { kana:'じゅう', kanji:'十', en:'ten' },
    { kana:'ひゃく', kanji:'百', en:'hundred' },
];

// =============================================
//  VOCABULARY — DICTIONARY & PHRASEBOOK
// =============================================

// Curated everyday sentences. `kana` holds the reading (omit when it is the
// same as `jp`). Add new phrases here and the Vocabulary page picks them up.
const PHRASEBOOK = [
    {
        id: 'greetings', name: 'Greetings & Basics', jp: 'あいさつ', icon: 'bx-happy',
        phrases: [
            { id: 'g-ohayou', jp: 'おはようございます。', kana: '', roma: 'Ohayou gozaimasu.', en: 'Good morning.', note: 'Add ございます for politeness; おはよう is the casual version.' },
            { id: 'g-konnichiwa', jp: 'こんにちは。', kana: '', roma: 'Konnichiwa.', en: 'Hello. / Good afternoon.', note: 'Used from late morning until early evening.' },
            { id: 'g-konbanwa', jp: 'こんばんは。', kana: '', roma: 'Konbanwa.', en: 'Good evening.' },
            { id: 'g-hajimemashite', jp: 'はじめまして。よろしくお願いします。', kana: 'はじめまして。よろしくおねがいします。', roma: 'Hajimemashite. Yoroshiku onegaishimasu.', en: 'Nice to meet you.', note: 'Say this the first time you meet someone.' },
            { id: 'g-ogenki', jp: 'お元気ですか。', kana: 'おげんきですか。', roma: 'O-genki desu ka?', en: 'How are you?' },
            { id: 'g-genki', jp: '元気です。ありがとうございます。', kana: 'げんきです。ありがとうございます。', roma: 'Genki desu. Arigatou gozaimasu.', en: "I'm well, thank you." },
            { id: 'g-arigatou', jp: 'ありがとうございます。', kana: '', roma: 'Arigatou gozaimasu.', en: 'Thank you very much.', note: 'ありがとう (arigatou) is the casual version.' },
            { id: 'g-sumimasen', jp: 'すみません。', kana: '', roma: 'Sumimasen.', en: 'Excuse me. / I\'m sorry.', note: 'Also used to call a server or get someone\'s attention.' },
            { id: 'g-gomen', jp: 'ごめんなさい。', kana: '', roma: 'Gomen nasai.', en: "I'm sorry.", note: 'A plain apology. すみません is a little more formal.' },
            { id: 'g-sayounara', jp: 'さようなら。', kana: '', roma: 'Sayounara.', en: 'Goodbye.', note: 'またね (mata ne) is a friendly "see you later".' },
            { id: 'g-mataashita', jp: 'また明日。', kana: 'またあした。', roma: 'Mata ashita.', en: 'See you tomorrow.' }
        ]
    },
    {
        id: 'travel', name: 'Getting Around', jp: '道案内', icon: 'bx-trip',
        phrases: [
            { id: 't-eki', jp: '駅はどこですか。', kana: 'えきはどこですか。', roma: 'Eki wa doko desu ka?', en: 'Where is the station?' },
            { id: 't-toire', jp: 'トイレはどこですか。', kana: '', roma: 'Toire wa doko desu ka?', en: 'Where is the restroom?' },
            { id: 't-densha', jp: 'この電車は東京に行きますか。', kana: 'このでんしゃはとうきょうにいきますか。', roma: 'Kono densha wa Toukyou ni ikimasu ka?', en: 'Does this train go to Tokyo?' },
            { id: 't-ikura', jp: '東京駅までいくらですか。', kana: 'とうきょうえきまでいくらですか。', roma: 'Toukyou eki made ikura desu ka?', en: 'How much is it to Tokyo Station?' },
            { id: 't-kippu', jp: '切符はどこで買えますか。', kana: 'きっぷはどこでかえますか。', roma: 'Kippu wa doko de kaemasu ka?', en: 'Where can I buy a ticket?' },
            { id: 't-orimasu', jp: 'ここで降ります。', kana: 'ここでおります。', roma: 'Koko de orimasu.', en: "I'm getting off here." },
            { id: 't-massugu', jp: 'まっすぐ行ってください。', kana: 'まっすぐいってください。', roma: 'Massugu itte kudasai.', en: 'Please go straight.' },
            { id: 't-hidarite', jp: '左手にあります。', kana: 'ひだりてにあります。', roma: 'Hidarite ni arimasu.', en: "It's on the left." },
            { id: 't-chizu', jp: '地図を見せてもらえますか。', kana: 'ちずをみせてもらえますか。', roma: 'Chizu o misete moraemasu ka?', en: 'Could you show me on the map?' },
            { id: 't-takushii', jp: 'タクシーを呼んでください。', kana: 'タクシーをよんでください。', roma: 'Takushii o yonde kudasai.', en: 'Please call a taxi.' },
            { id: 't-kuukou', jp: '空港まで行きたいです。', kana: 'くうこうまでいきたいです。', roma: 'Kuukou made ikitai desu.', en: 'I want to go to the airport.' }
        ]
    },
    {
        id: 'eating', name: 'Eating Out', jp: '食事', icon: 'bx-bowl-hot',
        phrases: [
            { id: 'e-osusume', jp: 'おすすめは何ですか。', kana: 'おすすめはなんですか。', roma: 'Osusume wa nan desu ka?', en: 'What do you recommend?' },
            { id: 'e-kore', jp: 'これをください。', kana: '', roma: 'Kore o kudasai.', en: 'This one, please.', note: 'Point to what you want on the menu when you say it.' },
            { id: 'e-menyuu', jp: 'メニューを見せてください。', kana: 'メニューをみせてください。', roma: 'Menyuu o misete kudasai.', en: 'Please show me the menu.' },
            { id: 'e-mizu', jp: 'お水をください。', kana: 'おみずをください。', roma: 'O-mizu o kudasai.', en: 'Water, please.' },
            { id: 'e-kaikei', jp: 'お会計をお願いします。', kana: 'おかいけいをおねがいします。', roma: 'O-kaikei o onegaishimasu.', en: 'The check, please.' },
            { id: 'e-oishii', jp: 'とてもおいしいです。', kana: '', roma: 'Totemo oishii desu.', en: "It's very delicious." },
            { id: 'e-karaku', jp: '辛くしないでください。', kana: 'からくしないでください。', roma: 'Karaku shinaide kudasai.', en: "Please don't make it spicy." },
            { id: 'e-mochikaeri', jp: '持ち帰りできますか。', kana: 'もちかえりできますか。', roma: 'Mochikaeri dekimasu ka?', en: 'Can I get this to go?' },
            { id: 'e-gochisousama', jp: 'ごちそうさまでした。', kana: '', roma: 'Gochisousama deshita.', en: 'Thank you for the meal.', note: 'Say it after eating; いただきます is said before a meal.' },
            { id: 'e-yoyaku', jp: '予約をしたいです。', kana: 'よやくをしたいです。', roma: 'Yoyaku o shitai desu.', en: "I'd like to make a reservation." }
        ]
    },
    {
        id: 'shopping', name: 'Shopping', jp: '買い物', icon: 'bx-shopping-bag',
        phrases: [
            { id: 's-ikura', jp: 'いくらですか。', kana: '', roma: 'Ikura desu ka?', en: 'How much is it?' },
            { id: 's-yasuku', jp: 'もう少し安くなりますか。', kana: 'もうすこしやすくなりますか。', roma: 'Mou sukoshi yasuku narimasu ka?', en: 'Can you make it a little cheaper?' },
            { id: 's-shichaku', jp: '試着してもいいですか。', kana: 'しちゃくしてもいいですか。', roma: 'Shichaku shite mo ii desu ka?', en: 'May I try this on?' },
            { id: 's-iro', jp: '他の色はありますか。', kana: 'ほかのいろはありますか。', roma: 'Hoka no iro wa arimasu ka?', en: 'Do you have another color?' },
            { id: 's-saizu', jp: '大きいサイズはありますか。', kana: 'おおきいサイズはありますか。', roma: 'Ooki saizu wa arimasu ka?', en: 'Do you have a larger size?' },
            { id: 's-kaado', jp: 'カードで払えますか。', kana: 'カードではらえますか。', roma: 'Kaado de haraemasu ka?', en: 'Can I pay by card?' },
            { id: 's-fukuro', jp: '袋をください。', kana: 'ふくろをください。', roma: 'Fukuro o kudasai.', en: 'A bag, please.' },
            { id: 's-miteiru', jp: '見ているだけです。', kana: 'みているだけです。', roma: 'Mite iru dake desu.', en: "I'm just looking.", note: 'A handy reply when a shopkeeper asks if you need help.' },
            { id: 's-menzei', jp: '免税できますか。', kana: 'めんぜいできますか。', roma: 'Menzei dekimasu ka?', en: 'Is this tax-free?' },
            { id: 's-ryoushuusho', jp: '領収書をください。', kana: 'りょうしゅうしょをください。', roma: 'Ryoushuusho o kudasai.', en: 'A receipt, please.' }
        ]
    },
    {
        id: 'daily', name: 'Daily Life', jp: '毎日', icon: 'bx-home',
        phrases: [
            { id: 'd-onaka', jp: 'お腹がすきました。', kana: 'おなかがすきました。', roma: 'Onaka ga sukimashita.', en: "I'm hungry." },
            { id: 'd-tsukare', jp: '疲れました。', kana: 'つかれました。', roma: 'Tsukaremashita.', en: "I'm tired." },
            { id: 'd-tenki', jp: '今日はいい天気ですね。', kana: 'きょうはいいてんきですね。', roma: 'Kyou wa ii tenki desu ne.', en: "The weather is nice today, isn't it?" },
            { id: 'd-ame', jp: '明日は雨が降るそうです。', kana: 'あしたはあめがふるそうです。', roma: 'Ashita wa ame ga furu sou desu.', en: 'I hear it will rain tomorrow.' },
            { id: 'd-nihongo', jp: '少し日本語が話せます。', kana: 'すこしにほんごがはなせます。', roma: 'Sukoshi nihongo ga hanasemasu.', en: 'I can speak a little Japanese.' },
            { id: 'd-shashin', jp: '写真を撮ってもらえますか。', kana: 'しゃしんをとってもらえますか。', roma: 'Shashin o totte moraemasu ka?', en: 'Could you take a photo of me?' },
            { id: 'd-kiwotsukete', jp: '気をつけてね。', kana: 'きをつけてね。', roma: 'Ki o tsukete ne.', en: 'Take care.', note: 'Casual and friendly. Add ください to make it a polite request.' },
            { id: 'd-odaiji', jp: 'お大事に。', kana: 'おだいじに。', roma: 'O-daiji ni.', en: 'Get well soon.', note: 'Say this to someone who is sick or injured.' },
            { id: 'd-renraku', jp: 'また連絡します。', kana: 'またれんらくします。', roma: 'Mata renraku shimasu.', en: "I'll get in touch again." },
            { id: 'd-tetsudai', jp: '手伝いましょうか。', kana: 'てつだいましょうか。', roma: 'Tetsudaimashou ka?', en: 'Shall I help you?' },
            { id: 'd-yasunde', jp: 'ゆっくり休んでください。', kana: 'ゆっくりやすんでください。', roma: 'Yukkuri yasunde kudasai.', en: 'Please get some rest.' }
        ]
    },
    {
        id: 'learning', name: 'Learning Japanese', jp: '勉強', icon: 'bx-book-open',
        phrases: [
            { id: 'l-mouichido', jp: 'すみません、もう一度お願いします。', kana: 'すみません、もういちどおねがいします。', roma: 'Sumimasen, mou ichido onegaishimasu.', en: 'Sorry, could you say that again?' },
            { id: 'l-yukkuri', jp: 'ゆっくり話してください。', kana: 'ゆっくりはなしてください。', roma: 'Yukkuri hanashite kudasai.', en: 'Please speak slowly.' },
            { id: 'l-nanto', jp: 'これは日本語で何と言いますか。', kana: 'これはにほんごでなんといいますか。', roma: 'Kore wa nihongo de nan to iimasu ka?', en: 'How do you say this in Japanese?', note: 'Swap これ for それ (that) or あれ (that over there).' },
            { id: 'l-korewa', jp: 'これは何ですか。', kana: 'これはなんですか。', roma: 'Kore wa nan desu ka?', en: 'What is this?' },
            { id: 'l-neko', jp: '「猫」はどう読みますか。', kana: '「ねこ」はどうよみますか。', roma: '"Neko" wa dou yomimasu ka?', en: 'How do you read this kanji?', note: '猫 is the kanji for ねこ (neko), meaning "cat".' },
            { id: 'l-kanji', jp: '漢字を書くのは難しいです。', kana: 'かんじをかくのはむずかしいです。', roma: 'Kanji o kaku no wa muzukashii desu.', en: 'Writing kanji is difficult.' },
            { id: 'l-benkyou', jp: '日本語を勉強しています。', kana: 'にほんごをべんきょうしています。', roma: 'Nihongo o benkyou shite imasu.', en: "I'm studying Japanese." },
            { id: 'l-imi', jp: '意味がわかりません。', kana: 'いみがわかりません。', roma: 'Imi ga wakarimasen.', en: "I don't understand the meaning." },
            { id: 'l-renshuu', jp: 'もう少し練習したいです。', kana: 'もうすこしれんしゅうしたいです。', roma: 'Mou sukoshi renshuu shitai desu.', en: 'I want to practice a little more.' },
            { id: 'l-ii', jp: 'いい練習になりました。', kana: 'いいれんしゅうになりました。', roma: 'Ii renshuu ni narimashita.', en: 'That was good practice.' },
            { id: 'l-itadakimasu', jp: '「いただきます」はどういう意味ですか。', kana: '「いただきます」はどういういみですか。', roma: '"Itadakimasu" wa dou iu imi desu ka?', en: 'What does "itadakimasu" mean?' }
        ]
    },
    {
        id: 'emergency', name: 'Emergencies', jp: '緊急時', icon: 'bx-shield',
        phrases: [
            { id: 'm-tasukete', jp: '助けてください。', kana: 'たすけてください。', roma: 'Tasukete kudasai!', en: 'Please help me!' },
            { id: 'm-byouin', jp: '病院はどこですか。', kana: 'びょういんはどこですか。', roma: 'Byouin wa doko desu ka?', en: 'Where is the hospital?' },
            { id: 'm-kibun', jp: '気分が悪いです。', kana: 'きぶんがわるいです。', roma: 'Kibun ga warui desu.', en: 'I feel sick.' },
            { id: 'm-kyuukyuusha', jp: '救急車を呼んでください。', kana: 'きゅうきゅうしゃをよんでください。', roma: 'Kyuukyuusha o yonde kudasai.', en: 'Please call an ambulance.' },
            { id: 'm-keisatsu', jp: '警察を呼んでください。', kana: 'けいさつをよんでください。', roma: 'Keisatsu o yonde kudasai.', en: 'Please call the police.' },
            { id: 'm-saifu', jp: '財布をなくしました。', kana: 'さいふをなくしました。', roma: 'Saifu o nakushimashita.', en: 'I lost my wallet.' }
        ]
    }
];

const VOCAB_PHRASE_CATS = [
    { id: 'all', name: 'All phrases', jp: 'すべて', icon: 'bx-grid' },
    ...PHRASEBOOK.map(({ id, name, jp, icon }) => ({ id, name, jp, icon }))
];

const VOCAB_WORDS = DICTIONARY.map((entry, index) => {
    const main = entry.kanji || entry.kana;
    return {
        ...entry,
        index,
        id: `w:${entry.kana}|${entry.kanji || ''}|${entry.en}`,
        main,
        reading: entry.kanji ? entry.kana : '',
        romaji: entry.roma || kanaToRomaji(entry.kana)
    };
});

const VOCAB_PHRASES = PHRASEBOOK.flatMap(cat => cat.phrases.map(phrase => ({
    ...phrase,
    id: `p:${phrase.id}`,
    catId: cat.id,
    catName: cat.name,
    catIcon: cat.icon,
    reading: phrase.kana && vocabNormJp(phrase.kana) !== vocabNormJp(phrase.jp) ? phrase.kana : ''
})));

const VOCAB_STORAGE_KEY = 'jll-vocab-learned-v1';
const VOCAB_IS_NARROW = typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(max-width: 700px)').matches
    : false;
const VOCAB_INITIAL_WORDS = VOCAB_IS_NARROW ? 8 : 24;
const VOCAB_INITIAL_PHRASES = VOCAB_IS_NARROW ? 6 : 12;
const VOCAB_WORD_STEP = 24;
const VOCAB_PHRASE_STEP = 12;

const vocabLearned = { words: new Set(), phrases: new Set() };
const vocabState = {
    query: '',
    dir: 'auto',          // 'auto' | 'en' | 'jp'
    learnedOnly: false,
    phraseCat: 'all',
    wordLimit: VOCAB_INITIAL_WORDS,
    phraseLimit: VOCAB_INITIAL_PHRASES
};

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

/** Normalise Japanese for searching (katakana → hiragana, no spaces/punctuation). */
function vocabNormJp(text) {
    return kataToHira(String(text || ''))
        .toLowerCase()
        .replace(/[\s、。,.!?！？・「」『』()（）"“”'’]/g, '');
}

/** Normalise Latin text for romaji searching (letters and digits only). */
function vocabNormRoma(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function vocabScorePlain(needle, haystack) {
    if (!needle || !haystack) return Infinity;
    if (haystack === needle) return 0;
    if (haystack.startsWith(needle)) return 1;
    if (haystack.includes(needle)) return 2;
    return Infinity;
}

function vocabScoreEnglish(needle, rawHaystack) {
    const hay = String(rawHaystack || '').toLowerCase();
    if (!hay) return Infinity;
    if (hay === needle) return 0;
    if (hay.startsWith(needle)) return 1;
    const words = hay.split(/[^a-z0-9']+/);
    if (words.includes(needle)) return 1.2;
    if (words.some(word => word.startsWith(needle))) return 1.5;
    if (hay.includes(needle)) return 2;
    return Infinity;
}

/** Work out which language fields a query should be matched against. */
function vocabDirFlags(rawQuery, dir) {
    const isJapaneseScript = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/.test(rawQuery);
    return {
        useJp: isJapaneseScript && dir !== 'en',
        useEn: !isJapaneseScript && dir !== 'jp',
        useRoma: !isJapaneseScript && dir !== 'en'
    };
}

/** English ⇄ Japanese dictionary search across English, romaji, kana and kanji. */
function searchVocabWords(rawQuery, dir) {
    const raw = String(rawQuery || '').trim();
    if (!raw) return VOCAB_WORDS.slice();

    const qLower = raw.toLowerCase();
    const qJp = vocabNormJp(raw);
    const qRoma = vocabNormRoma(raw);
    const { useJp, useEn, useRoma } = vocabDirFlags(raw, dir);
    const scored = [];

    VOCAB_WORDS.forEach(word => {
        let best = Infinity;

        if (useJp && qJp) {
            [word.kanji, word.kana, ...(word.alt || [])].forEach(field => {
                if (field) best = Math.min(best, vocabScorePlain(qJp, vocabNormJp(field)));
            });
        }
        if (useRoma && qRoma) {
            best = Math.min(best, vocabScorePlain(qRoma, vocabNormRoma(word.romaji)));
        }
        if (useEn) {
            best = Math.min(best, vocabScoreEnglish(qLower, word.en));
        }
        if (best !== Infinity) scored.push({ word, best });
    });

    scored.sort((a, b) => a.best - b.best || a.word.index - b.word.index);
    return scored.map(item => item.word);
}

/** Search the phrasebook, optionally inside a single category. */
function searchVocabPhrases(rawQuery, dir, categoryId) {
    const raw = String(rawQuery || '').trim();
    const category = categoryId || 'all';
    const pool = category === 'all' ? VOCAB_PHRASES : VOCAB_PHRASES.filter(p => p.catId === category);
    if (!raw) return pool.slice();

    const qLower = raw.toLowerCase();
    const qJp = vocabNormJp(raw);
    const qRoma = vocabNormRoma(raw);
    const { useJp, useEn, useRoma } = vocabDirFlags(raw, dir);
    const scored = [];

    pool.forEach((phrase, index) => {
        let best = Infinity;
        if (useJp && qJp) {
            best = Math.min(
                best,
                vocabScorePlain(qJp, vocabNormJp(phrase.jp)),
                vocabScorePlain(qJp, vocabNormJp(phrase.kana || ''))
            );
        }
        if (useRoma && qRoma) {
            best = Math.min(best, vocabScorePlain(qRoma, vocabNormRoma(phrase.roma)));
        }
        if (useEn) {
            best = Math.min(best, vocabScoreEnglish(qLower, phrase.en));
        }
        if (best !== Infinity) scored.push({ phrase, best, index });
    });

    scored.sort((a, b) => a.best - b.best || a.index - b.index);
    return scored.map(item => item.phrase);
}

function loadVocabLearned() {
    try {
        const saved = JSON.parse(localStorage.getItem(VOCAB_STORAGE_KEY) || '{}');
        vocabLearned.words = new Set(Array.isArray(saved.words) ? saved.words : []);
        vocabLearned.phrases = new Set(Array.isArray(saved.phrases) ? saved.phrases : []);
    } catch (err) {
        // Storage unavailable (private mode / blocked): progress just won't persist.
    }
}

function saveVocabLearned() {
    try {
        localStorage.setItem(VOCAB_STORAGE_KEY, JSON.stringify({
            words: [...vocabLearned.words],
            phrases: [...vocabLearned.phrases]
        }));
    } catch (err) {
        // Ignore storage failures — marking still works for this visit.
    }
}

function resetVocabLimits() {
    vocabState.wordLimit = VOCAB_INITIAL_WORDS;
    vocabState.phraseLimit = VOCAB_INITIAL_PHRASES;
}

function vocabEmptyHtml(hasQuery, kind) {
    const isWord = kind === 'word';
    const query = vocabState.query.trim();
    let title, body;

    if (vocabState.learnedOnly) {
        title = isWord ? 'No learned words here yet' : 'No learned phrases here yet';
        body = isWord
            ? 'Tap Learn on a word card and it will be saved here for quick review.'
            : 'Tap Learn on a phrase you want to remember and it will be saved here.';
    } else if (hasQuery) {
        title = isWord ? 'No words found' : 'No phrases found';
        body = isWord
            ? `Nothing matches “${escapeHtml(query)}”. Check the spelling, or try the other language.`
            : `No useful phrases match “${escapeHtml(query)}”. Try a simpler word like “where” or “please”.`;
    } else {
        title = isWord ? 'No words to show' : 'No phrases to show';
        body = 'Try another category or clear the search.';
    }

    return `
        <div class="vocab-empty${isWord ? '' : ' is-compact'}">
            <img class="empty-panda" src="mascot/panda-think.svg" width="96" height="96" alt="">
            <h3>${title}</h3>
            <p>${body}</p>
            <button type="button" class="vocab-empty-reset">Show all ${isWord ? 'words' : 'phrases'}</button>
        </div>`;
}

function vocabWordCardHtml(word) {
    const learned = vocabLearned.words.has(word.id);
    const sizeClass = word.main.length > 7 ? ' is-xlong' : word.main.length > 5 ? ' is-long' : '';
    const id = escapeHtml(word.id);
    return `
        <article class="vocab-card${learned ? ' is-learned' : ''}">
            <div class="vocab-card-top">
                <div class="vocab-jp">
                    <span class="vocab-main${sizeClass}" lang="ja">${escapeHtml(word.main)}</span>
                    ${word.reading ? `<span class="vocab-reading" lang="ja">${escapeHtml(word.reading)}</span>` : ''}
                </div>
                <button type="button" class="learn-toggle" data-kind="word" data-id="${id}" aria-pressed="${learned}" title="${learned ? 'Mark as not learned' : 'Mark as learned'}">
                    <i class='bx bx-check'></i><span>${learned ? 'Learned' : 'Learn'}</span>
                </button>
            </div>
            <p class="vocab-roma">${escapeHtml(word.romaji)}</p>
            <p class="vocab-en">${escapeHtml(word.en)}</p>
        </article>`;
}

function vocabPhraseCardHtml(phrase) {
    const learned = vocabLearned.phrases.has(phrase.id);
    const id = escapeHtml(phrase.id);
    return `
        <article class="phrase-card${learned ? ' is-learned' : ''}" data-cat-theme="${phrase.catId}">
            <div class="phrase-card-top">
                <span class="phrase-cat-tag"><i class='bx ${phrase.catIcon}'></i>${escapeHtml(phrase.catName)}</span>
                <button type="button" class="learn-toggle" data-kind="phrase" data-id="${id}" aria-pressed="${learned}" title="${learned ? 'Mark as not learned' : 'Mark as learned'}">
                    <i class='bx bx-check'></i><span>${learned ? 'Learned' : 'Learn'}</span>
                </button>
            </div>
            <p class="phrase-jp" lang="ja">${escapeHtml(phrase.jp)}</p>
            ${phrase.reading ? `<p class="phrase-kana" lang="ja">${escapeHtml(phrase.reading)}</p>` : ''}
            <p class="phrase-roma">${escapeHtml(phrase.roma)}</p>
            <p class="phrase-en">${escapeHtml(phrase.en)}</p>
            ${phrase.note ? `<p class="phrase-note"><i class='bx bx-sparkles'></i><span>${escapeHtml(phrase.note)}</span></p>` : ''}
        </article>`;
}

function renderPhraseCats() {
    const wrap = document.getElementById('phrase-cats');
    if (!wrap) return;

    wrap.innerHTML = VOCAB_PHRASE_CATS.map(cat => {
        let matches = searchVocabPhrases(vocabState.query, vocabState.dir, cat.id);
        if (vocabState.learnedOnly) matches = matches.filter(p => vocabLearned.phrases.has(p.id));
        const active = vocabState.phraseCat === cat.id;
        return `
            <button type="button" class="phrase-cat${active ? ' active' : ''}" data-cat="${cat.id}" data-cat-theme="${cat.id}" aria-pressed="${active}">
                <i class='bx ${cat.icon}'></i>
                <span>${escapeHtml(cat.name)}</span>
                <span class="phrase-cat-count">${matches.length}</span>
            </button>`;
    }).join('');
}

function renderVocab() {
    const wordGrid = document.getElementById('vocab-words-grid');
    if (!wordGrid) return;

    const rawQuery = vocabState.query;
    const query = rawQuery.trim();
    const hasQuery = query.length > 0;
    const dir = vocabState.dir;

    // ── Search controls ──
    const search = document.getElementById('vocab-search');
    const clearBtn = document.getElementById('vocab-clear');
    if (clearBtn) clearBtn.hidden = rawQuery.length === 0;
    if (search) {
        search.placeholder = dir === 'en'
            ? 'Type an English word or phrase…'
            : dir === 'jp'
                ? 'Type 日本語, kanji, or romaji…'
                : 'Search English or 日本語…';
    }
    document.querySelectorAll('.vocab-dir-btn').forEach(btn => {
        const active = btn.dataset.dir === dir;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
    });

    const learnedFilter = document.getElementById('vocab-learned-filter');
    if (learnedFilter) learnedFilter.setAttribute('aria-pressed', String(vocabState.learnedOnly));
    const learnedCount = document.getElementById('vocab-learned-count');
    if (learnedCount) learnedCount.textContent = String(vocabLearned.words.size + vocabLearned.phrases.size);

    // ── Dictionary words ──
    let words = searchVocabWords(query, dir);
    if (vocabState.learnedOnly) words = words.filter(word => vocabLearned.words.has(word.id));
    const shownWords = words.slice(0, vocabState.wordLimit);

    wordGrid.innerHTML = shownWords.length
        ? shownWords.map(vocabWordCardHtml).join('')
        : vocabEmptyHtml(hasQuery, 'word');

    const wordCount = document.getElementById('vocab-word-count');
    if (wordCount) {
        wordCount.textContent = hasQuery
            ? `${words.length} ${words.length === 1 ? 'match' : 'matches'}`
            : vocabState.learnedOnly
                ? `${words.length} learned ${words.length === 1 ? 'word' : 'words'}`
                : `${words.length} ${words.length === 1 ? 'word' : 'words'}`;
    }

    const wordsMore = document.getElementById('vocab-words-more');
    if (wordsMore) {
        const remaining = words.length - shownWords.length;
        wordsMore.hidden = remaining <= 0;
        if (wordsMore.parentElement) wordsMore.parentElement.hidden = remaining <= 0;
        if (remaining > 0) {
            wordsMore.innerHTML = `<i class='bx bx-chevron-down'></i> Show ${remaining} more ${remaining === 1 ? 'word' : 'words'}`;
        }
    }

    // ── Phrasebook ──
    renderPhraseCats();

    let phrases = searchVocabPhrases(query, dir, vocabState.phraseCat);
    if (vocabState.learnedOnly) phrases = phrases.filter(phrase => vocabLearned.phrases.has(phrase.id));
    const shownPhrases = phrases.slice(0, vocabState.phraseLimit);

    const phraseGrid = document.getElementById('vocab-phrases-grid');
    phraseGrid.innerHTML = shownPhrases.length
        ? shownPhrases.map(vocabPhraseCardHtml).join('')
        : vocabEmptyHtml(hasQuery, 'phrase');

    const phraseCount = document.getElementById('vocab-phrase-count');
    if (phraseCount) {
        phraseCount.textContent = hasQuery
            ? `${phrases.length} ${phrases.length === 1 ? 'match' : 'matches'}`
            : vocabState.learnedOnly
                ? `${phrases.length} learned ${phrases.length === 1 ? 'phrase' : 'phrases'}`
                : `${phrases.length} ${phrases.length === 1 ? 'phrase' : 'phrases'}`;
    }

    const phrasesMore = document.getElementById('vocab-phrases-more');
    if (phrasesMore) {
        const remaining = phrases.length - shownPhrases.length;
        phrasesMore.hidden = remaining <= 0;
        if (phrasesMore.parentElement) phrasesMore.parentElement.hidden = remaining <= 0;
        if (remaining > 0) {
            phrasesMore.innerHTML = `<i class='bx bx-chevron-down'></i> Show ${remaining} more ${remaining === 1 ? 'phrase' : 'phrases'}`;
        }
    }
}

function initVocabPage() {
    // Kanji shares the page but has its own handlers in initKanjiPage()
    const page = document.getElementById('vocab-panel-words');
    const search = document.getElementById('vocab-search');
    if (!page || !search) return;

    loadVocabLearned();

    const applySearchValue = value => {
        vocabState.query = value;
        if (value.trim()) vocabState.phraseCat = 'all';
        resetVocabLimits();
        renderVocab();
    };

    search.addEventListener('input', () => applySearchValue(search.value));

    const clearSearch = (resetFilters = false) => {
        search.value = '';
        vocabState.query = '';
        if (resetFilters) {
            vocabState.dir = 'auto';
            vocabState.learnedOnly = false;
            vocabState.phraseCat = 'all';
        }
        resetVocabLimits();
        renderVocab();
    };

    const clearBtn = document.getElementById('vocab-clear');
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            clearSearch();
            search.focus();
        });
    }

    page.querySelectorAll('.vocab-dir-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            vocabState.dir = btn.dataset.dir;
            resetVocabLimits();
            renderVocab();
        });
    });

    page.querySelectorAll('.vocab-suggest').forEach(btn => {
        btn.addEventListener('click', () => {
            search.value = btn.dataset.q;
            applySearchValue(btn.dataset.q);
            search.focus();
        });
    });

    const learnedFilter = document.getElementById('vocab-learned-filter');
    if (learnedFilter) {
        learnedFilter.addEventListener('click', () => {
            vocabState.learnedOnly = !vocabState.learnedOnly;
            resetVocabLimits();
            renderVocab();
        });
    }

    // One delegated listener for everything inside the rendered results.
    page.addEventListener('click', ev => {
        const target = ev.target instanceof Element ? ev.target : null;
        if (!target) return;

        const toggle = target.closest('.learn-toggle');
        if (toggle) {
            const kind = toggle.dataset.kind;
            const id = toggle.dataset.id;
            const set = kind === 'phrase' ? vocabLearned.phrases : vocabLearned.words;
            if (set.has(id)) set.delete(id); else set.add(id);
            playSound(set.has(id) ? 'correct' : 'undo');
            saveVocabLearned();
            renderVocab();

            // Keep keyboard focus on the same toggle after re-rendering.
            const again = [...page.querySelectorAll('.learn-toggle')]
                .find(btn => btn.dataset.kind === kind && btn.dataset.id === id);
            if (again) again.focus();
            else if (learnedFilter) learnedFilter.focus();
            return;
        }

        const catBtn = target.closest('.phrase-cat');
        if (catBtn) {
            vocabState.phraseCat = catBtn.dataset.cat;
            vocabState.phraseLimit = VOCAB_INITIAL_PHRASES;
            renderVocab();
            const again = [...page.querySelectorAll('.phrase-cat')].find(btn => btn.dataset.cat === catBtn.dataset.cat);
            if (again) again.focus();
            return;
        }

        const moreWords = target.closest('#vocab-words-more');
        if (moreWords) {
            vocabState.wordLimit += VOCAB_WORD_STEP;
            renderVocab();
            return;
        }

        const morePhrases = target.closest('#vocab-phrases-more');
        if (morePhrases) {
            vocabState.phraseLimit += VOCAB_PHRASE_STEP;
            renderVocab();
            return;
        }

        const reset = target.closest('.vocab-empty-reset');
        if (reset) {
            clearSearch(true);
            search.focus();
        }
    });

    // Press "/" anywhere on the Vocabulary page to jump into the search box.
    document.addEventListener('keydown', ev => {
        if (ev.key !== '/' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (!document.getElementById('page-vocab').classList.contains('active')) return;
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
        ev.preventDefault();
        (page.hidden ? document.getElementById('kanji-search') : search).focus();
    });

    renderVocab();
}

// =============================================
//  GAMES — GAME SHELF (entries with a "page" are playable)
// =============================================

// Placeholder cover art for each game (inline SVG on a solid colour band).
// currentColor is cream; class="ink" is the band colour, for marks on cream shapes.
// Swap any entry for a real <img> later without touching the card layout.
const GAME_ART = {
    'typing-test': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="28" cy="20" r="30" fill="currentColor" opacity="0.07"/>
            <text x="140" y="45" text-anchor="middle" font-size="28" font-weight="700" fill="currentColor">にほんご</text>
            <rect x="202" y="22" width="3" height="27" rx="1.5" fill="currentColor" opacity="0.6"/>
            <rect x="62" y="58" width="196" height="60" rx="12" fill="#fff" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/>
            ${[0, 1].map(row => Array.from({ length: 8 }, (_, i) =>
                `<rect x="${72 + i * 22.3}" y="${66 + row * 17}" width="19" height="13" rx="3.5" class="ink" fill="currentColor" opacity="${(i * 3 + row * 5) % 7 === 0 ? 0.85 : 0.15}"/>`).join('')).join('')}
            <rect x="110" y="101" width="100" height="10" rx="4" class="ink" fill="currentColor" opacity="0.28"/>
        </svg>`,
    'kana-match': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="290" cy="16" r="34" fill="currentColor" opacity="0.07"/>
            <circle cx="24" cy="114" r="26" fill="currentColor" opacity="0.06"/>
            <rect x="28" y="34" width="50" height="62" rx="11" fill="#fff" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/>
            <text x="53" y="77" text-anchor="middle" font-size="30" font-weight="700" class="ink" fill="currentColor">あ</text>
            <rect x="102" y="34" width="50" height="62" rx="11" fill="#fff" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/>
            <text x="127" y="76" text-anchor="middle" font-size="26" font-weight="700" fill="#201d18">A</text>
            <rect x="176" y="34" width="50" height="62" rx="11" fill="currentColor" opacity="0.28"/>
            <circle cx="201" cy="65" r="7" fill="currentColor" opacity="0.55"/>
            <rect x="250" y="34" width="50" height="62" rx="11" fill="currentColor" opacity="0.28"/>
            <circle cx="275" cy="65" r="7" fill="currentColor" opacity="0.55"/>
            <circle cx="90" cy="32" r="11" class="cut" fill="currentColor"/>
            <path d="M85 32.5 l3.4 3.6 l6.6 -7.2" class="ink" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
    'katakana-flash': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="44" cy="20" r="30" fill="currentColor" opacity="0.07"/>
            <g transform="rotate(-9 128 64)">
                <rect x="76" y="30" width="108" height="72" rx="12" fill="currentColor" opacity="0.25"/>
            </g>
            <g transform="rotate(5 130 66)">
                <rect x="86" y="34" width="108" height="72" rx="12" fill="currentColor" opacity="0.5"/>
            </g>
            <rect x="102" y="26" width="114" height="76" rx="13" fill="#fff" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.5"/>
            <text x="159" y="76" text-anchor="middle" font-size="40" font-weight="700" class="ink" fill="currentColor">カ</text>
            <text x="159" y="94" text-anchor="middle" font-size="10" font-weight="700" fill="#988f80" letter-spacing="1.6">KA</text>
            <g stroke="currentColor" stroke-width="3.5" stroke-linecap="round" opacity="0.55">
                <line x1="16" y1="46" x2="50" y2="46"/>
                <line x1="24" y1="64" x2="56" y2="64"/>
                <line x1="34" y1="82" x2="60" y2="82"/>
            </g>
            <g fill="currentColor">
                <path d="M284 52 l3.2 9.8 l9.8 3.2 l-9.8 3.2 l-3.2 9.8 l-3.2 -9.8 l-9.8 -3.2 l9.8 -3.2 z" opacity="0.8"/>
                <path d="M276 84 l2.4 7.2 l7.2 2.4 l-7.2 2.4 l-2.4 7.2 l-2.4 -7.2 l-7.2 -2.4 l7.2 -2.4 z" opacity="0.55"/>
                <path d="M246 88 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 z" opacity="0.65"/>
            </g>
        </svg>`,
    'speed-tap': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="284" cy="106" r="34" fill="currentColor" opacity="0.07"/>
            <circle cx="84" cy="64" r="40" fill="#fff" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.5"/>
            <circle cx="84" cy="64" r="29" class="ink" fill="currentColor" opacity="0.12"/>
            <text x="84" y="77" text-anchor="middle" font-size="34" font-weight="700" class="ink" fill="currentColor">ぬ</text>
            <path d="M118 32 A 36 36 0 0 1 133 57" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.6"/>
            <path d="M124 20 A 50 50 0 0 1 144 51" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.3"/>
            <rect x="162" y="38" width="132" height="14" rx="7" fill="currentColor" opacity="0.3"/>
            <rect x="162" y="38" width="78" height="14" rx="7" fill="currentColor"/>
            <circle cx="170" cy="80" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/>
            <path d="M170 75.5 v4.5 l3 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            <text x="187" y="86" font-size="18" font-weight="700" fill="currentColor">0:07</text>
            <g fill="currentColor">
                <circle cx="258" cy="80" r="2.8" opacity="0.3"/>
                <circle cx="271" cy="80" r="2.8" opacity="0.5"/>
                <circle cx="284" cy="80" r="2.8" opacity="0.75"/>
            </g>
        </svg>`,
    'kanji-meaning-match': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="36" cy="104" r="30" fill="currentColor" opacity="0.07"/>
            <rect x="42" y="24" width="92" height="82" rx="14" fill="#fff" stroke="currentColor" stroke-opacity="0.42" stroke-width="1.5"/>
            <text x="88" y="84" text-anchor="middle" font-size="46" font-weight="700" class="ink" fill="currentColor">漢</text>
            <line x1="142" y1="62" x2="162" y2="62" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="0.1 8" opacity="0.7"/>
            <rect x="166" y="44" width="118" height="36" rx="18" fill="currentColor"/>
            <text x="225" y="67" text-anchor="middle" font-size="14" font-weight="700" class="ink" fill="currentColor">meaning</text>
            <rect x="180" y="92" width="92" height="7" rx="3.5" fill="currentColor" opacity="0.45"/>
            <rect x="196" y="105" width="60" height="7" rx="3.5" fill="currentColor" opacity="0.3"/>
            <path d="M288 86 l2.8 8.2 l8.2 2.8 l-8.2 2.8 l-2.8 8.2 l-2.8 -8.2 l-8.2 -2.8 l8.2 -2.8 z" fill="currentColor" opacity="0.75"/>
        </svg>`,
    'radical-hunt': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="290" cy="18" r="30" fill="currentColor" opacity="0.07"/>
            <text x="74" y="78" text-anchor="middle" font-size="36" font-weight="600" fill="currentColor" opacity="0.75">語</text>
            <text x="234" y="78" text-anchor="middle" font-size="36" font-weight="600" fill="currentColor" opacity="0.75">話</text>
            <line x1="170" y1="80" x2="188" y2="98" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
            <circle cx="154" cy="64" r="32" fill="currentColor"/>
            <text x="154" y="78" text-anchor="middle" font-size="38" font-weight="700" class="ink" fill="currentColor">読</text>
            <path d="M284 50 v14 M277 57 h14" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
        </svg>`,
    'word-builder': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="262" cy="63" r="36" fill="#fff" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5"/>
            <path d="M230 54 l1 -34 l25 13 z" fill="currentColor"/>
            <path d="M294 54 l-1 -34 l-25 13 z" fill="currentColor"/>
            <circle cx="250" cy="60" r="2.6" fill="#201d18"/>
            <circle cx="274" cy="60" r="2.6" fill="#201d18"/>
            <path d="M258 69 l4 3 l4 -3" fill="none" stroke="#201d18" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            <g class="ink" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.75">
                <line x1="232" y1="68" x2="244" y2="69"/>
                <line x1="230" y1="76" x2="244" y2="74"/>
                <line x1="292" y1="68" x2="280" y2="69"/>
                <line x1="294" y1="76" x2="280" y2="74"/>
            </g>
            <rect x="26" y="38" width="48" height="56" rx="10" fill="#fff" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/>
            <text x="50" y="75" text-anchor="middle" font-size="27" font-weight="700" class="ink" fill="currentColor">ね</text>
            <rect x="82" y="38" width="48" height="56" rx="10" fill="#fff" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.5"/>
            <text x="106" y="75" text-anchor="middle" font-size="27" font-weight="700" class="ink" fill="currentColor">こ</text>
            <rect x="138" y="38" width="48" height="56" rx="10" fill="currentColor" opacity="0.1"/>
            <rect x="138" y="38" width="48" height="56" rx="10" fill="none" stroke="currentColor" stroke-opacity="0.5" stroke-width="1.8" stroke-dasharray="5 5"/>
            <text x="162" y="74" text-anchor="middle" font-size="24" font-weight="700" fill="currentColor" opacity="0.8">?</text>
            <path d="M194 66 h18 m-5 -5 l5 5 l-5 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>
        </svg>`,
    'memory-flip': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="26" cy="22" r="26" fill="currentColor" opacity="0.07"/>
            <rect x="30" y="30" width="52" height="68" rx="10" fill="currentColor" opacity="0.3"/>
            <circle cx="56" cy="64" r="10" fill="currentColor" opacity="0.6"/>
            <rect x="94" y="30" width="52" height="68" rx="10" fill="currentColor" opacity="0.3"/>
            <circle cx="120" cy="64" r="10" fill="currentColor" opacity="0.6"/>
            <rect x="160" y="26" width="52" height="68" rx="10" fill="#fff" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.5"/>
            <text x="186" y="73" text-anchor="middle" font-size="27" font-weight="700" class="ink" fill="currentColor">絵</text>
            <rect x="226" y="30" width="52" height="68" rx="10" fill="currentColor" opacity="0.3"/>
            <circle cx="252" cy="64" r="10" fill="currentColor" opacity="0.6"/>
            <path d="M284 104 l2.6 7.6 l7.6 2.6 l-7.6 2.6 l-2.6 7.6 l-2.6 -7.6 l-7.6 -2.6 l7.6 -2.6 z" fill="currentColor" opacity="0.7"/>
        </svg>`,
    'number-ninja': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="296" cy="106" r="30" fill="currentColor" opacity="0.07"/>
            <text x="68" y="84" text-anchor="middle" font-size="56" font-weight="700" fill="currentColor">三</text>
            <text x="68" y="105" text-anchor="middle" font-size="10" font-weight="700" letter-spacing="1.4" fill="currentColor">THREE</text>
            <rect x="136" y="42" width="148" height="44" rx="13" fill="#fff" stroke="currentColor" stroke-opacity="0.42" stroke-width="1.5"/>
            <text x="210" y="70" text-anchor="middle" font-size="21" font-weight="700" fill="#201d18">¥1,280</text>
            <circle cx="262" cy="101" r="11" fill="#fff" stroke="currentColor" stroke-width="2.4"/>
            <path d="M262 95 v6 l4 2.6" class="ink" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M124 16 l3 9 l9 3 l-9 3 l-3 9 l-3 -9 l-9 -3 l9 -3 z" fill="currentColor" opacity="0.75"/>
            <g fill="currentColor">
                <circle cx="158" cy="101" r="2.6" opacity="0.3"/>
                <circle cx="172" cy="101" r="2.6" opacity="0.45"/>
                <circle cx="186" cy="101" r="2.6" opacity="0.6"/>
            </g>
        </svg>`,
    'sentence-scramble': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="300" cy="24" r="30" fill="currentColor" opacity="0.07"/>
            <g fill="currentColor" opacity="0.22">
                <rect x="28" y="22" width="46" height="28" rx="8"/>
                <rect x="80" y="22" width="46" height="28" rx="8"/>
                <rect x="132" y="22" width="30" height="28" rx="8"/>
                <rect x="168" y="22" width="36" height="28" rx="8"/>
            </g>
            <g font-size="14" font-weight="600" fill="currentColor" text-anchor="middle">
                <text x="51" y="41">です</text>
                <text x="103" y="41">学生</text>
                <text x="147" y="41">は</text>
                <text x="186" y="41">私</text>
            </g>
            <path d="M40 58 v8 m-3.5 -3.5 l3.5 3.5 l3.5 -3.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>
            <g fill="currentColor">
                <rect x="32" y="74" width="42" height="30" rx="8"/>
                <rect x="80" y="74" width="34" height="30" rx="8"/>
                <rect x="120" y="74" width="52" height="30" rx="8"/>
                <rect x="178" y="74" width="50" height="30" rx="8"/>
            </g>
            <g font-size="14" font-weight="700" class="ink" fill="currentColor" text-anchor="middle">
                <text x="53" y="94">私</text>
                <text x="97" y="94">は</text>
                <text x="146" y="94">学生</text>
                <text x="203" y="94">です</text>
            </g>
            <circle cx="264" cy="89" r="14" fill="currentColor"/>
            <path d="M257.5 89.5 l4.4 4.6 l8 -8.8" class="ink" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
    'phrase-puzzle': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="18" cy="20" r="26" fill="currentColor" opacity="0.07"/>
            <g class="cut" fill="currentColor" stroke-width="2.5" stroke-linejoin="round">
                <rect x="24" y="46" width="58" height="48" rx="11"/>
                <circle cx="82" cy="70" r="8.5"/>
                <rect x="90" y="40" width="58" height="48" rx="11"/>
                <circle cx="148" cy="64" r="8.5"/>
                <rect x="156" y="34" width="58" height="48" rx="11"/>
                <circle cx="214" cy="58" r="8.5"/>
                <rect x="222" y="28" width="58" height="48" rx="11"/>
            </g>
            <g font-size="22" font-weight="700" class="ink" fill="currentColor" text-anchor="middle">
                <text x="53" y="77">お</text>
                <text x="119" y="71">は</text>
                <text x="185" y="65">よ</text>
                <text x="251" y="59">う</text>
            </g>
            <path d="M20 16 l2.8 8.2 l8.2 2.8 l-8.2 2.8 l-2.8 8.2 l-2.8 -8.2 l-8.2 -2.8 l8.2 -2.8 z" fill="currentColor" opacity="0.7"/>
            <circle cx="288" cy="94" r="11" fill="currentColor"/>
            <path d="M283 94.5 l3.4 3.6 l6.6 -7.2" class="ink" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`,
    'listening-bee': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="42" cy="106" r="28" fill="currentColor" opacity="0.07"/>
            <rect x="24" y="38" width="56" height="36" rx="11" fill="#fff" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5"/>
            <path d="M38 73 l-4 12 l13 -11 z" fill="#fff" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5" stroke-linejoin="round"/>
            <g class="ink" fill="currentColor">
                <rect x="37" y="55" width="4.5" height="9" rx="2.2"/>
                <rect x="46" y="48" width="4.5" height="16" rx="2.2"/>
                <rect x="55" y="52" width="4.5" height="12" rx="2.2"/>
                <rect x="64" y="44" width="4.5" height="20" rx="2.2"/>
            </g>
            <path d="M102 72 A 42 42 0 0 1 186 72" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
            <rect x="90" y="64" width="24" height="42" rx="11" fill="currentColor"/>
            <rect x="174" y="64" width="24" height="42" rx="11" fill="currentColor"/>
            <rect x="97" y="72" width="8" height="26" rx="4" class="ink" fill="currentColor" opacity="0.45"/>
            <rect x="183" y="72" width="8" height="26" rx="4" class="ink" fill="currentColor" opacity="0.45"/>
            <path d="M213 68 A 24 24 0 0 1 213 102" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
            <path d="M223 58 A 38 38 0 0 1 223 112" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.52"/>
            <path d="M233 48 A 52 52 0 0 1 233 122" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" opacity="0.3"/>
        </svg>`,
    'kana-dictation': `
        <svg viewBox="0 0 320 126" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle cx="300" cy="108" r="28" fill="currentColor" opacity="0.07"/>
            <path d="M22 52 h11 l14 -12 v46 l-14 -12 h-11 z" fill="currentColor"/>
            <path d="M56 54 A 13 13 0 0 1 56 78" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" opacity="0.75"/>
            <path d="M64 46 A 24 24 0 0 1 64 86" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" opacity="0.45"/>
            <rect x="86" y="20" width="146" height="92" rx="11" fill="#fff" stroke="currentColor" stroke-opacity="0.32" stroke-width="1.5"/>
            <g stroke="#201d18" stroke-opacity="0.12" stroke-width="1.5" stroke-dasharray="2 6" stroke-linecap="round">
                <line x1="102" y1="54" x2="216" y2="54"/>
                <line x1="102" y1="76" x2="216" y2="76"/>
                <line x1="102" y1="98" x2="216" y2="98"/>
            </g>
            <text x="126" y="80" text-anchor="middle" font-size="32" font-weight="700" class="ink" fill="currentColor">き</text>
            <rect x="150" y="50" width="3" height="30" rx="1.5" class="ink" fill="currentColor" opacity="0.8"/>
            <g transform="rotate(36 204 68)">
                <rect x="197" y="24" width="14" height="11" rx="3.5" fill="#201d18" opacity="0.5"/>
                <rect x="197" y="33" width="14" height="52" class="ink" fill="currentColor"/>
                <rect x="197" y="33" width="4.5" height="52" fill="#fff" opacity="0.28"/>
                <polygon points="197,85 211,85 204,103" fill="#efd2a0"/>
                <polygon points="200.5,96 207.5,96 204,103" fill="#201d18"/>
            </g>
        </svg>`
};

// Decorative catalogue: the Play buttons are disabled on purpose for now.
// Add or edit a game here and the Games page picks it up automatically.
const GAMES = [
    {
        id: 'typing-test', title: 'Typing Test', jp: 'タイピング', roma: 'Taipingu', glyph: '打',
        theme: 'kana', skill: 'Typing', icon: 'bx-keyboard', level: 'All levels', page: 'typing',
        desc: 'Type kana, words and phrases against the clock and see your speed and accuracy.',
        keywords: 'typing speed wpm accuracy keyboard romaji hiragana katakana words phrases'
    },
    {
        id: 'kana-match', title: 'Kana Match', jp: 'かな合わせ', roma: 'Kana awase', glyph: 'あ',
        theme: 'kana', skill: 'Kana', icon: 'bx-grid', level: 'Beginner',
        desc: 'Flip two cards and pair each hiragana with its romaji before the timer runs out.',
        keywords: 'memory flip pairs hiragana romaji recognition matching'
    },
    {
        id: 'katakana-flash', title: 'Katakana Flash', jp: 'カタカナ', roma: 'Katakana', glyph: 'カ',
        theme: 'kana', skill: 'Kana', icon: 'bx-sparkles', level: 'Beginner',
        desc: 'Read katakana loanwords at a glance — coffee, taxi, smartphone and more.',
        keywords: 'loanwords reading speed recognition flash cards'
    },
    {
        id: 'speed-tap', title: 'Speed Tap', jp: '速押し', roma: 'Hayaoshi', glyph: 'ぬ',
        theme: 'kana', skill: 'Kana', icon: 'bx-cursor-click', level: 'Intermediate',
        desc: 'Tap the kana that matches the sound before the bar runs out.',
        keywords: 'reaction speed sound timer reflex arcade'
    },
    {
        id: 'kanji-meaning-match', title: 'Kanji Meaning Match', jp: '漢字マッチ', roma: 'Kanji matchi', glyph: '漢',
        theme: 'kanji', skill: 'Kanji', icon: 'bx-brush', level: 'Beginner',
        desc: 'Match each kanji to its English meaning in a quick round of pairs.',
        keywords: 'pairs memory meaning N5 characters matching'
    },
    {
        id: 'radical-hunt', title: 'Radical Hunt', jp: '部首さがし', roma: 'Bushu sagashi', glyph: '部',
        theme: 'kanji', skill: 'Kanji', icon: 'bx-search-alt', level: 'Intermediate',
        desc: 'Spot the shared radical hiding among look-alike characters.',
        keywords: 'radicals components visual spotting puzzle differences'
    },
    {
        id: 'word-builder', title: 'Word Builder', jp: '単語づくり', roma: 'Tango-zukuri', glyph: '語',
        theme: 'vocab', skill: 'Vocabulary', icon: 'bx-list-plus', level: 'Intermediate',
        desc: 'Pick kana tiles in the right order to spell each word from its English clue.',
        keywords: 'spelling tiles anagram vocabulary words puzzle'
    },
    {
        id: 'memory-flip', title: 'Memory Flip', jp: '絵合わせ', roma: 'E-awase', glyph: '絵',
        theme: 'vocab', skill: 'Vocabulary', icon: 'bx-images', level: 'Beginner',
        desc: 'Turn over cards to pair Japanese words with their pictures.',
        keywords: 'memory pairs pictures matching concentration flip'
    },
    {
        id: 'number-ninja', title: 'Number Ninja', jp: '数字', roma: 'Suuji', glyph: '数',
        theme: 'vocab', skill: 'Vocabulary', icon: 'bx-hashtag', level: 'Beginner',
        desc: 'Read kanji numbers and prices before the clock strikes.',
        keywords: 'numbers counting prices kanji digits quick'
    },
    {
        id: 'sentence-scramble', title: 'Sentence Scramble', jp: '文ならべ', roma: 'Bun narabe', glyph: '文',
        theme: 'phrases', skill: 'Phrases', icon: 'bx-align-left', level: 'Intermediate',
        desc: 'Put shuffled words back in order to build a natural sentence.',
        keywords: 'word order grammar building sentences rearrange puzzle'
    },
    {
        id: 'phrase-puzzle', title: 'Phrase Puzzle', jp: 'フレーズパズル', roma: 'Fureezu pazuru', glyph: '話',
        theme: 'phrases', skill: 'Phrases', icon: 'bx-edit-alt', level: 'Beginner',
        desc: 'Rebuild everyday greetings and useful phrases piece by piece.',
        keywords: 'greetings chunks useful phrases puzzle everyday'
    },
    {
        id: 'listening-bee', title: 'Listening Bee', jp: '聞き取り', roma: 'Kikitori', glyph: '耳',
        theme: 'listening', skill: 'Listening', icon: 'bx-headphone', level: 'All levels',
        desc: 'Listen to a word or phrase and pick the meaning you heard.',
        keywords: 'audio listening comprehension dictation ear sound'
    },
    {
        id: 'kana-dictation', title: 'Kana Dictation', jp: '書き取り', roma: 'Kakitori', glyph: '書',
        theme: 'listening', skill: 'Listening', icon: 'bx-pencil', level: 'Intermediate',
        desc: 'Hear a sound and write the kana you heard — no multiple choice.',
        keywords: 'writing dictation spelling listening kana production'
    }
];

let gamesQuery = '';

/** Every word in the query must appear somewhere on the card. */
function searchGames(rawQuery) {
    const tokens = String(rawQuery || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return GAMES.slice();
    return GAMES.filter(game => {
        const haystack = [
            game.title, game.jp, game.roma, game.glyph, game.skill,
            game.level, game.desc, game.keywords
        ].join(' ').toLowerCase();
        return tokens.every(token => haystack.includes(token));
    });
}

function gameCardHtml(game) {
    return `
        <article class="game-card" data-theme="${escapeHtml(game.theme)}">
            <div class="game-art">
                ${GAME_ART[game.id] || ''}
            </div>
            <div class="game-body">
                <div class="game-head"><h3 class="game-title">${escapeHtml(game.title)}</h3><span class="game-level">${escapeHtml(game.level)}</span></div>
                <p class="game-jp"><span lang="ja">${escapeHtml(game.jp)}</span><span class="game-roma">${escapeHtml(game.roma)}</span></p>
                <p class="game-desc">${escapeHtml(game.desc)}</p>
                <div class="game-card-foot">
                    <span class="game-skill"><i class='bx ${escapeHtml(game.icon)}'></i>${escapeHtml(game.skill)}</span>
                    ${game.page
                        ? `<button type="button" class="game-play" data-play="${game.page}" aria-label="Play ${escapeHtml(game.title)}"><i class='bx bx-play'></i><span>Play</span></button>`
                        : `<button type="button" class="game-play" disabled title="Coming soon"><span>Coming soon</span></button>`}
                </div>
            </div>
        </article>`;
}

function renderGames() {
    const grid = document.getElementById('games-grid');
    if (!grid) return;

    const raw = gamesQuery;
    const trimmed = raw.trim();
    const matches = searchGames(raw);

    const clearBtn = document.getElementById('games-clear');
    if (clearBtn) clearBtn.hidden = raw.length === 0;

    const count = document.getElementById('games-count');
    if (count) {
        count.textContent = trimmed
            ? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`
            : `${matches.length} ${matches.length === 1 ? 'game' : 'games'}`;
    }

    if (matches.length) {
        grid.innerHTML = matches.map(gameCardHtml).join('');
        return;
    }

    grid.innerHTML = `
        <div class="games-empty">
            <img class="empty-panda" src="mascot/panda-think.svg" width="96" height="96" alt="">
            <h3>No games found</h3>
            <p>Nothing matches “${escapeHtml(trimmed)}”. Try a skill like “kana”, “kanji” or “listening”.</p>
            <button type="button" class="games-empty-reset">Show all games</button>
        </div>`;
}

function initGamesPage() {
    const page = document.getElementById('page-games');
    const search = document.getElementById('games-search');
    if (!page || !search) return;

    const showAll = () => {
        search.value = '';
        gamesQuery = '';
        renderGames();
    };

    search.addEventListener('input', () => {
        gamesQuery = search.value;
        renderGames();
    });

    const clearBtn = document.getElementById('games-clear');
    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            showAll();
            search.focus();
        });
    }

    page.addEventListener('click', ev => {
        const target = ev.target instanceof Element ? ev.target : null;
        const play = target && target.closest('[data-play]');
        if (play) {
            showPage(play.dataset.play, document.getElementById('nav-games'));
            window.scrollTo({ top: 0, behavior: 'instant' });
        }
        if (target && target.closest('.games-empty-reset')) {
            showAll();
            search.focus();
        }
    });

    const back = document.getElementById('typing-back');
    if (back) back.addEventListener('click', () => {
        showPage('games', document.getElementById('nav-games'));
        window.scrollTo({ top: 0, behavior: 'instant' });
        const card = page.querySelector('[data-play="typing"]');
        if (card) card.focus({ preventScroll: true });
    });

    // Press "/" anywhere on the Games page to jump into the search box.
    document.addEventListener('keydown', ev => {
        if (ev.key !== '/' || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        if (!page.classList.contains('active')) return;
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
        ev.preventDefault();
        search.focus();
    });

    renderGames();
}

// =============================================
//  TRY JAPANESE — UI
// =============================================

let keyboardScript = 'hiragana';
let keyboardLayout = 'flick'; // 'flick' = 12-key phone pad, 'qwerty' = PC style with kana on the keys
let qwertyTyping = 'kana'; // 'kana' = key inserts its kana, 'romaji' = key types English, converted to kana
let smallNext = false;
let composing = false;

function normalizeJp(text) {
    return kataToHira(text).replace(/[\s、。,.!?！？・「」『』()（）]/g, '');
}

function entryKey(entry) {
    return normalizeJp(entry.kana);
}

/** All accepted spellings for an entry (kana plus romaji variants). */
function entryKeys(entry) {
    return [entry.kana, ...(entry.alt || [])].map(normalizeJp);
}

function findExactEntry(text) {
    const key = normalizeJp(text);
    if (!key) return null;
    return DICTIONARY.find(e => entryKeys(e).includes(key)) || null;
}

/** Find dictionary words inside the typed text, longest first. */
function findWordMatches(text) {
    const key = normalizeJp(text);
    if (!key) return [];

    const used = new Array(key.length).fill(false);
    const found = [];

    const entries = DICTIONARY.slice().sort((a, b) => entryKey(b).length - entryKey(a).length);

    entries.forEach(entry => {
        const spellings = entryKeys(entry).filter(w => w.length >= 2);

        let hit = null;
        spellings.forEach(word => {
            if (hit) return;
            let start = key.indexOf(word);
            while (start !== -1) {
                let free = true;
                for (let i = start; i < start + word.length; i++) {
                    if (used[i]) { free = false; break; }
                }
                if (free) { hit = { word, start }; break; }
                start = key.indexOf(word, start + 1);
            }
        });

        if (hit) {
            for (let i = hit.start; i < hit.start + hit.word.length; i++) used[i] = true;
            found.push({ entry, at: hit.start });
        }
    });

    return found.sort((a, b) => a.at - b.at).map(f => f.entry);
}

// The 12-key Japanese phone pad: tap for the あ-row, flick to the other vowels.
// left = い-row, up = う-row, right = え-row, down = お-row (や and わ differ).
const FLICK_KEYS = [
    { id: 'a',   main: 'あ', left: 'い', up: 'う', right: 'え', down: 'お' },
    { id: 'ka',  main: 'か', left: 'き', up: 'く', right: 'け', down: 'こ' },
    { id: 'sa',  main: 'さ', left: 'し', up: 'す', right: 'せ', down: 'そ' },
    { id: 'ta',  main: 'た', left: 'ち', up: 'つ', right: 'て', down: 'と' },
    { id: 'na',  main: 'な', left: 'に', up: 'ぬ', right: 'ね', down: 'の' },
    { id: 'ha',  main: 'は', left: 'ひ', up: 'ふ', right: 'へ', down: 'ほ' },
    { id: 'ma',  main: 'ま', left: 'み', up: 'む', right: 'め', down: 'も' },
    { id: 'ya',  main: 'や', left: '「', up: 'ゆ', right: '」', down: 'よ' },
    { id: 'ra',  main: 'ら', left: 'り', up: 'る', right: 'れ', down: 'ろ' },
    { id: 'mod', main: '小゛゜', center: '゛', left: '゛', up: '小', right: '゜', down: '', modifier: true },
    { id: 'wa',  main: 'わ', left: 'を', up: 'ん', right: 'ー', down: '〜' },
    { id: 'pu',  main: '、', left: '。', up: '？', right: '！', down: '…' },
];

/** Render a kana in the active script. Punctuation and marks pass through. */
function scriptKana(ch) {
    if (!ch) return ch;
    if (keyboardScript !== 'katakana') return ch;
    return ch.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

function flickKeyHtml(key) {
    const center = scriptKana(key.center || key.main);
    const attrs = ['left', 'up', 'right', 'down']
        .map(dir => `data-${dir}="${scriptKana(key[dir])}"`)
        .join(' ');

    return `<button type="button" class="flick-key${key.modifier ? ' modifier-key' : ''}"
        data-id="${key.id}" data-center="${center}" ${attrs}>
        <span class="fk-main">${scriptKana(key.main)}</span>
    </button>`;
}

// QWERTY layout with the kana a Japanese PC keyboard prints on each key
// (JIS kana input): e.g. Q = た, A = ち, Z = つ.
const QWERTY_ROWS = [
    [['q', 'た'], ['w', 'て'], ['e', 'い'], ['r', 'す'], ['t', 'か'], ['y', 'ん'], ['u', 'な'], ['i', 'に'], ['o', 'ら'], ['p', 'せ']],
    [['a', 'ち'], ['s', 'と'], ['d', 'し'], ['f', 'は'], ['g', 'き'], ['h', 'く'], ['j', 'ま'], ['k', 'の'], ['l', 'り'], [';', 'れ']],
    [['z', 'つ'], ['x', 'さ'], ['c', 'そ'], ['v', 'ひ'], ['b', 'こ'], ['n', 'み'], ['m', 'も'], [',', 'ね'], ['.', 'る'], ['/', 'め']],
];

function renderQwertyPad() {
    const qpad = document.getElementById('qwerty-pad');
    if (!qpad) return;

    qpad.innerHTML = QWERTY_ROWS.map(row =>
        `<div class="qk-row">${row.map(([latin, kana]) => {
            const k = scriptKana(kana);
            const upper = latin.toUpperCase();
            return `<button type="button" class="qk-key" data-kana="${k}" data-latin="${latin.toLowerCase()}" title="${upper} = ${k}">
                <span class="qk-main">${k}</span>
                <span class="qk-latin">${upper}</span>
            </button>`;
        }).join('')}</div>`
    ).join('');
}

function renderKeyboard() {
    const pad = document.getElementById('flick-pad');
    const qpad = document.getElementById('qwerty-pad');
    const typingTabs = document.getElementById('kb-typing-tabs');
    const hint = document.getElementById('kb-hint');
    const isQwerty = keyboardLayout === 'qwerty';

    if (pad) {
        pad.innerHTML = FLICK_KEYS.map(flickKeyHtml).join('');
        pad.hidden = isQwerty;
    }
    if (qpad) {
        renderQwertyPad();
        qpad.hidden = !isQwerty;
    }
    if (typingTabs) typingTabs.hidden = !isQwerty;
    if (hint) {
        if (!isQwerty) {
            hint.textContent = 'Tap a key, or hold and flick like a Japanese phone';
        } else if (qwertyTyping === 'romaji') {
            hint.textContent = 'Romaji typing: tap or press K then A to get か';
        } else {
            hint.textContent = 'Kana keys: tap or press Q to type た';
        }
    }
}

function getInput() {
    return document.getElementById('jp-input');
}

function insertAtCursor(text) {
    const input = getInput();
    if (!input) return;

    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;

    input.value = input.value.slice(0, start) + text + input.value.slice(end);
    const pos = start + text.length;
    input.selectionStart = input.selectionEnd = pos;
    input.focus();
    updateTryPage();
}

/** Type one English letter at the cursor and let the romaji converter turn it into kana. */
function insertRomajiKey(letter) {
    const input = getInput();
    if (!input) return;

    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;

    input.value = input.value.slice(0, start) + letter + input.value.slice(end);
    input.selectionStart = input.selectionEnd = start + letter.length;
    input.focus();
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

function applyMark(map) {
    const input = getInput();
    if (!input) return;

    const pos = input.selectionStart ?? input.value.length;
    if (pos === 0) return;

    const before = input.value[pos - 1];
    let after = map[before];
    let wasKatakana = false;

    if (!after) {
        // In katakana mode, look up the hiragana twin and convert the result back
        const hira = kataToHira(before);
        after = map[hira];
        wasKatakana = after && hira !== before;
        if (after && wasKatakana) after = String.fromCharCode(after.charCodeAt(0) + 0x60);
    }

    if (!after) return;

    input.value = input.value.slice(0, pos - 1) + after + input.value.slice(pos);
    input.selectionStart = input.selectionEnd = pos;
    input.focus();
    updateTryPage();
}

function updateTryPage() {
    const input = getInput();
    if (!input) return;

    const text = input.value;
    const romajiEl = document.getElementById('jp-romaji');
    const countEl = document.getElementById('jp-count');
    const englishEl = document.getElementById('jp-english');
    const wordsEl = document.getElementById('try-words');

    if (romajiEl) romajiEl.textContent = text.trim() ? kanaToRomaji(text) : 'romaji appears here';
    if (countEl) countEl.textContent = text.length + (text.length === 1 ? ' character' : ' characters');

    const exact = findExactEntry(text);
    const matches = findWordMatches(text);

    if (englishEl) {
        if (!text.trim()) {
            englishEl.textContent = 'Start typing and the English meaning appears here.';
            englishEl.classList.add('empty');
        } else if (exact) {
            englishEl.textContent = exact.en;
            englishEl.classList.remove('empty');
        } else if (matches.length) {
            const meanings = [];
            matches.forEach(e => { if (!meanings.includes(e.en)) meanings.push(e.en); });
            englishEl.textContent = meanings.join(' · ');
            englishEl.classList.remove('empty');
        } else {
            englishEl.textContent = 'Not in our word list yet. Try: neko, inu, arigatou, ohayou.';
            englishEl.classList.add('empty');
        }
    }

    if (wordsEl) {
        if (!matches.length) {
            wordsEl.innerHTML = '';
        } else {
            wordsEl.innerHTML = matches.map(e => {
                const roma = e.roma || kanaToRomaji(e.kana);
                const kanji = e.kanji && e.kanji !== e.kana
                    ? `<span class="wc-kanji">${e.kanji}</span>`
                    : '';
                return `<div class="word-chip">
                    <span class="wc-jp">${e.kana}${kanji}</span>
                    <span class="wc-meta">${roma}</span>
                    <span class="wc-en">${e.en}</span>
                </div>`;
            }).join('');
        }
    }
}

function initTryPage() {
    const input = getInput();
    if (!input) return;

    renderKeyboard();

    // Collapsible keyboard
    const kb = document.getElementById('kana-keyboard');
    const kbToggle = document.getElementById('kb-toggle');

    // Hold-guide state must exist before the mobile auto-collapse below can cancel a press.
    const pad = document.getElementById('flick-pad');
    const guide = document.getElementById('flick-guide');
    let press = null;
    let hideTimer = null;

    function setKeyboardCollapsed(collapsed) {
        if (collapsed) cancelPress(); // don't leave a hold guide floating over a hidden pad
        kb.classList.toggle('collapsed', collapsed);
        document.getElementById('page-try').classList.toggle('kb-collapsed', collapsed);
        kbToggle.textContent = collapsed ? 'Show keyboard ⌃' : 'Hide keyboard ⌄';
        kbToggle.setAttribute('aria-expanded', String(!collapsed));
    }

    if (kbToggle) {
        kbToggle.addEventListener('click', () => {
            setKeyboardCollapsed(!kb.classList.contains('collapsed'));
            window.dispatchEvent(new Event('resize')); // peeks/guide re-measure
        });
        if (window.innerWidth <= 760) setKeyboardCollapsed(true);
    }

    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => {
        composing = false;
        convertInput();
    });

    input.addEventListener('input', () => {
        if (composing) return;
        convertInput();
    });

    // Turn romaji into kana as the user types (or pastes)
    function convertInput() {
        const raw = input.value;
        const converted = romajiToKana(raw);
        if (converted !== raw) {
            input.value = converted;
            input.selectionStart = input.selectionEnd = converted.length;
        }
        updateTryPage();
    }

    // On-screen keyboard: tap for the あ-row, hold + flick for the other vowels.
    // The guide is a viewport-fixed layer OUTSIDE .kana-keyboard (its
    // backdrop-filter would otherwise trap position:fixed). Every hold anchors
    // the four direction letters on the held key's own centre and lets them
    // spring outward from there.
    const FLICK_DIRS = [
        ['left', -1, 0],
        ['up', 0, -1],
        ['right', 1, 0],
        ['down', 0, 1],
    ];
    const ARROW_DIRS = { ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down' };

    function showGuide(key) {
        const rect = key.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        // Radial travel: the four petals hug the held key (inner edges line up
        // with its sides) and stay on screen even for the edge keys on a phone.
        const dist = Math.round(Math.min(rect.width, rect.height) * 0.5 + 22);

        clearTimeout(hideTimer);
        guide.classList.remove('show', 'is-out');
        guide.style.left = cx + 'px';
        guide.style.top = cy + 'px';
        guide.style.setProperty('--key-w', rect.width + 'px');
        guide.style.setProperty('--key-h', rect.height + 'px');

        guide.innerHTML = '<span class="fg-ring"></span>' + FLICK_DIRS.map(([dir, dx, dy], i) => {
            const ch = key.dataset[dir] || '';
            return `<div class="fg-cell fg-${dir}${ch ? '' : ' empty'}" data-dir="${dir}" style="--tx:${dx * dist}px; --ty:${dy * dist}px; --i:${i}">${ch}</div>`;
        }).join('');

        // Force a style flush so the collapsed start state is the transition's
        // origin, then release the four letters outward on the next frame.
        void guide.offsetWidth;
        guide.classList.add('show');
        requestAnimationFrame(() => requestAnimationFrame(() => guide.classList.add('is-out')));
    }

    function highlightDir(dir) {
        guide.querySelectorAll('.fg-cell').forEach(cell => {
            cell.classList.toggle('active', cell.dataset.dir === dir);
        });
    }

    function hideGuide() {
        clearTimeout(hideTimer);
        guide.classList.remove('is-out'); // letters glide back to the origin and fade
        hideTimer = setTimeout(() => guide.classList.remove('show'), 240);
    }

    function charForDir(key, dir) {
        return dir ? (key.dataset[dir] || '') : key.dataset.center;
    }

    function updateSmallMark() {
        const mod = pad.querySelector('[data-id="mod"]');
        if (mod) mod.classList.toggle('active-mark', smallNext);
    }

    function insertKana(ch) {
        let toInsert = ch;
        if (smallNext) {
            const base = kataToHira(ch);
            if (SMALL_KANA[base]) {
                toInsert = keyboardScript === 'katakana'
                    ? String.fromCharCode(SMALL_KANA[base].charCodeAt(0) + 0x60)
                    : SMALL_KANA[base];
            }
            smallNext = false;
            updateSmallMark();
        }
        insertAtCursor(toInsert);
    }

    function setPressDir(dir) {
        if (!press || press.dir === dir) return;
        press.dir = dir;
        highlightDir(dir);
    }

    function startPress(key, ev) {
        press = ev
            ? { key, x: ev.clientX, y: ev.clientY, dir: null, keyboard: false, pointerId: ev.pointerId }
            : { key, x: 0, y: 0, dir: null, keyboard: true, pointerId: null };

        key.classList.add('pressing');
        showGuide(key);
        highlightDir(null);

        if (ev) {
            ev.preventDefault();
            try { key.setPointerCapture(ev.pointerId); } catch (err) { /* older browsers */ }
        }
    }

    function movePress(ev) {
        if (!press || press.keyboard) return;
        const dx = ev.clientX - press.x;
        const dy = ev.clientY - press.y;
        let dir = null;
        if (Math.hypot(dx, dy) > 12) {
            dir = Math.abs(dx) > Math.abs(dy)
                ? (dx < 0 ? 'left' : 'right')
                : (dy < 0 ? 'up' : 'down');
        }
        setPressDir(dir);
    }

    function cancelPress() {
        if (!press) return;
        const { key, pointerId } = press;
        press = null;
        key.classList.remove('pressing');
        if (pointerId != null) {
            try { key.releasePointerCapture(pointerId); } catch (err) { /* already released */ }
        }
        hideGuide();
    }

    function releasePress() {
        if (!press) return;
        const { key, dir, pointerId } = press;
        press = null;
        key.classList.remove('pressing');
        if (pointerId != null) {
            try { key.releasePointerCapture(pointerId); } catch (err) { /* already released */ }
        }
        hideGuide();

        const ch = charForDir(key, dir);
        if (!ch) return;

        if (key.dataset.id === 'mod') {
            if (dir === 'up') {
                smallNext = !smallNext;
                updateSmallMark();
            } else {
                applyMark(ch === '゜' ? HANDAKUTEN : DAKUTEN);
            }
            return;
        }

        insertKana(ch);
    }

    if (pad) {
        pad.addEventListener('pointerdown', ev => {
            const key = ev.target.closest('.flick-key');
            if (!key) return;
            if (ev.pointerType === 'mouse' && ev.button !== 0) return;
            ev.preventDefault();
            startPress(key, ev);
        });

        pad.addEventListener('pointermove', movePress);
        pad.addEventListener('pointerup', releasePress);
        pad.addEventListener('pointercancel', cancelPress);
        pad.addEventListener('lostpointercapture', ev => {
            if (press && press.pointerId === ev.pointerId) cancelPress();
        });

        // Physical keyboard: hold Space / Enter on a focused key to open the same
        // origin-anchored guide, steer with the arrow keys, release to insert.
        pad.addEventListener('keydown', ev => {
            const key = ev.target.closest('.flick-key');
            if (!key) return;

            if (ev.key === ' ' || ev.key === 'Enter') {
                ev.preventDefault();
                if (ev.repeat || (press && press.key === key)) return;
                cancelPress();
                startPress(key, null);
                return;
            }

            if (press && press.keyboard) {
                if (ARROW_DIRS[ev.key]) {
                    ev.preventDefault();
                    setPressDir(ARROW_DIRS[ev.key]);
                } else if (ev.key === 'Escape') {
                    ev.preventDefault();
                    cancelPress();
                }
            }
        });

        pad.addEventListener('keyup', ev => {
            if (!press || !press.keyboard) return;
            if (ev.key === ' ' || ev.key === 'Enter') {
                ev.preventDefault();
                releasePress();
            }
        });

        pad.addEventListener('focusout', () => {
            if (press && press.keyboard) cancelPress();
        });
    }

    window.addEventListener('blur', cancelPress);

    document.querySelector('.kb-actions').addEventListener('click', ev => {
        const key = ev.target.closest('.kb-action');
        if (!key) return;

        const action = key.dataset.action;
        if (action === 'backspace') {
            const pos = input.selectionStart;
            if (pos > 0) {
                input.value = input.value.slice(0, pos - 1) + input.value.slice(input.selectionEnd);
                input.selectionStart = input.selectionEnd = pos - 1;
            }
            input.focus();
            updateTryPage();
        } else if (action === 'clear') {
            input.value = '';
            input.focus();
            updateTryPage();
        } else if (action === 'space') {
            insertAtCursor(' ');
        }
    });

    // Hiragana / Katakana switch
    document.querySelectorAll('.kb-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            cancelPress();
            keyboardScript = tab.dataset.script;
            document.querySelectorAll('.kb-tab').forEach(t => t.classList.toggle('active', t === tab));
            renderKeyboard();
        });
    });

    // 12-key flick pad / QWERTY layout switch
    document.querySelectorAll('.kb-layout-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            cancelPress();
            keyboardLayout = tab.dataset.layout;
            document.querySelectorAll('.kb-layout-tab').forEach(t => t.classList.toggle('active', t === tab));
            renderKeyboard();
        });
    });

    // QWERTY typing mode: keys insert kana directly, or act as English letters
    document.querySelectorAll('.kb-typing-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            qwertyTyping = tab.dataset.typing;
            document.querySelectorAll('.kb-typing-tab').forEach(t => t.classList.toggle('active', t === tab));
            renderKeyboard();
        });
    });

    // QWERTY keys: either type the kana printed on them, or type their English
    // letter and let the romaji converter turn it into kana (K + A = か).
    document.getElementById('qwerty-pad').addEventListener('click', ev => {
        const key = ev.target.closest('.qk-key');
        if (!key) return;
        if (qwertyTyping === 'romaji') {
            insertRomajiKey(key.dataset.latin);
        } else {
            insertKana(key.dataset.kana);
        }
    });

    // Physical keyboard typing: follows the same layout and typing mode.
    const physicalKana = {};
    QWERTY_ROWS.forEach(row => row.forEach(([latin, kana]) => { physicalKana[latin] = kana; }));

    document.addEventListener('keydown', ev => {
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return;

        const tryPage = document.getElementById('page-try');
        if (!tryPage || !tryPage.classList.contains('active')) return;

        const target = ev.target;
        const inField = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

        // QWERTY with "Kana Keys": each physical key types its printed kana
        if (keyboardLayout === 'qwerty' && qwertyTyping === 'kana') {
            if (ev.key.length !== 1) return;
            const kana = physicalKana[ev.key.toLowerCase()];
            if (!kana) return;
            ev.preventDefault();
            const input = getInput();
            if (document.activeElement !== input) input.focus();
            insertKana(scriptKana(kana));
            return;
        }

        // Romaji modes: letters still type even when focus is on a keyboard button
        if (!inField && /^[a-zA-Z]$/.test(ev.key)) {
            ev.preventDefault();
            insertRomajiKey(ev.key.toLowerCase());
        }
    });

    // Example words
    document.querySelectorAll('.example-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            input.value = chip.dataset.sample;
            input.dispatchEvent(new Event('input'));
            input.focus();
        });
    });

    updateTryPage();
}

/* ===========================
   KANJI PAGE
=========================== */
const KANJI_CATS = [
    { id: 'all',     icon: '全', title: 'All kanji',         theme: 'all' },
    { id: 'nature',  icon: '木', title: 'Nature & Elements', theme: 'travel' },
    { id: 'people',  icon: '人', title: 'People',            theme: 'greetings' },
    { id: 'body',    icon: '手', title: 'Body',              theme: 'eating' },
    { id: 'place',   icon: '上', title: 'Size & Position',   theme: 'daily' },
    { id: 'study',   icon: '学', title: 'School & Language', theme: 'learning' },
    { id: 'numbers', icon: '千', title: 'Time & Numbers',    theme: 'shopping' }
];

// kanji | meaning | strokes | on readings | kun readings | topic | example words (word, reading, English)
const KANJI_LIST = `
日|sun, day|4|ニチ・ジツ|ひ|nature|日本,にほん,Japan;日,ひ,sun / day
月|moon, month|4|ゲツ・ガツ|つき|nature|月曜日,げつようび,Monday;月,つき,moon
火|fire|4|カ|ひ|nature|火曜日,かようび,Tuesday;火,ひ,fire
水|water|4|スイ|みず|nature|水曜日,すいようび,Wednesday;水,みず,water
木|tree, wood|4|モク・ボク|き|nature|木曜日,もくようび,Thursday;木,き,tree
金|gold, money|8|キン|かね|nature|金曜日,きんようび,Friday;お金,おかね,money
土|earth, soil|3|ド・ト|つち|nature|土曜日,どようび,Saturday;土,つち,soil
山|mountain|3|サン|やま|nature|富士山,ふじさん,Mount Fuji;山,やま,mountain
川|river|3|セン|かわ|nature|川,かわ,river;小川,おがわ,small stream
田|rice field|5|デン|た|nature|田んぼ,たんぼ,rice field;水田,すいでん,flooded rice field
人|person|2|ジン・ニン|ひと|people|日本人,にほんじん,Japanese person;人,ひと,person
子|child|3|シ|こ|people|子供,こども,child;女子,じょし,girls / women
女|woman|3|ジョ|おんな|people|女性,じょせい,woman;女の子,おんなのこ,girl
男|man|7|ダン|おとこ|people|男性,だんせい,man;男の子,おとこのこ,boy
私|I, private|7|シ|わたし|people|私,わたし,I / me;私立,しりつ,private (school)
口|mouth|3|コウ|くち|body|人口,じんこう,population;口,くち,mouth
耳|ear|6|ジ|みみ|body|耳,みみ,ear;耳鼻科,じびか,ear and nose clinic
目|eye|5|モク|め|body|目的,もくてき,purpose;目,め,eye
手|hand|4|シュ|て|body|歌手,かしゅ,singer;手紙,てがみ,letter
足|foot, leg|7|ソク|あし|body|遠足,えんそく,school trip;足,あし,foot / leg
大|big, large|3|ダイ・タイ|おおきい|place|大学,だいがく,university;大きい,おおきい,big
小|small, little|3|ショウ|ちいさい|place|小学校,しょうがっこう,elementary school;小さい,ちいさい,small
上|up, above|3|ジョウ|うえ|place|上手,じょうず,good at;上,うえ,above
下|down, below|3|カ・ゲ|した|place|地下鉄,ちかてつ,subway;下,した,below
中|middle, inside|4|チュウ|なか|place|中国,ちゅうごく,China;中,なか,inside
国|country|8|コク|くに|place|外国,がいこく,foreign country;国,くに,country
学|study, learning|8|ガク|まなぶ|study|学生,がくせい,student;学ぶ,まなぶ,to learn
校|school|10|コウ||study|学校,がっこう,school;高校,こうこう,high school
先|previous, ahead|6|セン|さき|study|先生,せんせい,teacher;先に,さきに,ahead / first
生|life, birth|5|セイ・ショウ|いきる|study|学生,がくせい,student;生きる,いきる,to live
本|book, origin|5|ホン|もと|study|本,ほん,book;日本語,にほんご,Japanese language
語|language, word|14|ゴ|かたる|study|英語,えいご,English language;語る,かたる,to talk about
何|what|7|カ|なに・なん|study|何,なに,what;何時,なんじ,what time
年|year|6|ネン|とし|numbers|今年,ことし,this year;来年,らいねん,next year
時|time, hour|10|ジ|とき|numbers|時間,じかん,time;時,とき,time / moment
分|minute, part|4|フン・ブン|わかる|numbers|五分,ごふん,five minutes;分かる,わかる,to understand
円|yen, circle|4|エン|まるい|numbers|百円,ひゃくえん,100 yen;円い,まるい,round
百|hundred|6|ヒャク||numbers|百,ひゃく,one hundred;三百,さんびゃく,three hundred
千|thousand|3|セン|ち|numbers|千円,せんえん,1000 yen;三千,さんぜん,three thousand
万|ten thousand|3|マン||numbers|一万,いちまん,ten thousand;一万円,いちまんえん,10000 yen
`.trim().split('\n').map(line => {
    const [char, meaning, strokes, on, kun, cat, words] = line.split('|');
    return {
        char, meaning, strokes: Number(strokes), on, kun, cat,
        words: words.split(';').map(item => {
            const [jp, kana, en] = item.split(',');
            return { jp, kana, en };
        })
    };
});

const KANJI_STORAGE_KEY = 'jll-kanji-learned-v1';
const kanjiState = { query: '', cat: 'all', learnedOnly: false };
const kanjiLearned = new Set();

/** True when the kanji matches by character, meaning, reading, romaji or example word. */
function kanjiMatches(item, rawQuery) {
    const query = rawQuery.trim().toLowerCase();
    if (!query) return true;
    // Latin letters: match the start of an English word, or a whole reading in romaji.
    if (/^[\x00-\x7f]+$/.test(query)) {
        const english = [item.meaning, ...item.words.map(w => w.en)].join(' ').toLowerCase();
        if (` ${english.replace(/[^a-z0-9]+/g, ' ')}`.includes(` ${query}`)) return true;
        const kana = [...item.on.split('・'), item.kun.replace(/・(?=[きさぶるい])/g, ''), ...item.kun.split('・'), ...item.words.map(w => w.kana)];
        return kana.some(k => k && kanaToRomaji(kataToHira(k)).replace(/\s/g, '').startsWith(query.replace(/\s/g, '')));
    }
    const jp = kataToHira(query).replace(/[\s・]/g, '');
    return [...jp].includes(item.char)
        || [...item.on.split('・'), ...item.kun.split('・')].some(k => k && kataToHira(k).startsWith(jp))
        || item.words.some(w => w.jp.includes(jp) || w.kana.startsWith(jp));
}

function kanjiReadingHtml(label, title, kana) {
    const text = kana
        ? `<span lang="ja">${escapeHtml(kana)}</span> <em>${escapeHtml(kana.split('・').map(k => kanaToRomaji(kataToHira(k))).join(' · '))}</em>`
        : '<span class="kanji-none">none in common use</span>';
    return `<div><dt title="${title}">${label}</dt><dd>${text}</dd></div>`;
}

function kanjiCardHtml(item) {
    const learned = kanjiLearned.has(item.char);
    const cat = KANJI_CATS.find(c => c.id === item.cat);
    return `
        <article class="kanji-card${learned ? ' is-learned' : ''}" data-cat-theme="${cat.theme}">
            <div class="kanji-card-top">
                <div class="kanji-card-glyph" lang="ja">${item.char}</div>
                <div class="kanji-card-title">
                    <h3>${escapeHtml(item.meaning)}</h3>
                    <span>${item.strokes} strokes</span>
                </div>
                <button type="button" class="learn-toggle" data-kanji="${item.char}" aria-pressed="${learned}" aria-label="${learned ? 'Learned' : 'Learn'}: ${item.char}" title="${learned ? 'Mark as not learned' : 'Mark as learned'}">
                    <i class='bx bx-check'></i><span>${learned ? 'Learned' : 'Learn'}</span>
                </button>
            </div>
            <dl class="kanji-readings">
                ${kanjiReadingHtml('On', 'Chinese-style reading', item.on)}
                ${kanjiReadingHtml('Kun', 'Native Japanese reading', item.kun)}
            </dl>
            <ul class="kanji-words">
                ${item.words.map(w => `<li><b lang="ja">${w.jp}</b><span lang="ja">${w.kana}</span><em>${escapeHtml(w.en)}</em></li>`).join('')}
            </ul>
        </article>`;
}

function renderKanjiPage() {
    const grid = document.getElementById('kanji-cards');
    if (!grid) return;
    const pool = KANJI_LIST.filter(k => kanjiMatches(k, kanjiState.query)
        && (!kanjiState.learnedOnly || kanjiLearned.has(k.char)));
    const shown = pool.filter(k => kanjiState.cat === 'all' || k.cat === kanjiState.cat);

    document.getElementById('kanji-cats').innerHTML = KANJI_CATS.map(cat => {
        const active = cat.id === kanjiState.cat;
        const count = cat.id === 'all' ? pool.length : pool.filter(k => k.cat === cat.id).length;
        return `<button type="button" class="phrase-cat${active ? ' active' : ''}" data-cat="${cat.id}" data-cat-theme="${cat.theme}" aria-pressed="${active}">
            <span class="kanji-cat-icon" lang="ja" aria-hidden="true">${cat.icon}</span><span>${escapeHtml(cat.title)}</span><span class="phrase-cat-count">${count}</span></button>`;
    }).join('');

    grid.innerHTML = shown.length ? shown.map(kanjiCardHtml).join('') : `
        <div class="vocab-empty">
            <img class="empty-panda" src="mascot/panda-think.svg" width="96" height="96" alt="">
            <h3>${kanjiState.learnedOnly && !kanjiState.query ? 'No learned kanji here yet' : 'No kanji found'}</h3>
            <p>${kanjiState.learnedOnly && !kanjiState.query ? 'Tap Learn on a card and it will be kept here.' : 'Try an English meaning like “water”, a reading like “mizu”, or the kanji itself.'}</p>
            <button type="button" class="vocab-empty-reset" id="kanji-reset">Show all kanji</button>
        </div>`;

    document.getElementById('kanji-count').textContent = shown.length === KANJI_LIST.length
        ? `${shown.length} kanji` : `${shown.length} of ${KANJI_LIST.length} kanji`;
    document.getElementById('kanji-learned-count').textContent = String(kanjiLearned.size);
    document.getElementById('kanji-learned-filter').setAttribute('aria-pressed', String(kanjiState.learnedOnly));
    document.getElementById('kanji-clear').hidden = !kanjiState.query;
}

function saveKanjiLearned() {
    try { localStorage.setItem(KANJI_STORAGE_KEY, JSON.stringify([...kanjiLearned])); } catch (e) { /* storage unavailable */ }
}

function initKanjiPage() {
    const page = document.getElementById('vocab-panel-kanji');
    const search = document.getElementById('kanji-search');
    if (!page || !search) return;
    try {
        const saved = JSON.parse(localStorage.getItem(KANJI_STORAGE_KEY) || '[]');
        KANJI_LIST.forEach(k => { if (saved.includes(k.char)) kanjiLearned.add(k.char); });
    } catch (e) { /* storage unavailable */ }

    search.addEventListener('input', () => {
        kanjiState.query = search.value;
        renderKanjiPage();
    });

    page.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        let refocus = '';
        if (button.dataset.kanji) {
            const char = button.dataset.kanji;
            if (!kanjiLearned.delete(char)) kanjiLearned.add(char);
            saveKanjiLearned();
            playSound(kanjiLearned.has(char) ? 'correct' : 'undo');
            refocus = `[data-kanji="${char}"]`;
        } else if (button.dataset.cat) {
            kanjiState.cat = button.dataset.cat;
            refocus = `[data-cat="${button.dataset.cat}"]`;
        } else if (button.id === 'kanji-learned-filter') {
            kanjiState.learnedOnly = !kanjiState.learnedOnly;
        } else if (button.id === 'kanji-clear' || button.id === 'kanji-reset') {
            kanjiState.query = search.value = '';
            if (button.id === 'kanji-reset') Object.assign(kanjiState, { cat: 'all', learnedOnly: false });
            refocus = '#kanji-search';
        } else {
            return;
        }
        // The chip row is redrawn, so keep its scroll position on phones.
        const chips = document.getElementById('kanji-cats');
        const left = chips.scrollLeft;
        renderKanjiPage();
        chips.scrollLeft = left;
        const target = refocus && page.querySelector(refocus);
        if (target) target.focus({ preventScroll: true });
    });

    renderKanjiPage();
}

// =============================================
//  GRAMMAR (a tab of Vocabulary)
// =============================================
const GRAMMAR_CATS = [
    { id: 'all',       title: 'All',            icon: '全', theme: 'all' },
    { id: 'sentences', title: 'Basic sentences', icon: '文', theme: 'learning' },
    { id: 'particles', title: 'Particles',      icon: '助', theme: 'shopping' },
    { id: 'verbs',     title: 'Verbs',          icon: '動', theme: 'travel' },
    { id: 'describe',  title: 'Describing',     icon: '形', theme: 'eating' },
    { id: 'asking',    title: 'Asking',         icon: '問', theme: 'greetings' }
];

// [id, topic, pattern, romaji, meaning, explanation, examples: [Japanese, kana, romaji, English]]
const GRAMMAR_LIST = [
    ['desu', 'sentences', 'A は B です', 'A wa B desu', 'A is B', 'は marks what you are talking about. It is written “ha” but read “wa” here. です ends the sentence politely.', [
        ['私は学生です。', 'わたしはがくせいです。', 'Watashi wa gakusei desu.', 'I am a student.'],
        ['これは水です。', 'これはみずです。', 'Kore wa mizu desu.', 'This is water.']]],
    ['janai', 'sentences', 'A は B じゃないです', 'A wa B ja nai desu', 'A is not B', 'Swap です for じゃないです to say something is not so. ではありません means the same and is more formal.', [
        ['私は先生じゃないです。', 'わたしはせんせいじゃないです。', 'Watashi wa sensei ja nai desu.', 'I am not a teacher.'],
        ['今日は月曜日じゃないです。', 'きょうはげつようびじゃないです。', 'Kyou wa getsuyoubi ja nai desu.', 'Today is not Monday.']]],
    ['deshita', 'sentences', 'A は B でした', 'A wa B deshita', 'A was B', 'でした is the past of です. Use it after nouns and な-adjectives.', [
        ['昨日は休みでした。', 'きのうはやすみでした。', 'Kinou wa yasumi deshita.', 'Yesterday was a day off.'],
        ['父は医者でした。', 'ちちはいしゃでした。', 'Chichi wa isha deshita.', 'My father was a doctor.']]],
    ['kore', 'sentences', 'これ・それ・あれ', 'kore / sore / are', 'this / that / that over there', 'これ is near you, それ is near the listener, and あれ is far from both. Before a noun, use この, その and あの.', [
        ['それは何ですか。', 'それはなんですか。', 'Sore wa nan desu ka?', 'What is that?'],
        ['この本は新しいです。', 'このほんはあたらしいです。', 'Kono hon wa atarashii desu.', 'This book is new.']]],
    ['aru-iru', 'sentences', '〜があります・います', '~ ga arimasu / imasu', 'there is / there are', 'Use あります for things and plants, and います for people and animals.', [
        ['駅の前に店があります。', 'えきのまえにみせがあります。', 'Eki no mae ni mise ga arimasu.', 'There is a shop in front of the station.'],
        ['庭に猫がいます。', 'にわにねこがいます。', 'Niwa ni neko ga imasu.', 'There is a cat in the garden.']]],
    ['kara-because', 'sentences', '〜から、…', '~ kara, …', 'because, so', 'The reason comes first, then から, then the result.', [
        ['暑いですから、水を飲みます。', 'あついですから、みずをのみます。', 'Atsui desu kara, mizu o nomimasu.', 'It is hot, so I will drink water.'],
        ['時間がないですから、タクシーで行きます。', 'じかんがないですから、タクシーでいきます。', 'Jikan ga nai desu kara, takushii de ikimasu.', 'I have no time, so I will go by taxi.']]],
    ['ga-but', 'sentences', '〜が、…', '~ ga, …', 'but', 'At the end of the first half, が joins two sentences that contrast.', [
        ['日本語は難しいですが、楽しいです。', 'にほんごはむずかしいですが、たのしいです。', 'Nihongo wa muzukashii desu ga, tanoshii desu.', 'Japanese is difficult, but fun.'],
        ['肉は食べますが、魚は食べません。', 'にくはたべますが、さかなはたべません。', 'Niku wa tabemasu ga, sakana wa tabemasen.', 'I eat meat, but I do not eat fish.']]],

    ['ga', 'particles', '〜が', '~ ga', 'marks who or what does it', 'が points at the subject, often as new information or as the answer to “who?” or “what?”.', [
        ['雨が降っています。', 'あめがふっています。', 'Ame ga futte imasu.', 'It is raining.'],
        ['誰が来ましたか。', 'だれがきましたか。', 'Dare ga kimashita ka?', 'Who came?']]],
    ['o', 'particles', '〜を', '~ o', 'marks what the action is done to', 'を comes after the thing you eat, read, buy and so on. It is read “o”.', [
        ['パンを食べます。', 'パンをたべます。', 'Pan o tabemasu.', 'I eat bread.'],
        ['本を読みます。', 'ほんをよみます。', 'Hon o yomimasu.', 'I read a book.']]],
    ['ni', 'particles', '〜に', '~ ni', 'to, at, in, on', 'に marks where you are going, where something is, or the time something happens.', [
        ['七時に起きます。', 'しちじにおきます。', 'Shichiji ni okimasu.', 'I get up at seven.'],
        ['学校に行きます。', 'がっこうにいきます。', 'Gakkou ni ikimasu.', 'I go to school.']]],
    ['e', 'particles', '〜へ', '~ e', 'towards, to', 'へ marks the direction of travel. It is written “he” but read “e”. に also works for a destination.', [
        ['日本へ行きます。', 'にほんへいきます。', 'Nihon e ikimasu.', 'I am going to Japan.'],
        ['家へ帰ります。', 'いえへかえります。', 'Ie e kaerimasu.', 'I am going home.']]],
    ['de', 'particles', '〜で', '~ de', 'at, in; by, with', 'で marks where an action happens, or what you use to do it.', [
        ['図書館で勉強します。', 'としょかんでべんきょうします。', 'Toshokan de benkyou shimasu.', 'I study at the library.'],
        ['電車で行きます。', 'でんしゃでいきます。', 'Densha de ikimasu.', 'I go by train.']]],
    ['to', 'particles', '〜と', '~ to', 'and; with', 'と joins nouns into a full list, or shows who you do something with. It does not join sentences.', [
        ['犬と猫がいます。', 'いぬとねこがいます。', 'Inu to neko ga imasu.', 'There is a dog and a cat.'],
        ['友達と話します。', 'ともだちとはなします。', 'Tomodachi to hanashimasu.', 'I talk with a friend.']]],
    ['mo', 'particles', '〜も', '~ mo', 'also, too', 'も takes the place of は, が or を.', [
        ['私も行きます。', 'わたしもいきます。', 'Watashi mo ikimasu.', 'I am going too.'],
        ['お茶も飲みます。', 'おちゃものみます。', 'Ocha mo nomimasu.', 'I drink tea too.']]],
    ['no', 'particles', 'A の B', 'A no B', 'A’s B, B of A', 'の links two nouns. The main noun comes last.', [
        ['私の傘です。', 'わたしのかさです。', 'Watashi no kasa desu.', 'It is my umbrella.'],
        ['日本語の先生です。', 'にほんごのせんせいです。', 'Nihongo no sensei desu.', 'They are a Japanese teacher.']]],
    ['kara-made', 'particles', '〜から〜まで', '~ kara ~ made', 'from … to …', 'Works for both time and place. Each half can also be used alone.', [
        ['九時から五時まで働きます。', 'くじからごじまではたらきます。', 'Kuji kara goji made hatarakimasu.', 'I work from nine to five.'],
        ['家から駅まで歩きます。', 'いえからえきまであるきます。', 'Ie kara eki made arukimasu.', 'I walk from home to the station.']]],

    ['masu', 'verbs', '〜ます・〜ません', '~ masu / ~ masen', 'do / do not', 'The polite form of a verb. It covers habits and the future. Change ます to ません for “not”.', [
        ['毎日コーヒーを飲みます。', 'まいにちコーヒーをのみます。', 'Mainichi koohii o nomimasu.', 'I drink coffee every day.'],
        ['明日は働きません。', 'あしたははたらきません。', 'Ashita wa hatarakimasen.', 'I will not work tomorrow.']]],
    ['mashita', 'verbs', '〜ました・〜ませんでした', '~ mashita / ~ masen deshita', 'did / did not', 'The polite past. Change ます to ました, or ません to ませんでした.', [
        ['昨日映画を見ました。', 'きのうえいがをみました。', 'Kinou eiga o mimashita.', 'I watched a film yesterday.'],
        ['朝ご飯を食べませんでした。', 'あさごはんをたべませんでした。', 'Asagohan o tabemasen deshita.', 'I did not eat breakfast.']]],
    ['tai', 'verbs', '〜たいです', '~ tai desu', 'want to do', 'Take ます off the verb and add たいです. Use it for your own wishes, or to ask about someone else’s.', [
        ['海に行きたいです。', 'うみにいきたいです。', 'Umi ni ikitai desu.', 'I want to go to the sea.'],
        ['何を食べたいですか。', 'なにをたべたいですか。', 'Nani o tabetai desu ka?', 'What do you want to eat?']]],
    ['mashou', 'verbs', '〜ましょう', '~ mashou', 'let’s', 'Change ます to ましょう to suggest doing something together.', [
        ['行きましょう。', 'いきましょう。', 'Ikimashou.', 'Let’s go.'],
        ['ここで休みましょう。', 'ここでやすみましょう。', 'Koko de yasumimashou.', 'Let’s rest here.']]],
    ['teiru', 'verbs', '〜ています', '~ te imasu', 'is doing; is in a state', 'Use the て-form with います for something happening now, or for a state that continues.', [
        ['今、本を読んでいます。', 'いま、ほんをよんでいます。', 'Ima, hon o yonde imasu.', 'I am reading a book now.'],
        ['東京に住んでいます。', 'とうきょうにすんでいます。', 'Toukyou ni sunde imasu.', 'I live in Tokyo.']]],

    ['i-adj', 'describe', 'い-adjectives', 'i-keiyoushi', 'words like 高い and 小さい', 'They go straight before a noun. For “not”, change the last い to くない. いい is irregular and becomes よくない.', [
        ['小さい犬です。', 'ちいさいいぬです。', 'Chiisai inu desu.', 'It is a small dog.'],
        ['この店は高くないです。', 'このみせはたかくないです。', 'Kono mise wa takakunai desu.', 'This shop is not expensive.']]],
    ['katta', 'describe', '〜かったです', '~ katta desu', 'was (い-adjectives)', 'For the past, change the last い to かった. Do not use でした here.', [
        ['旅行は楽しかったです。', 'りょこうはたのしかったです。', 'Ryokou wa tanoshikatta desu.', 'The trip was fun.'],
        ['昨日は寒かったです。', 'きのうはさむかったです。', 'Kinou wa samukatta desu.', 'It was cold yesterday.']]],
    ['na-adj', 'describe', 'な-adjectives', 'na-keiyoushi', 'words like 静か and きれい', 'Add な before a noun. At the end of a sentence, leave な out. きれい ends in い but belongs to this group.', [
        ['静かな町です。', 'しずかなまちです。', 'Shizuka na machi desu.', 'It is a quiet town.'],
        ['この花はきれいです。', 'このはなはきれいです。', 'Kono hana wa kirei desu.', 'This flower is pretty.']]],
    ['suki', 'describe', '〜が好きです', '~ ga suki desu', 'like', 'The thing you like takes が, not を. For “do not like”, use 好きじゃないです.', [
        ['猫が好きです。', 'ねこがすきです。', 'Neko ga suki desu.', 'I like cats.'],
        ['どんな音楽が好きですか。', 'どんなおんがくがすきですか。', 'Donna ongaku ga suki desu ka?', 'What kind of music do you like?']]],
    ['yori', 'describe', 'A は B より〜', 'A wa B yori ~', 'A is more … than B', 'より comes after the thing you compare with. The adjective itself does not change.', [
        ['電車はバスより速いです。', 'でんしゃはバスよりはやいです。', 'Densha wa basu yori hayai desu.', 'Trains are faster than buses.'],
        ['今日は昨日より暑いです。', 'きょうはきのうよりあついです。', 'Kyou wa kinou yori atsui desu.', 'Today is hotter than yesterday.']]],

    ['ka', 'asking', '〜か', '~ ka', 'makes a question', 'Add か to the end of a polite sentence. The word order stays the same.', [
        ['学生ですか。', 'がくせいですか。', 'Gakusei desu ka?', 'Are you a student?'],
        ['魚を食べますか。', 'さかなをたべますか。', 'Sakana o tabemasu ka?', 'Do you eat fish?']]],
    ['question-words', 'asking', '何・誰・どこ・いつ', 'nani / dare / doko / itsu', 'what / who / where / when', 'Put the question word where the answer would go. 何 is read “nan” before です.', [
        ['トイレはどこですか。', '', 'Toire wa doko desu ka?', 'Where is the toilet?'],
        ['誕生日はいつですか。', 'たんじょうびはいつですか。', 'Tanjoubi wa itsu desu ka?', 'When is your birthday?']]],
    ['tekudasai', 'asking', '〜てください', '~ te kudasai', 'please do', 'Use the て-form with ください to ask someone to do something.', [
        ['ちょっと待ってください。', 'ちょっとまってください。', 'Chotto matte kudasai.', 'Please wait a moment.'],
        ['もう一度言ってください。', 'もういちどいってください。', 'Mou ichido itte kudasai.', 'Please say it again.']]],
    ['naidekudasai', 'asking', '〜ないでください', '~ naide kudasai', 'please do not', 'Use the ない-form with でください to ask someone not to do something.', [
        ['ここで写真を撮らないでください。', 'ここでしゃしんをとらないでください。', 'Koko de shashin o toranaide kudasai.', 'Please do not take photos here.'],
        ['心配しないでください。', 'しんぱいしないでください。', 'Shinpai shinaide kudasai.', 'Please do not worry.']]],
    ['temoii', 'asking', '〜てもいいですか', '~ te mo ii desu ka', 'may I …?', 'Use the て-form with もいいですか to ask for permission.', [
        ['ここに座ってもいいですか。', 'ここにすわってもいいですか。', 'Koko ni suwatte mo ii desu ka?', 'May I sit here?'],
        ['窓を開けてもいいですか。', 'まどをあけてもいいですか。', 'Mado o akete mo ii desu ka?', 'May I open the window?']]],
    ['masenka', 'asking', '〜ませんか', '~ masen ka', 'would you like to …?', 'A polite invitation. It leaves the other person more room to say no than ましょう.', [
        ['一緒に食べませんか。', 'いっしょにたべませんか。', 'Issho ni tabemasen ka?', 'Would you like to eat together?'],
        ['映画を見ませんか。', 'えいがをみませんか。', 'Eiga o mimasen ka?', 'Would you like to watch a film?']]]
].map(([id, cat, pattern, roma, meaning, note, examples]) => ({
    id, cat, pattern, roma, meaning, note,
    examples: examples.map(([jp, kana, romaji, en]) => ({ jp, kana, roma: romaji, en }))
}));

const GRAMMAR_STORAGE_KEY = 'jll-grammar-learned-v1';
const grammarState = { query: '', cat: 'all', learnedOnly: false };
const grammarLearned = new Set();

/** True when the pattern matches by English, romaji or Japanese. */
function grammarMatches(item, rawQuery) {
    const query = rawQuery.trim().toLowerCase();
    if (!query) return true;
    if (/[a-z0-9]/.test(query)) {
        const plain = text => text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
        const text = [item.roma, item.meaning, ...item.examples.flatMap(e => [e.roma, e.en])].map(plain).join(' | ');
        return (' ' + text).includes(' ' + plain(query));
    }
    const jp = query.replace(/[\s〜~・。、]/g, '');
    return [item.pattern, ...item.examples.flatMap(e => [e.jp, e.kana])].some(t => t.replace(/[\s〜・。、]/g, '').includes(jp));
}

function grammarCardHtml(item) {
    const learned = grammarLearned.has(item.id);
    const cat = GRAMMAR_CATS.find(c => c.id === item.cat);
    return `
        <article class="kanji-card grammar-card" data-cat-theme="${cat.theme}">
            <div class="kanji-card-top">
                <div class="kanji-card-title">
                    <h3 lang="ja">${escapeHtml(item.pattern)}</h3>
                    <span class="grammar-roma">${escapeHtml(item.roma)}</span>
                </div>
                <button type="button" class="learn-toggle" data-grammar="${item.id}" aria-pressed="${learned}" aria-label="${learned ? 'Learned' : 'Learn'}: ${escapeHtml(item.pattern)}" title="${learned ? 'Mark as not learned' : 'Mark as learned'}">
                    <i class='bx bx-check'></i><span>${learned ? 'Learned' : 'Learn'}</span>
                </button>
            </div>
            <p class="grammar-meaning">${escapeHtml(item.meaning)}</p>
            <p class="grammar-note">${escapeHtml(item.note)}</p>
            <ul class="grammar-examples">
                ${item.examples.map(e => `<li><b lang="ja">${e.jp}</b>${e.kana ? `<span lang="ja">${e.kana}</span>` : ''}<i class="grammar-roma">${escapeHtml(e.roma)}</i><em>${escapeHtml(e.en)}</em></li>`).join('')}
            </ul>
        </article>`;
}

function renderGrammarPage() {
    const grid = document.getElementById('grammar-cards');
    if (!grid) return;
    const pool = GRAMMAR_LIST.filter(g => grammarMatches(g, grammarState.query)
        && (!grammarState.learnedOnly || grammarLearned.has(g.id)));
    const shown = pool.filter(g => grammarState.cat === 'all' || g.cat === grammarState.cat);

    document.getElementById('grammar-cats').innerHTML = GRAMMAR_CATS.map(cat => {
        const active = cat.id === grammarState.cat;
        const count = cat.id === 'all' ? pool.length : pool.filter(g => g.cat === cat.id).length;
        return `<button type="button" class="phrase-cat${active ? ' active' : ''}" data-cat="${cat.id}" data-cat-theme="${cat.theme}" aria-pressed="${active}">
            <span class="kanji-cat-icon" lang="ja" aria-hidden="true">${cat.icon}</span><span>${escapeHtml(cat.title)}</span><span class="phrase-cat-count">${count}</span></button>`;
    }).join('');

    const noneLearned = grammarState.learnedOnly && !grammarState.query;
    grid.innerHTML = shown.length ? shown.map(grammarCardHtml).join('') : `
        <div class="vocab-empty">
            <img class="empty-panda" src="mascot/panda-think.svg" width="96" height="96" alt="">
            <h3>${noneLearned ? 'No learned grammar here yet' : 'No grammar found'}</h3>
            <p>${noneLearned ? 'Tap Learn on a card and it will be kept here.' : 'Try an English meaning like “want”, romaji like “desu”, or a pattern like ください.'}</p>
            <button type="button" class="vocab-empty-reset" id="grammar-reset">Show all grammar</button>
        </div>`;

    document.getElementById('grammar-count').textContent = shown.length === GRAMMAR_LIST.length
        ? `${shown.length} patterns` : `${shown.length} of ${GRAMMAR_LIST.length} patterns`;
    document.getElementById('grammar-learned-count').textContent = String(grammarLearned.size);
    document.getElementById('grammar-learned-filter').setAttribute('aria-pressed', String(grammarState.learnedOnly));
    document.getElementById('grammar-clear').hidden = !grammarState.query;
}

function saveGrammarLearned() {
    try { localStorage.setItem(GRAMMAR_STORAGE_KEY, JSON.stringify([...grammarLearned])); } catch (e) { /* storage unavailable */ }
}

function initGrammarPage() {
    const page = document.getElementById('vocab-panel-grammar');
    const search = document.getElementById('grammar-search');
    if (!page || !search) return;
    try {
        const saved = JSON.parse(localStorage.getItem(GRAMMAR_STORAGE_KEY) || '[]');
        GRAMMAR_LIST.forEach(g => { if (saved.includes(g.id)) grammarLearned.add(g.id); });
    } catch (e) { /* storage unavailable */ }

    search.addEventListener('input', () => {
        grammarState.query = search.value;
        renderGrammarPage();
    });

    page.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        let refocus = '';
        if (button.dataset.grammar) {
            const id = button.dataset.grammar;
            if (!grammarLearned.delete(id)) grammarLearned.add(id);
            saveGrammarLearned();
            playSound(grammarLearned.has(id) ? 'correct' : 'undo');
            refocus = `[data-grammar="${id}"]`;
        } else if (button.dataset.cat) {
            grammarState.cat = button.dataset.cat;
            refocus = `[data-cat="${button.dataset.cat}"]`;
        } else if (button.id === 'grammar-learned-filter') {
            grammarState.learnedOnly = !grammarState.learnedOnly;
        } else if (button.id === 'grammar-clear' || button.id === 'grammar-reset') {
            grammarState.query = search.value = '';
            if (button.id === 'grammar-reset') Object.assign(grammarState, { cat: 'all', learnedOnly: false });
            refocus = '#grammar-search';
        } else {
            return;
        }
        // The chip row is redrawn, so keep its scroll position on phones.
        const chips = document.getElementById('grammar-cats');
        const left = chips.scrollLeft;
        renderGrammarPage();
        chips.scrollLeft = left;
        const target = refocus && page.querySelector(refocus);
        if (target) target.focus({ preventScroll: true });
    });

    renderGrammarPage();
}

/** Home: the Hiragana card goes from あいうえお to かきくけこ and on, one tile after another. */
function initHomeKana() {
    const row = document.getElementById('home-kana');
    if (!row || !row.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rows = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'らりるれろ'];
    const tiles = [...row.children];
    let at = 0;
    setInterval(() => {
        // Wait while the page is out of sight or someone is looking at a row
        if (document.hidden || !row.offsetParent || row.matches(':hover')) return;
        at = (at + 1) % rows.length;
        const next = [...rows[at]];
        tiles.forEach((tile, i) => {
            const out = tile.animate([{ transform: 'none' }, { transform: 'rotateX(90deg)' }], { duration: 170, delay: i * 80, easing: 'ease-in', fill: 'forwards' });
            out.onfinish = () => {
                tile.textContent = next[i];
                tile.animate([{ transform: 'rotateX(-90deg)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
                out.cancel();
            };
        });
    }, 2600);
}

document.addEventListener('DOMContentLoaded', () => {
    initHomeKana();
    initKanjiPage();
    initGrammarPage();
    setupLearnPage();
    initLettersPage();
    initVocabPage();
    initGamesPage();
    initTryPage();
    initTypingPage();
    initVocabTabs();
    initAccountMenu();
    // The landing page links straight to the story map
    if (location.hash === '#learn') showPage('learn', document.getElementById('nav-learn'));
});

// =============================================
//  TYPING TEST PAGE
// =============================================

function initTypingPage() {
    const input = document.getElementById('typing-input');
    const arena = document.getElementById('tt-arena');
    const resultsCard = document.getElementById('tt-results');
    const queueEl = document.getElementById('tt-queue');
    const targetJpEl = document.getElementById('tt-target-jp');
    const targetRomaEl = document.getElementById('tt-target-roma');
    const targetEnEl = document.getElementById('tt-target-en');
    const liveKanaEl = document.getElementById('tt-live-kana');
    const inputWrap = input ? input.closest('.tt-input-wrap') : null;

    const timerLabelEl = document.getElementById('tt-timer-label');
    const timerValEl = document.getElementById('tt-timer-val');
    const wpmValEl = document.getElementById('tt-wpm-val');
    const accValEl = document.getElementById('tt-acc-val');
    const streakValEl = document.getElementById('tt-streak-val');

    const skipBtn = document.getElementById('tt-skip-btn');
    const restartBtn = document.getElementById('tt-restart-btn');
    const againBtn = document.getElementById('tt-again-btn');
    const hintToggleBtn = document.getElementById('tt-hint-toggle');
    const keyboardBtns = document.querySelectorAll('[data-tt-keyboard]');

    if (!input || !arena || !targetJpEl) return;

    function buildPool(category) {
        if (category === 'hiragana') {
            const items = [];
            DATA.hiragana.rows.forEach(row => row.forEach(cell => {
                if (cell) items.push({ jp: cell.c, roma: cell.r, en: '' });
            }));
            DATA.hiragana.extra.forEach(cell => items.push({ jp: cell.c, roma: cell.r, en: '' }));
            return items;
        }
        if (category === 'katakana') {
            const items = [];
            DATA.katakana.rows.forEach(row => row.forEach(cell => {
                if (cell) items.push({ jp: cell.c, roma: cell.r, en: '' });
            }));
            DATA.katakana.extra.forEach(cell => items.push({ jp: cell.c, roma: cell.r, en: '' }));
            return items;
        }
        if (category === 'phrases') {
            return DICTIONARY
                .filter(e => e.roma && e.roma.includes(' ') && /^[ぁ-んー]+$/.test(e.kana))
                .map(e => ({ jp: e.kana, roma: e.roma, en: e.en }));
        }
        // words
        return DICTIONARY
            .filter(e => !e.roma || !e.roma.includes(' '))
            .filter(e => /^[ぁ-んァ-ンー]+$/.test(e.kana))
            .map(e => ({
                jp: e.kana,
                roma: e.roma || kanaToRomaji(e.kana),
                en: e.en
            }));
    }

    function shuffle(arr) {
        const copy = arr.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    const state = {
        category: 'hiragana',
        limit: '30s',
        keyboard: 'english', // 'english' = romaji converts to kana, 'japanese' = kana typed directly
        showHint: true,
        queue: [],
        index: 0,
        started: false,
        finished: false,
        startTime: 0,
        timerId: null,
        completedCount: 0,
        correctChars: 0,
        correctRomaChars: 0,
        errorCount: 0,
        keystrokes: 0,
        correctKeystrokes: 0,
        streak: 0,
        bestStreak: 0,
        prevTypedLen: 0,
        hadMistakeOnCurrent: false,
        composing: false
    };

    function isTimedMode() {
        return state.limit.endsWith('s');
    }

    function getLimitNumber() {
        return parseInt(state.limit, 10) || 30;
    }

    function keyboardLabel() {
        return state.keyboard === 'japanese' ? 'Japanese keyboard' : 'English keyboard';
    }

    function defaultLiveHint() {
        return state.keyboard === 'japanese'
            ? 'Japanese keyboard: type kana directly, e.g. か'
            : 'Romaji auto-converts as you type';
    }

    function syncKeyboardUi() {
        const japanese = state.keyboard === 'japanese';
        input.placeholder = japanese
            ? 'Type kana directly, e.g. か...'
            : 'Start typing in romaji, e.g. ka for か...';
        input.setAttribute('lang', japanese ? 'ja' : 'en');
        keyboardBtns.forEach(btn => {
            const active = btn.dataset.ttKeyboard === state.keyboard;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-pressed', String(active));
        });
    }

    function fillQueue(minRemaining) {
        const pool = buildPool(state.category);
        if (!pool.length) return;
        while (state.queue.length - state.index < minRemaining) {
            state.queue.push(...shuffle(pool).map(item => ({ ...item, status: 'pending' })));
        }
    }

    function normalizeForMode(str) {
        // English keyboard converts romaji as you type; Japanese keyboard input is kana already.
        const converted = state.keyboard === 'japanese' ? str : romajiToKana(str);
        return state.category === 'katakana' ? hiraToKata(converted) : converted;
    }

    function settleTyped(typed) {
        // Only the English keyboard has pending romaji letters ("k" before "ka").
        return state.keyboard === 'japanese' ? typed : typed.replace(/[a-zA-Z]+$/, '');
    }

    function escapeHtml(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function renderQueue() {
        if (!queueEl) return;
        const start = Math.max(0, state.index - 2);
        const slice = state.queue.slice(start, start + 8);
        queueEl.innerHTML = slice.map((item, offset) => {
            const realIdx = start + offset;
            let cls = 'tt-queue-chip';
            if (realIdx === state.index) cls += ' is-current';
            else if (item.status === 'done') cls += ' is-done';
            else if (item.status === 'skipped') cls += ' is-skipped';
            return `<span class="${cls}">${escapeHtml(item.jp)}</span>`;
        }).join('');
    }

    function renderTarget(typedConverted = '') {
        const current = state.queue[state.index];
        if (!current) return;

        // Ignore trailing incomplete ASCII letters so typing "k" before "ka" doesn't flash red
        const settled = settleTyped(typedConverted);
        let hasMismatch = settled.length > 0 && !current.jp.startsWith(settled);
        let html = '';

        for (let i = 0; i < current.jp.length; i++) {
            const ch = current.jp[i];
            let cls = 'tt-char';
            if (i < settled.length) {
                if (settled[i] === ch && !hasMismatch) {
                    cls += ' is-match';
                } else {
                    cls += ' is-wrong';
                    hasMismatch = true;
                }
            }
            html += `<span class="${cls}">${escapeHtml(ch)}</span>`;
        }

        targetJpEl.innerHTML = html;
        if (inputWrap) inputWrap.classList.toggle('has-error', hasMismatch);

        if (targetRomaEl) {
            targetRomaEl.textContent = current.roma;
            targetRomaEl.hidden = !state.showHint;
        }
        if (targetEnEl) {
            targetEnEl.textContent = current.en || '';
        }
    }

    function updateMetrics() {
        const elapsedSec = state.started ? Math.max(0.5, (Date.now() - state.startTime) / 1000) : 0;
        const mins = elapsedSec / 60;

        if (timerLabelEl && timerValEl) {
            if (isTimedMode()) {
                timerLabelEl.textContent = 'Time Left';
                const left = state.started ? Math.max(0, Math.ceil(getLimitNumber() - elapsedSec)) : getLimitNumber();
                timerValEl.textContent = `${left}s`;
            } else {
                timerLabelEl.textContent = 'Progress';
                timerValEl.textContent = `${state.completedCount}/${getLimitNumber()}`;
            }
        }

        const wpm = state.started ? Math.round((state.correctRomaChars / 5) / mins) : 0;
        const acc = state.keystrokes > 0
            ? Math.max(0, Math.min(100, Math.round((state.correctKeystrokes / state.keystrokes) * 100)))
            : 100;

        if (wpmValEl) wpmValEl.innerHTML = `${wpm} <small>WPM</small>`;
        if (accValEl) accValEl.textContent = `${acc}%`;
        if (streakValEl) streakValEl.textContent = String(state.streak);
    }

    function finishSession() {
        if (state.finished) return;
        state.finished = true;
        if (document.getElementById('page-typing').classList.contains('active')) playSound('finish');
        clearInterval(state.timerId);
        state.timerId = null;

        const elapsedSec = isTimedMode()
            ? getLimitNumber()
            : Math.max(1, (Date.now() - state.startTime) / 1000);
        const mins = elapsedSec / 60;
        const wpm = state.started ? Math.round((state.correctRomaChars / 5) / mins) : 0;
        const cpm = state.started ? Math.round(state.correctChars / mins) : 0;
        const acc = state.keystrokes > 0
            ? Math.max(0, Math.min(100, Math.round((state.correctKeystrokes / state.keystrokes) * 100)))
            : 100;

        document.getElementById('tt-res-wpm').textContent = `${wpm} WPM`;
        document.getElementById('tt-res-cpm').textContent = `${cpm} kana/min`;
        document.getElementById('tt-res-acc').textContent = `${acc}%`;
        document.getElementById('tt-res-chars').textContent = `${state.completedCount} done · ${state.errorCount} typos`;
        document.getElementById('tt-res-count').textContent = String(state.completedCount);
        document.getElementById('tt-res-cat').textContent = `${state.category} · ${state.limit} · ${keyboardLabel()}`;
        document.getElementById('tt-res-streak').textContent = String(state.bestStreak);

        // The panda cheers a good round and studies along after a rough one.
        const goodRound = state.completedCount > 0 && acc >= 80;
        document.getElementById('tt-panda').src = `mascot/panda-${goodRound ? 'cheer' : 'study'}.svg`;
        document.getElementById('tt-panda-says').innerHTML = goodRound
            ? '<span lang="ja">よくできました！</span> Well done!'
            : '<span lang="ja">もう一回！</span> One more time!';

        arena.hidden = true;
        if (resultsCard) resultsCard.hidden = false;
    }

    function startTimer() {
        if (state.started) return;
        state.started = true;
        state.startTime = Date.now();
        state.timerId = setInterval(() => {
            updateMetrics();
            if (isTimedMode()) {
                const elapsed = (Date.now() - state.startTime) / 1000;
                if (elapsed >= getLimitNumber()) finishSession();
            }
        }, 200);
    }

    function resetSession(shouldFocus = true) {
        clearInterval(state.timerId);
        state.timerId = null;
        state.queue = [];
        state.index = 0;
        state.started = false;
        state.finished = false;
        state.startTime = 0;
        state.completedCount = 0;
        state.correctChars = 0;
        state.correctRomaChars = 0;
        state.errorCount = 0;
        state.keystrokes = 0;
        state.correctKeystrokes = 0;
        state.streak = 0;
        state.bestStreak = 0;
        state.prevTypedLen = 0;
        state.hadMistakeOnCurrent = false;

        if (!isTimedMode()) {
            fillQueue(getLimitNumber());
            state.queue = state.queue.slice(0, getLimitNumber());
        } else {
            fillQueue(16);
        }

        arena.hidden = false;
        if (resultsCard) resultsCard.hidden = true;
        syncKeyboardUi();
        input.value = '';
        if (liveKanaEl) liveKanaEl.textContent = defaultLiveHint();

        renderQueue();
        renderTarget('');
        updateMetrics();
        if (shouldFocus && document.getElementById('page-typing').classList.contains('active')) {
            input.focus();
        }
    }

    function advanceItem(wasSkipped = false) {
        const current = state.queue[state.index];
        if (!current) return;

        if (wasSkipped) {
            current.status = 'skipped';
            state.streak = 0;
            state.errorCount++;
        } else {
            current.status = 'done';
            state.completedCount++;
            state.correctChars += current.jp.length;
            state.correctRomaChars += Math.max(1, current.roma.replace(/\s+/g, '').length);
            playSound('correct');
            if (!state.hadMistakeOnCurrent) {
                state.streak++;
                if (state.streak > state.bestStreak) state.bestStreak = state.streak;
            } else {
                state.streak = 0;
            }
        }

        state.index++;
        state.prevTypedLen = 0;
        state.hadMistakeOnCurrent = false;
        input.value = '';
        if (liveKanaEl) liveKanaEl.textContent = defaultLiveHint();

        if (!isTimedMode() && state.index >= state.queue.length) {
            updateMetrics();
            finishSession();
            return;
        }

        if (isTimedMode()) fillQueue(14);
        renderQueue();
        renderTarget('');
        updateMetrics();
    }

    function handleTypingInput() {
        if (state.finished) return;
        const current = state.queue[state.index];
        if (!current) return;

        const raw = input.value;
        if (!state.started && raw.length > 0) startTimer();

        const converted = normalizeForMode(raw);
        if (converted !== raw) {
            input.value = converted;
            input.selectionStart = input.selectionEnd = converted.length;
        }

        const settled = settleTyped(converted);
        if (raw.length > state.prevTypedLen) {
            state.keystrokes++;
            const prefixMatches = current.jp.startsWith(settled);
            if (prefixMatches) {
                state.correctKeystrokes++;
                if (settled !== current.jp) playSound('key');
            } else {
                state.errorCount++;
                state.hadMistakeOnCurrent = true;
                playSound('wrong');
            }
        }
        state.prevTypedLen = input.value.length;

        if (liveKanaEl) {
            if (!converted) {
                liveKanaEl.textContent = defaultLiveHint();
            } else if (state.keyboard === 'japanese' && /[a-zA-Z]/.test(converted)) {
                liveKanaEl.textContent = `Typed: ${converted} · use English keyboard for romaji`;
            } else {
                liveKanaEl.textContent = `Typed: ${converted}`;
            }
        }

        renderTarget(converted);
        updateMetrics();

        // Auto-advance as soon as the full Japanese prompt matches
        if (converted === current.jp) {
            advanceItem(false);
        }
    }

    input.addEventListener('compositionstart', () => { state.composing = true; });
    input.addEventListener('compositionend', () => {
        state.composing = false;
        handleTypingInput();
    });
    input.addEventListener('input', () => {
        if (!state.composing) handleTypingInput();
    });
    input.addEventListener('keydown', (e) => {
        // Let the IME handle keys while a Japanese composition is still open.
        if (e.isComposing || state.composing || e.keyCode === 229) return;
        if (e.key === 'Tab') {
            e.preventDefault();
            if (!state.finished) advanceItem(true);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const current = state.queue[state.index];
            if (current && input.value.trim() === current.jp) advanceItem(false);
        }
    });

    if (skipBtn) skipBtn.addEventListener('click', () => {
        if (!state.finished) {
            advanceItem(true);
            input.focus();
        }
    });
    if (restartBtn) restartBtn.addEventListener('click', () => resetSession(true));
    if (againBtn) againBtn.addEventListener('click', () => resetSession(true));

    if (hintToggleBtn) {
        hintToggleBtn.addEventListener('click', () => {
            state.showHint = !state.showHint;
            hintToggleBtn.classList.toggle('active', state.showHint);
            hintToggleBtn.setAttribute('aria-pressed', String(state.showHint));
            hintToggleBtn.querySelector('i').className = state.showHint ? 'bx bx-show' : 'bx bx-hide';
            renderTarget(input.value);
            input.focus();
        });
    }

    document.querySelectorAll('[data-tt-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.category = btn.dataset.ttCat;
            document.querySelectorAll('[data-tt-cat]').forEach(b => b.classList.toggle('active', b === btn));
            resetSession(true);
        });
    });

    document.querySelectorAll('[data-tt-limit]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.limit = btn.dataset.ttLimit;
            document.querySelectorAll('[data-tt-limit]').forEach(b => b.classList.toggle('active', b === btn));
            resetSession(true);
        });
    });

    keyboardBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (state.keyboard === btn.dataset.ttKeyboard) {
                input.focus();
                return;
            }
            state.keyboard = btn.dataset.ttKeyboard;
            resetSession(true);
        });
    });

    resetSession(false);
}
