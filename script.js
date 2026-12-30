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
    const learnedTotal = () => vocabLearned.words.size + vocabLearned.phrases.size + kanjiLearned.size;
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
            byId('reset-note').textContent = 'Nothing is marked as learned yet.';
            return;
        }
        byId('reset-note').textContent = '';
        byId('reset-text').textContent = `Remove the Learned mark from ${total} ${total === 1 ? 'item' : 'items'}? You cannot undo this.`;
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
        saveVocabLearned();
        saveKanjiLearned();
        renderVocab();
        renderKanjiPage();
        showConfirm(false);
        byId('reset-note').textContent = 'Done. Everything is unmarked.';
        byId('reset-open').focus();
    });
    sync();
}

loadPrefs();
applyPrefs();

// =============================================
//  PAGE SWITCHER
// =============================================

function showPage(pageId, linkEl) {
    // Kanji is a tab of Vocabulary
    if (pageId === 'kanji') {
        showVocabTab('kanji');
        pageId = 'vocab';
        linkEl = document.getElementById('nav-vocabulary');
    }
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const target = document.getElementById('page-' + pageId);
    if (target) target.classList.add('active');

    document.querySelectorAll('.nav-link:not(.disabled)').forEach(l => l.classList.remove('active'));
    if (linkEl) linkEl.classList.add('active');

    // The map is fitted to the visible page, so it is drawn when Learn opens
    if (pageId === 'learn') initLearnPage();

    // Reset letter panel when navigating away
    if (pageId !== 'letters') closePanel(true);
    else requestAnimationFrame(updateLetterPeeks);

    // Focus typing input when opening Typing Test
    if (pageId === 'typing') {
        const ttInput = document.getElementById('typing-input');
        if (ttInput) setTimeout(() => ttInput.focus(), 40);
    }
}

const VOCAB_TAB_KEY = 'hirakata-vocab-tab';

/** Switches Vocabulary between "words" (with phrases) and "kanji". */
function showVocabTab(name) {
    const tab = name === 'kanji' ? 'kanji' : 'words';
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
            const next = tabs[(i + 1) % tabs.length];
            showVocabTab(next.dataset.tab);
            next.focus();
        });
    });
    try { showVocabTab(localStorage.getItem(VOCAB_TAB_KEY)); } catch (e) { /* storage unavailable */ }
}

// =============================================
//  LEARN PAGE — KYOTO ROAD MAP
// =============================================

// Design mock-up: statuses are static. Each unit walks through five
// checkpoints before the road crosses into the next Kyoto district.
const LEARN_UNITS = [
    {
        id: 1, number: 1, title: 'First Steps', jp: 'はじめの一歩', romaji: 'Hajime no ippo',
        theme: 'torii', district: 'Higashiyama', districtJp: '東山',
        done: 3, current: 3,
        checkpoints: [
            { glyph: 'あ', name: 'Vowels' },
            { glyph: 'か', name: 'K-row' },
            { glyph: 'さ', name: 'S-row' },
            { glyph: 'た', name: 'T-row' },
            { glyph: 'な', name: 'N-row' }
        ]
    },
    {
        id: 2, number: 2, title: 'Building Words', jp: 'ことばづくり', romaji: 'Kotoba zukuri',
        theme: 'bamboo', district: 'Arashiyama', districtJp: '嵐山',
        done: 0, current: -1,
        checkpoints: [
            { glyph: 'は', name: 'H-row' },
            { glyph: 'ま', name: 'M-row' },
            { glyph: 'や', name: 'Y-row' },
            { glyph: 'ら', name: 'R-row' },
            { glyph: 'わ', name: 'W-row' }
        ]
    },
    {
        id: 3, number: 3, title: 'Everyday Japanese', jp: 'まいにち日本語', romaji: 'Mainichi nihongo',
        theme: 'maple', district: 'Gion', districtJp: '祇園',
        done: 0, current: -1,
        checkpoints: [
            { glyph: '話', name: 'Greetings' },
            { glyph: '数', name: 'Numbers' },
            { glyph: '家', name: 'Family' },
            { glyph: '食', name: 'Food' },
            { glyph: '文', name: 'Phrases' }
        ]
    },
    {
        id: 4, number: 4, title: 'Kanji Trail', jp: '漢字の道', romaji: 'Kanji no michi',
        theme: 'sakura', district: 'Kitayama', districtJp: '北山',
        done: 0, current: -1,
        checkpoints: [
            { glyph: '日', name: 'Sun' },
            { glyph: '月', name: 'Moon' },
            { glyph: '火', name: 'Fire' },
            { glyph: '水', name: 'Water' },
            { glyph: '木', name: 'Tree' }
        ]
    }
];

const LEARN_THEMES = {
    torii: {
        ground: ['#dde3c2', '#c8d3aa', '#b8c79c'], groundLight: '#e9ead2',
        patchA: '#d3ddb8', patchB: '#bfce9f', sand: '#ece4cc',
        waterEdge: '#cbd6bd', water: '#8bb5ad', waterLight: '#bcd9d0'
    },
    bamboo: {
        ground: ['#d7e1c0', '#c0d1a9', '#aec495'], groundLight: '#e4ead1',
        patchA: '#cbd9b3', patchB: '#b4c89c', sand: '#e6dfc8',
        waterEdge: '#cbd8c1', water: '#7fafa8', waterLight: '#b4d5cc'
    },
    maple: {
        ground: ['#e5e0bf', '#d2cda6', '#c1b891'], groundLight: '#f0ead4',
        patchA: '#dbd5b1', patchB: '#cac49e', sand: '#f0e7d1',
        waterEdge: '#c5d0b8', water: '#84b0a8', waterLight: '#b7d5cc'
    },
    sakura: {
        ground: ['#dfe4c8', '#ccd6b4', '#bdcaa4'], groundLight: '#ebecd8',
        patchA: '#d4dec1', patchB: '#c1cfa9', sand: '#ede5cf',
        waterEdge: '#cbd8c1', water: '#8ab5ae', waterLight: '#b9d9cf'
    }
};

const LEARN_TREE_PALETTES = {
    green:  { dark: '#3d7248', mid: '#5a9957', light: '#86bd6d', dot: '#a8d38d' },
    pine:   { dark: '#2b5945', mid: '#3d7457', light: '#609a74', dot: '#8eb995' },
    maple:  { dark: '#9c3929', mid: '#c5522d', light: '#e37b38', dot: '#f0a14b' },
    amber:  { dark: '#a66a24', mid: '#cd8a2d', light: '#e9ae45', dot: '#f4c96b' },
    sakura: { dark: '#c36084', mid: '#e187a6', light: '#f2b3c9', dot: '#fbd5e1' },
    cherry: { dark: '#c36084', mid: '#e187a6', light: '#f2b3c9', dot: '#fbd5e1' },
    willow: { dark: '#5d8d4a', mid: '#82b25e', light: '#aed07f', dot: '#cbe4a4' }
};

// Four road shapes, each drawn for a wide map (tablet/desktop) and a narrow
// one (phones). Segment i always ends at checkpoint i, and only absolute
// M / L / Q / C commands with "x y" pairs are used so a road can be mirrored.
// `feature` is the clear spot each road leaves for its district's landmark.
const LEARN_SIZES = { wide: { width: 1200, height: 1080 }, narrow: { width: 420, height: 1120 } };

const LEARN_ROADS = {
    shrine: {
        wide: {
            start: 'M 600 -70',
            segs: ['L 600 130', 'L 600 330', 'L 600 530', 'L 600 730', 'L 600 930'], exit: 'L 600 1150',
            stops: [[600, 130, 'right'], [600, 330, 'left'], [600, 530, 'right'], [600, 730, 'left'], [600, 930, 'right']],
            feature: { x: 235, y: 535, rx: 150, ry: 110 }, gates: [218, 418, 618, 818], gateScale: 1.75
        },
        narrow: {
            start: 'M 210 -60',
            segs: ['L 210 130', 'L 210 340', 'L 210 550', 'L 210 760', 'L 210 970'], exit: 'L 210 1190',
            stops: [[210, 130, 'right'], [210, 340, 'left'], [210, 550, 'right'], [210, 760, 'left'], [210, 970, 'right']],
            feature: { x: 78, y: 545, rx: 52, ry: 66 }, gates: [222, 432, 642, 852], gateScale: 1.6
        }
    },
    curve: {
        wide: {
            start: 'M 960 -90',
            segs: ['C 960 0, 880 50, 760 110', 'C 620 180, 510 210, 440 310', 'C 385 390, 360 460, 360 540', 'C 360 620, 385 690, 440 770', 'C 510 870, 620 900, 760 970'],
            exit: 'C 880 1030, 960 1060, 960 1170',
            stops: [[760, 110, 'left'], [440, 310, 'left'], [360, 540, 'left'], [440, 770, 'left'], [760, 970, 'left']],
            feature: { x: 800, y: 540, rx: 280, ry: 190 }
        },
        narrow: {
            start: 'M 345 -70',
            segs: ['C 345 20, 330 70, 295 130', 'C 260 200, 190 230, 150 330', 'C 115 410, 105 470, 105 550', 'C 105 630, 115 690, 150 770', 'C 190 870, 260 890, 295 970'],
            exit: 'C 325 1040, 345 1080, 345 1190',
            stops: [[295, 130, 'left'], [150, 330, 'below'], [105, 550, 'below'], [150, 770, 'below'], [295, 970, 'left']],
            feature: { x: 298, y: 550, rx: 94, ry: 100 }
        }
    },
    streets: {
        wide: {
            start: 'M 250 -70',
            segs: ['L 250 150', 'L 250 270 Q 250 330, 310 330 L 425 330', 'L 540 330 Q 600 330, 600 390 L 600 505', 'L 600 620 Q 600 680, 660 680 L 775 680', 'L 890 680 Q 950 680, 950 740 L 950 880'],
            exit: 'L 950 1150',
            stops: [[250, 150, 'right'], [425, 330, 'below'], [600, 505, 'right'], [775, 680, 'below'], [950, 880, 'left']],
            feature: { x: 425, y: 885, rx: 118, ry: 120 },
            lanes: ['M 250 330 L 250 1100', 'M 600 -20 L 600 330', 'M 600 680 L 600 1100', 'M 950 -20 L 950 680', 'M -20 330 L 250 330', 'M 600 330 L 1220 330', 'M -20 680 L 600 680', 'M 950 680 L 1220 680'],
            laneWidth: 46
        },
        narrow: {
            start: 'M 90 -60',
            segs: ['L 90 130', 'L 90 265 Q 90 320, 145 320 L 150 320', 'L 155 320 Q 210 320, 210 375 L 210 530', 'L 210 665 Q 210 720, 265 720 L 270 720', 'L 275 720 Q 330 720, 330 775 L 330 940'],
            exit: 'L 330 1190',
            stops: [[90, 130, 'right'], [150, 320, 'below'], [210, 530, 'right'], [270, 720, 'below'], [330, 940, 'below']],
            feature: { x: 125, y: 905, rx: 88, ry: 96 },
            lanes: ['M 210 320 L 440 320', 'M -20 720 L 210 720', 'M 330 320 L 330 720'],
            laneWidth: 30
        }
    },
    loop: {
        wide: {
            start: 'M 600 -70',
            segs: ['L 600 110', 'C 600 250, 320 220, 320 450', 'M 600 110 C 600 250, 880 220, 880 450', 'M 320 450 C 320 680, 600 640, 600 780 M 880 450 C 880 680, 600 640, 600 780', 'L 600 960'],
            exit: 'L 600 1150',
            stops: [[600, 110, 'right'], [320, 450, 'left'], [880, 450, 'right'], [600, 780, 'right'], [600, 960, 'left']],
            feature: { x: 600, y: 445, rx: 165, ry: 125 }
        },
        narrow: {
            start: 'M 210 -60',
            segs: ['L 210 120', 'C 210 250, 85 230, 85 440', 'M 210 120 C 210 250, 335 230, 335 440', 'M 85 440 C 85 650, 210 620, 210 760 M 335 440 C 335 650, 210 620, 210 760', 'L 210 960'],
            exit: 'L 210 1190',
            stops: [[210, 120, 'right'], [85, 440, 'below'], [335, 440, 'below'], [210, 760, 'right'], [210, 960, 'left']],
            feature: { x: 210, y: 440, rx: 52, ry: 72 }
        }
    }
};

const LEARN_ROAD_KEY = 'hirakata-learn-roads';

// The road order is random, but remembered, so the map a learner is working
// through does not move between visits.
function makeLearnRoadPlan() {
    const kinds = Object.keys(LEARN_ROADS);
    for (let i = kinds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    return kinds.map(kind => ({ kind, flip: Math.random() < 0.5, seed: 1 + Math.floor(Math.random() * 1e6) }));
}

function getLearnRoadPlan(reshuffle = false) {
    let plan = null;
    try { plan = JSON.parse(localStorage.getItem(LEARN_ROAD_KEY)); } catch (e) { /* storage unavailable */ }
    const count = Object.keys(LEARN_ROADS).length;
    const valid = Array.isArray(plan) && plan.length === count && plan.every(p => p && LEARN_ROADS[p.kind] && Number.isFinite(p.seed));
    if (valid && !reshuffle) return plan;

    let next = makeLearnRoadPlan();
    // A reshuffle must visibly change the first road.
    while (valid && next[0].kind === plan[0].kind) next = makeLearnRoadPlan();
    try { localStorage.setItem(LEARN_ROAD_KEY, JSON.stringify(next)); } catch (e) { /* storage unavailable */ }
    return next;
}

// Picks the drawing for a page width. Wider screens get more countryside on
// both sides of the road rather than a bigger drawing.
function getLearnLayout(pageWidth) {
    const narrow = pageWidth <= 640;
    const base = narrow ? LEARN_SIZES.narrow : LEARN_SIZES.wide;
    const width = narrow ? base.width : pageWidth < 1400 ? 1200 : pageWidth < 1900 ? 1500 : 2000;
    return { shape: narrow ? 'narrow' : 'wide', wide: !narrow, width, baseWidth: base.width, baseHeight: base.height, scale: pageWidth / width };
}

// Places a road in the scene: mirrored if asked, centred, and moved down by `dy`.
function getLearnRoad(plan, layout, dy) {
    const base = LEARN_ROADS[plan.kind][layout.shape];
    const side = (layout.width - layout.baseWidth) / 2;
    const px = x => (plan.flip ? layout.baseWidth - x : x) + side;
    const movePath = d => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => `${px(+x)} ${+y + dy}`);
    // Side lanes run to the page edge, but stop short of the next district.
    const moveLane = d => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => {
        const nx = px(+x);
        const edge = +x <= 0 || +x >= layout.baseWidth;
        return `${edge ? (nx < layout.width / 2 ? -30 : layout.width + 30) : nx} ${Math.min(layout.baseHeight - 45, Math.max(35, +y)) + dy}`;
    });
    const flipSide = { left: 'right', right: 'left', below: 'below' };
    return {
        ...base,
        start: movePath(base.start),
        segs: base.segs.map(movePath),
        exit: movePath(base.exit),
        lanes: base.lanes && base.lanes.map(moveLane),
        gates: base.gates && base.gates.map(y => y + dy),
        stops: base.stops.map(([x, y, label]) => [px(x), y + dy, plan.flip ? flipSide[label] : label]),
        feature: { ...base.feature, x: px(base.feature.x), y: base.feature.y + dy }
    };
}

// Mirrors roads where needed so each one starts near the end of the last.
function linkLearnPlans(plans) {
    let last = null;
    return plans.map(plan => {
        const base = LEARN_ROADS[plan.kind].wide;
        const x = d => +d.match(/(-?[\d.]+) -?[\d.]+$/)[1];
        const W = LEARN_SIZES.wide.width;
        const from = x(base.start);
        let flip = plan.flip;
        if (last !== null && Math.abs(from - last) !== Math.abs(W - from - last)) flip = Math.abs(W - from - last) < Math.abs(from - last);
        last = flip ? W - x(base.exit) : x(base.exit);
        return { ...plan, flip };
    });
}

// The stretch of road that leads into a district: a bend from the previous
// district's exit, or a short straight for the first one.
function getLearnLead(road, previous, firstY) {
    const nums = d => (d.match(/-?[\d.]+/g) || []).map(Number);
    const [sx, sy] = nums(road.start);
    const [ax, ay] = nums(road.segs[0]);
    const inLen = Math.hypot(ax - sx, ay - sy) || 1;
    const dir = [(ax - sx) / inLen, (ay - sy) / inLen];
    if (!previous) return `M ${(sx - dir[0] / dir[1] * (sy - firstY)).toFixed(1)} ${firstY.toFixed(1)} L ${sx} ${sy}`;

    const [lx, ly] = previous.stops[previous.stops.length - 1];
    const e = nums(previous.exit);
    const [ex, ey] = e.slice(-2);
    const [bx, by] = e.length > 2 ? e.slice(-4, -2) : [lx, ly];
    const outLen = Math.hypot(ex - bx, ey - by) || 1;
    const reach = (sy - ey) * 0.6;
    const p = [ex + (ex - bx) / outLen * reach, ey + (ey - by) / outLen * reach, sx - dir[0] * reach, sy - dir[1] * reach].map(n => n.toFixed(1));
    return `M ${lx} ${ly} ${previous.exit} C ${p[0]} ${p[1]}, ${p[2]} ${p[3]}, ${sx} ${sy}`;
}

// Points along a path, used to keep scenery off the road.
function sampleLearnPath(d, steps = 14) {
    const out = [];
    let cur = [0, 0];
    (d.match(/[MLQC][^MLQC]*/g) || []).forEach(cmd => {
        const n = (cmd.match(/-?[\d.]+/g) || []).map(Number);
        const pts = [cur];
        for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]);
        if (cmd[0] !== 'M') {
            for (let s = 0; s <= steps; s++) {
                // De Casteljau works for lines, quadratics and cubics alike.
                let p = pts;
                while (p.length > 1) p = p.slice(1).map((b, i) => [p[i][0] + (b[0] - p[i][0]) * s / steps, p[i][1] + (b[1] - p[i][1]) * s / steps]);
                out.push(p[0]);
            }
        }
        cur = pts[pts.length - 1];
    });
    return out;
}

function learnSeeded(seed) {
    let s = Math.abs(Math.floor(seed)) % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

// Scenery is inline SVG so the maps stay sharp
// at any size and need no image requests.

function svgTree(x, y, r, type = 'green', rot = 0) {
    const c = LEARN_TREE_PALETTES[type] || LEARN_TREE_PALETTES.green;
    const lumps = [
        [-0.42, -0.12, 0.62], [0.32, -0.26, 0.64], [0.04, -0.48, 0.58],
        [-0.20, 0.28, 0.62], [0.38, 0.30, 0.56], [0.00, 0.02, 0.74], [-0.56, 0.28, 0.42]
    ];
    const lights = [
        [-0.28, -0.38, 0.29], [0.18, -0.42, 0.25], [-0.50, -0.08, 0.21],
        [0.00, -0.08, 0.27], [0.34, -0.22, 0.20]
    ];
    const dark = lumps.map(([dx, dy, rr]) =>
        `<circle cx="${(dx * r + r * 0.09).toFixed(1)}" cy="${(dy * r + r * 0.13).toFixed(1)}" r="${(rr * r).toFixed(1)}"/>`).join('');
    const mid = lumps.map(([dx, dy, rr]) =>
        `<circle cx="${(dx * r).toFixed(1)}" cy="${(dy * r).toFixed(1)}" r="${(rr * r).toFixed(1)}"/>`).join('');
    const light = lights.map(([dx, dy, rr]) =>
        `<circle cx="${(dx * r).toFixed(1)}" cy="${(dy * r).toFixed(1)}" r="${(rr * r).toFixed(1)}" opacity=".88"/>`).join('');
    let dots = '';
    if (type === 'sakura' || type === 'maple' || type === 'amber') {
        dots = [[-0.34, -0.26], [0.14, -0.34], [-0.06, 0.06], [0.34, 0.14], [-0.44, 0.18], [0.08, 0.34]]
            .map(([dx, dy]) => `<circle cx="${(dx * r).toFixed(1)}" cy="${(dy * r).toFixed(1)}" r="${Math.max(1.3, r * 0.055).toFixed(1)}" fill="${c.dot}" opacity=".9"/>`).join('');
    }
    return `<g transform="translate(${x} ${y}) rotate(${rot})">
        <ellipse cx="${(r * 0.24).toFixed(1)}" cy="${(r * 0.5).toFixed(1)}" rx="${(r * 1.02).toFixed(1)}" ry="${(r * 0.76).toFixed(1)}" fill="#24321f" opacity=".18"/>
        <rect x="${(-r * 0.11).toFixed(1)}" y="${(r * 0.3).toFixed(1)}" width="${(r * 0.22).toFixed(1)}" height="${(r * 0.64).toFixed(1)}" rx="${(r * 0.08).toFixed(1)}" fill="#6b4d33"/>
        <g fill="${c.dark}">${dark}</g>
        <g fill="${c.mid}">${mid}</g>
        <g fill="${c.light}">${light}</g>
        ${dots}
    </g>`;
}

function svgBamboo(x, y, s = 1) {
    const stalks = [
        { dx: -24, h: 94, lean: -15, c: '#6c984f', w: 6.2 },
        { dx: -9, h: 116, lean: -6, c: '#86ae5e', w: 5.6 },
        { dx: 7, h: 102, lean: 9, c: '#5d8a48', w: 6.4 },
        { dx: 22, h: 120, lean: 18, c: '#7aa357', w: 5.2 }
    ];
    const stalk = stalks.map(({ dx, h, lean, c, w }) => {
        const topX = dx + lean;
        const topY = -h;
        const nodes = [0.3, 0.56, 0.8].map(t => {
            const px = dx + (topX - dx) * t;
            const py = topY * t;
            return `<line x1="${(px - 5).toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px + 5).toFixed(1)}" y2="${py.toFixed(1)}" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>`;
        }).join('');
        const leaves = [
            { cx: topX - 12, cy: topY + 5, rx: 14, ry: 4.4, a: -34, f: '#90b96a' },
            { cx: topX + 12, cy: topY + 4, rx: 15, ry: 4.6, a: 30, f: '#7da75b' },
            { cx: topX - 2, cy: topY - 8, rx: 14, ry: 4, a: -68, f: '#a4c979' },
            { cx: topX + 5, cy: topY + 13, rx: 12, ry: 3.8, a: 12, f: '#648f4e' }
        ].map(l => `<ellipse cx="${l.cx.toFixed(1)}" cy="${l.cy.toFixed(1)}" rx="${l.rx}" ry="${l.ry}" fill="${l.f}" transform="rotate(${l.a} ${l.cx.toFixed(1)} ${l.cy.toFixed(1)})"/>`).join('');
        return `
            <path d="M ${dx} 0 Q ${(dx + lean * 0.35).toFixed(1)} ${(-h * 0.55).toFixed(1)} ${topX} ${topY}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>
            <path d="M ${dx - 1.5} 0 Q ${(dx + lean * 0.35 - 1.5).toFixed(1)} ${(-h * 0.55).toFixed(1)} ${topX - 1.5} ${topY}" fill="none" stroke="#c5dd96" stroke-width="1.5" stroke-linecap="round" opacity=".65"/>
            ${nodes}${leaves}`;
    }).join('');
    return `<g transform="translate(${x} ${y}) scale(${s})">
        <ellipse cx="8" cy="6" rx="38" ry="13" fill="#24321f" opacity=".17"/>
        ${stalk}
    </g>`;
}

function svgRock(x, y, r, variant = 0) {
    const shapes = [
        [[-1, 0.25], [-0.55, -0.75], [0.3, -1], [0.95, -0.2], [0.75, 0.65], [-0.25, 0.85]],
        [[-0.95, 0.1], [-0.45, -0.9], [0.45, -0.7], [1, 0.15], [0.45, 0.85], [-0.5, 0.7]],
        [[-0.85, -0.1], [-0.25, -0.95], [0.65, -0.75], [0.95, 0.3], [0.2, 0.9], [-0.65, 0.6]]
    ][Math.abs(variant) % 3];
    const pts = shapes.map(([px, py]) => `${(x + px * r).toFixed(1)},${(y + py * r).toFixed(1)}`).join(' ');
    const highlight = [[-0.35, -0.45], [0.15, -0.62], [0.5, -0.25], [-0.1, -0.1]]
        .map(([px, py]) => `${(x + px * r).toFixed(1)},${(y + py * r).toFixed(1)}`).join(' ');
    return `<g>
        <ellipse cx="${(x + r * 0.24).toFixed(1)}" cy="${(y + r * 0.38).toFixed(1)}" rx="${(r * 1.02).toFixed(1)}" ry="${(r * 0.72).toFixed(1)}" fill="#24321f" opacity=".2"/>
        <polygon points="${pts}" fill="#9d9b8e" stroke="#7d7c71" stroke-width="${Math.max(1.5, r * 0.08).toFixed(1)}" stroke-linejoin="round"/>
        <polygon points="${highlight}" fill="#c4c1b0" opacity=".7"/>
        <path d="M ${(x - r * 0.35).toFixed(1)} ${(y + r * 0.2).toFixed(1)} L ${(x + r * 0.25).toFixed(1)} ${(y + r * 0.42).toFixed(1)}" stroke="#7d7c71" stroke-width="${Math.max(1.2, r * 0.05).toFixed(1)}" stroke-linecap="round" opacity=".55"/>
    </g>`;
}

function svgStoneLantern(x, y, s = 1) {
    return `<g transform="translate(${x} ${y}) scale(${s})">
        <ellipse cx="6" cy="15" rx="17" ry="8" fill="#24321f" opacity=".2"/>
        <rect x="-3.5" y="0" width="7" height="18" rx="1.5" fill="#9c9788"/>
        <rect x="-11" y="-5" width="22" height="6" rx="2.5" fill="#b7b19f"/>
        <rect x="-8.5" y="-20" width="17" height="15" rx="2" fill="#cbc5b2"/>
        <rect x="-4.5" y="-17" width="9" height="9" rx="1.3" fill="#f6d783"/>
        <path d="M -17 -20 L -2 -32 L 0 -35 L 2 -32 L 17 -20 Z" fill="#858478" stroke="#6f6e64" stroke-width="1.5" stroke-linejoin="round"/>
        <circle cx="0" cy="-36" r="3.6" fill="#aaa593"/>
        <path d="M -12 -21 H 12" stroke="#d8d3c2" stroke-width="1.6" opacity=".6"/>
    </g>`;
}

function svgTorii(x, y, s = 1, rot = 0) {
    return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
        <rect x="-43" y="-4" width="94" height="42" rx="8" fill="#24321f" opacity=".16" transform="translate(5 5)"/>
        <rect x="-33" y="6" width="11" height="35" rx="3" fill="#b3331e"/>
        <rect x="22" y="6" width="11" height="35" rx="3" fill="#b3331e"/>
        <rect x="-35" y="34" width="15" height="9" rx="2.5" fill="#403b36"/>
        <rect x="20" y="34" width="15" height="9" rx="2.5" fill="#403b36"/>
        <rect x="-39" y="11" width="78" height="8" rx="3" fill="#a9301c"/>
        <rect x="-47" y="-6" width="94" height="12" rx="4.5" fill="#c84426"/>
        <rect x="-54" y="-10" width="108" height="7" rx="3.2" fill="#3e3834"/>
        <rect x="-44" y="-4" width="36" height="3" rx="1.5" fill="#f08a63" opacity=".55"/>
        <rect x="-7" y="-1" width="14" height="17" rx="2" fill="#3e3834" stroke="#e0b45a" stroke-width="1.6"/>
    </g>`;
}

function svgMachiya(x, y, w, h, opt = {}) {
    const roof = opt.roof || '#565a5c';
    const roofDark = opt.roofDark || '#3c4042';
    const roofLight = opt.roofLight || '#7b8081';
    const wall = opt.wall || '#b98c61';
    const wallDark = opt.wallDark || '#8d6441';
    const roofH = Math.round(h * 0.54);
    const fh = h - roofH;
    const bayY = roofH + 8;
    const bayH = Math.max(8, fh - 20);
    const innerW = w - 26;
    const gap = 5;
    const bayW = (innerW - gap * 2) / 3;

    let tiles = '';
    for (let tx = 13; tx < w - 8; tx += 11) {
        tiles += `<line x1="${tx}" y1="4" x2="${tx}" y2="${roofH - 13}" stroke="${roofDark}" stroke-width="1.6" opacity=".45"/>`;
    }
    for (let ty = 10; ty < roofH - 14; ty += 10) {
        tiles += `<line x1="8" y1="${ty}" x2="${w - 8}" y2="${ty}" stroke="${roofLight}" stroke-width="1" opacity=".28"/>`;
    }

    let bays = '';
    for (let b = 0; b < 3; b++) {
        const bx = 13 + b * (bayW + gap);
        if (b === 1) {
            bays += `<rect x="${bx.toFixed(1)}" y="${bayY}" width="${bayW.toFixed(1)}" height="${bayH}" rx="1.5" fill="${opt.noren || '#40546b'}"/>`;
            bays += `<line x1="${(bx + bayW / 2).toFixed(1)}" y1="${bayY}" x2="${(bx + bayW / 2).toFixed(1)}" y2="${(bayY + bayH * 0.6).toFixed(1)}" stroke="#dcd4c2" stroke-width="1.2" opacity=".55"/>`;
            bays += `<circle cx="${(bx + bayW / 2).toFixed(1)}" cy="${(bayY + bayH * 0.34).toFixed(1)}" r="${Math.max(2, Math.min(3, bayH * 0.1)).toFixed(1)}" fill="#f1e8d7" opacity=".9"/>`;
        } else {
            bays += `<rect x="${bx.toFixed(1)}" y="${bayY}" width="${bayW.toFixed(1)}" height="${bayH}" rx="1.5" fill="#f0e3c7"/>`;
            for (let gx = 1; gx < 4; gx++) {
                bays += `<line x1="${(bx + bayW * gx / 4).toFixed(1)}" y1="${bayY}" x2="${(bx + bayW * gx / 4).toFixed(1)}" y2="${bayY + bayH}" stroke="${wallDark}" stroke-width="1" opacity=".55"/>`;
            }
            for (let gy = 1; gy < 3; gy++) {
                bays += `<line x1="${bx.toFixed(1)}" y1="${(bayY + bayH * gy / 3).toFixed(1)}" x2="${(bx + bayW).toFixed(1)}" y2="${(bayY + bayH * gy / 3).toFixed(1)}" stroke="${wallDark}" stroke-width="1" opacity=".48"/>`;
            }
        }
    }

    const lanterns = opt.lanterns === false ? '' : `
        <circle cx="${(w * 0.2).toFixed(1)}" cy="${(roofH + 1).toFixed(1)}" r="5" fill="#c84426" stroke="#f1c56b" stroke-width="1.6"/>
        <circle cx="${(w * 0.8).toFixed(1)}" cy="${(roofH + 1).toFixed(1)}" r="5" fill="#c84426" stroke="#f1c56b" stroke-width="1.6"/>
        <circle cx="${(w * 0.2 - 1.4).toFixed(1)}" cy="${(roofH - 0.4).toFixed(1)}" r="1.5" fill="#ffb075" opacity=".85"/>
        <circle cx="${(w * 0.8 - 1.4).toFixed(1)}" cy="${(roofH - 0.4).toFixed(1)}" r="1.5" fill="#ffb075" opacity=".85"/>`;

    return `<g transform="translate(${x} ${y})">
        <rect x="8" y="10" width="${w}" height="${h}" rx="9" fill="#24321f" opacity=".2"/>
        <rect x="8" y="${roofH + 2}" width="${w - 16}" height="${fh - 4}" rx="2" fill="${wall}"/>
        <rect x="8" y="${roofH + 2}" width="${w - 16}" height="5" fill="${wallDark}" opacity=".8"/>
        ${bays}
        <rect x="6" y="${h - 9}" width="${w - 12}" height="7" rx="2.5" fill="${wallDark}"/>
        <rect x="2" y="${roofH - 14}" width="${w - 4}" height="12" rx="3" fill="${roofDark}"/>
        <rect x="4" y="2" width="${w - 8}" height="${roofH - 10}" rx="5" fill="${roof}"/>
        ${tiles}
        <rect x="7" y="${(roofH * 0.36).toFixed(1)}" width="${w - 14}" height="7" rx="2.5" fill="${roofLight}"/>
        <rect x="10" y="${(roofH * 0.36 + 1.5).toFixed(1)}" width="${w - 20}" height="2" rx="1" fill="#ffffff" opacity=".28"/>
        <rect x="6" y="4" width="${w - 12}" height="4" rx="2" fill="${roof}" opacity=".7"/>
        <rect x="6" y="${roofH - 15}" width="${w - 12}" height="3" rx="1.5" fill="#b9b1a0" opacity=".5"/>
        ${lanterns}
    </g>`;
}

function svgPond(cx, cy, rx, ry, uid, opt = {}) {
    const pads = opt.pads || [[-0.42, -0.18, 0.16, '#6f9f65'], [0.36, 0.2, 0.13, '#7fae6e'], [-0.05, 0.42, 0.1, '#5e8e59'], [0.5, -0.32, 0.08, '#83b074']];
    const lily = pads.map(([px, py, pr, col]) => {
        const lx = px * rx;
        const ly = py * ry;
        const lr = Math.max(5, pr * rx);
        return `<g transform="translate(${lx.toFixed(1)} ${ly.toFixed(1)})">
            <ellipse cx="0" cy="0" rx="${lr.toFixed(1)}" ry="${(lr * 0.62).toFixed(1)}" fill="${col}" opacity=".92"/>
            <path d="M 0 0 L ${(lr * 0.94).toFixed(1)} ${(-lr * 0.18).toFixed(1)}" stroke="#c7ddae" stroke-width="1.4" opacity=".8"/>
            <circle cx="${(-lr * 0.2).toFixed(1)}" cy="${(-lr * 0.08).toFixed(1)}" r="${Math.max(1.2, lr * 0.12).toFixed(1)}" fill="#f3bfd0" opacity="${opt.flowers === false ? 0 : 0.9}"/>
        </g>`;
    }).join('');
    const koi = opt.koi === false ? '' : `
        <g transform="translate(${(rx * 0.16).toFixed(1)} ${(ry * 0.08).toFixed(1)}) rotate(-24)">
            <path d="M -16 0 C -8 -7 7 -7 15 0 C 7 7 -8 7 -16 0 Z" fill="#e47836"/>
            <path d="M 13 0 L 22 -5 L 20 0 L 22 5 Z" fill="#d5662d"/>
            <circle cx="-9" cy="-1.5" r="1.4" fill="#2f2b25"/>
        </g>
        <g transform="translate(${(rx * -0.16).toFixed(1)} ${(ry * 0.26).toFixed(1)}) rotate(150) scale(.72)">
            <path d="M -16 0 C -8 -7 7 -7 15 0 C 7 7 -8 7 -16 0 Z" fill="#f2dec0"/>
            <path d="M -5 -4 C 1 -5 6 -3 9 -1 L 2 0 Z" fill="#d9672d"/>
            <path d="M 13 0 L 22 -5 L 20 0 L 22 5 Z" fill="#e7c69d"/>
            <circle cx="-9" cy="-1.5" r="1.4" fill="#2f2b25"/>
        </g>`;
    const scale = Math.min(1.25, Math.max(0.45, rx / 140));
    return `<g transform="translate(${cx} ${cy})">
        <ellipse cx="${(rx * 0.09).toFixed(1)}" cy="${(ry * 0.28).toFixed(1)}" rx="${(rx + 19).toFixed(1)}" ry="${(ry + 17).toFixed(1)}" fill="#24321f" opacity=".16"/>
        <ellipse cx="0" cy="0" rx="${(rx + 13).toFixed(1)}" ry="${(ry + 11).toFixed(1)}" fill="#c4bda6"/>
        <ellipse cx="0" cy="-2" rx="${(rx + 6).toFixed(1)}" ry="${(ry + 5).toFixed(1)}" fill="#979c89"/>
        <ellipse cx="0" cy="-2" rx="${rx.toFixed(1)}" ry="${ry}" fill="url(#pond-${uid})"/>
        <ellipse cx="${(-rx * 0.24).toFixed(1)}" cy="${(-ry * 0.34).toFixed(1)}" rx="${(rx * 0.42).toFixed(1)}" ry="${(ry * 0.22).toFixed(1)}" fill="#dcece5" opacity=".24"/>
        <g transform="scale(${scale})" fill="none" stroke="#eef6ee" stroke-width="2.6" stroke-linecap="round" opacity=".65">
            <path d="M -92 -34 q 26 -12 54 -2"/>
            <path d="M 34 -44 q 18 -7 38 1"/>
            <path d="M 22 40 q 24 10 52 0"/>
            <path d="M -84 34 q 18 9 40 3"/>
        </g>
        ${koi}${lily}
        <ellipse cx="${(-rx - 2).toFixed(1)}" cy="${(ry * 0.22).toFixed(1)}" rx="${(rx * 0.12 + 5).toFixed(1)}" ry="${(ry * 0.16 + 4).toFixed(1)}" fill="#a6a391" transform="rotate(-20 ${(-rx - 2).toFixed(1)} ${(ry * 0.22).toFixed(1)})"/>
        <ellipse cx="${(rx * 0.62).toFixed(1)}" cy="${(-ry * 0.74).toFixed(1)}" rx="${(rx * 0.16 + 4).toFixed(1)}" ry="${(ry * 0.18 + 4).toFixed(1)}" fill="#989786" transform="rotate(24 ${(rx * 0.62).toFixed(1)} ${(-ry * 0.74).toFixed(1)})"/>
    </g>`;
}

function svgZenGarden(uid, x, y, w, h, rocks) {
    const clipId = `zenclip-${uid}-${x}-${y}`;
    let rings = '';
    const maxInset = Math.min(w, h) * 0.42;
    for (let inset = 8, i = 0; inset < maxInset; inset += 8, i++) {
        const rw = w - inset * 2 - 14;
        const rh = h - inset * 2 - 14;
        if (rw < 24 || rh < 16) break;
        rings += `<rect x="${x + inset + 7}" y="${y + inset + 7}" width="${rw}" height="${rh}" rx="${Math.max(4, 16 - i * 1.6)}" fill="none" stroke="#cfc6b1" stroke-width="1.6" opacity=".9"/>`;
    }
    const rockRings = (rocks || []).map(([rx0, ry0, rr], i) => {
        const cx = x + rx0;
        const cy = y + ry0;
        let g = '';
        for (let k = 1; k <= 3; k++) {
            g += `<ellipse cx="${cx}" cy="${cy}" rx="${(rr + k * 15).toFixed(1)}" ry="${(rr * 0.82 + k * 12).toFixed(1)}" fill="none" stroke="#c7bea8" stroke-width="1.7" opacity=".95"/>`;
        }
        return g + svgRock(cx, cy, rr, i + 1);
    }).join('');
    const moss = [[0.12, 0.2, 0.09], [0.84, 0.76, 0.1], [0.7, 0.18, 0.06]].map(([px, py, pr]) =>
        `<ellipse cx="${(x + w * px).toFixed(1)}" cy="${(y + h * py).toFixed(1)}" rx="${(w * pr).toFixed(1)}" ry="${(h * pr * 0.72).toFixed(1)}" fill="#93ad7e" opacity=".85"/>`).join('');
    return `<g>
        <rect x="${x + 8}" y="${y + 10}" width="${w}" height="${h}" rx="18" fill="#24321f" opacity=".17"/>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="17" fill="#ede7d5" stroke="#b8ae97" stroke-width="2.5"/>
        <defs><clipPath id="${clipId}"><rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" rx="14"/></clipPath></defs>
        <g clip-path="url(#${clipId})">
            <rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" fill="#ece6d3"/>
            ${moss}${rings}${rockRings}
        </g>
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="17" fill="none" stroke="#b8ae97" stroke-width="2.5"/>
    </g>`;
}

function svgBridge(x, y, len, rot = 0, opt = {}) {
    const deck = opt.deck || '#aa7442';
    const rail = opt.rail || '#8c572f';
    const railTop = opt.railTop || '#c8935c';
    let slats = '';
    for (let sx = -len / 2 + 12; sx < len / 2 - 6; sx += 13) {
        slats += `<line x1="${sx.toFixed(1)}" y1="-10" x2="${sx.toFixed(1)}" y2="10" stroke="${rail}" stroke-width="1.4" opacity=".55"/>`;
    }
    let posts = '';
    for (let px = -len / 2 + 5; px <= len / 2 - 5; px += len / 5) {
        posts += `<circle cx="${px.toFixed(1)}" cy="-14" r="3" fill="${rail}"/><circle cx="${px.toFixed(1)}" cy="14" r="3" fill="${rail}"/>`;
    }
    return `<g transform="translate(${x} ${y}) rotate(${rot})">
        <rect x="${-len / 2 + 7}" y="-7" width="${len}" height="30" rx="9" fill="#24321f" opacity=".18"/>
        <rect x="${-len / 2}" y="-11" width="${len}" height="22" rx="4" fill="${deck}" stroke="${rail}" stroke-width="2"/>
        ${slats}
        <rect x="${-len / 2}" y="-15" width="${len}" height="5" rx="2.5" fill="${railTop}"/>
        <rect x="${-len / 2}" y="10" width="${len}" height="5" rx="2.5" fill="${rail}"/>
        ${posts}
    </g>`;
}

function svgBoat(x, y, rot = 0, s = 1) {
    return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
        <path d="M -9 -28 C 12 -16 14 12 2 32 C -10 20 -14 -12 -9 -28 Z" fill="#24321f" opacity=".18" transform="translate(5 6)"/>
        <path d="M -10 -30 C 12 -18 14 12 0 33 C -14 18 -16 -12 -10 -30 Z" fill="#8f5b36" stroke="#5e3d25" stroke-width="2"/>
        <path d="M -5 -23 C 7 -12 8 10 0 24 C -9 13 -10 -10 -5 -23 Z" fill="#c18f5c"/>
        <line x1="-8" y1="-5" x2="8" y2="-1" stroke="#6f482c" stroke-width="2"/>
        <line x1="-8" y1="8" x2="8" y2="11" stroke="#6f482c" stroke-width="2"/>
        <line x1="-2" y1="-24" x2="-2" y2="-6" stroke="#6f482c" stroke-width="2.2" stroke-linecap="round"/>
    </g>`;
}

function svgTufts(seed, count, width, height, colors) {
    const rnd = learnSeeded(seed);
    let out = '';
    for (let i = 0; i < count; i++) {
        const x = 18 + rnd() * (width - 36);
        const y = 18 + rnd() * (height - 36);
        const col = colors[i % colors.length];
        const k = 0.75 + rnd() * 0.7;
        out += `<path d="M ${x.toFixed(1)} ${y.toFixed(1)} l ${(-4 * k).toFixed(1)} ${(-7 * k).toFixed(1)} M ${x.toFixed(1)} ${y.toFixed(1)} l 0 ${(-9 * k).toFixed(1)} M ${x.toFixed(1)} ${y.toFixed(1)} l ${(4 * k).toFixed(1)} ${(-6 * k).toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.9" stroke-linecap="round" opacity=".5"/>`;
    }
    return out;
}

function svgPetals(seed, count, width, height, color, shapes = 2) {
    const rnd = learnSeeded(seed);
    let out = '';
    for (let i = 0; i < count; i++) {
        const x = 12 + rnd() * (width - 24);
        const y = 12 + rnd() * (height - 24);
        const rot = Math.round(rnd() * 180);
        const s = 0.7 + rnd() * 0.8;
        if (i % 3 === 0) {
            out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.2 * s).toFixed(1)}" fill="${color}" opacity=".62"/>`;
        } else {
            out += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(4.4 * s).toFixed(1)}" ry="${(2.2 * s).toFixed(1)}" fill="${color}" opacity=".58" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
        }
    }
    return out;
}

function svgPatch(x, y, rx, ry, fill, opacity = 0.5, rot = 0) {
    return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${opacity}" transform="rotate(${rot} ${x} ${y})"/>`;
}

// ── KYOTO BUILDINGS ────────────────────────────────────────────
// Every building is drawn from its top-left corner at its natural size (see
// LEARN_BUILDINGS) and scaled by svgBuilding(). `v` picks the colour variant.
const NOREN_COLORS = ['#40546b', '#9c3a2c', '#4d6b4a', '#6b4a68', '#a8722a'];
const ROOF_COLORS = [
    ['#565a5c', '#3c4042', '#858a8a'],
    ['#5f5148', '#41362f', '#8f7f73'],
    ['#4c5a68', '#333f4b', '#7f8e9c']
];

// A pitched roof with flared eaves, ribs and a ridge.
function svgRoof(x0, x1, top, eave, inset, [fill, dark, light], ribGap = 11) {
    const l = x0 + inset;
    const r = x1 - inset;
    const count = Math.max(3, Math.round((x1 - x0) / ribGap));
    let ribs = '';
    for (let i = 1; i < count; i++) {
        const t = i / count;
        ribs += `M ${(l + (r - l) * t).toFixed(1)} ${top + 3} L ${(x0 + 4 + (x1 - x0 - 8) * t).toFixed(1)} ${eave - 3} `;
    }
    return `<path d="M ${x0} ${eave} Q ${x0 + inset * 0.7} ${eave - 5}, ${l} ${top} L ${r} ${top} Q ${x1 - inset * 0.7} ${eave - 5}, ${x1} ${eave} Z" fill="${fill}"/>
        <path d="${ribs}" stroke="${dark}" stroke-width="1.6" opacity=".5"/>
        <path d="M ${x0} ${eave} H ${x1}" stroke="${dark}" stroke-width="6" stroke-linecap="round"/>
        <path d="M ${l - 3} ${top} H ${r + 3}" stroke="${light}" stroke-width="6" stroke-linecap="round"/>`;
}

function svgShoji(x, y, w, h, frame = '#8d6441', cols = 4, rows = 3) {
    let d = '';
    for (let i = 1; i < cols; i++) d += `M ${(x + w * i / cols).toFixed(1)} ${y} V ${y + h} `;
    for (let i = 1; i < rows; i++) d += `M ${x} ${(y + h * i / rows).toFixed(1)} H ${x + w} `;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#f3e6c9"/><path d="${d}" stroke="${frame}" stroke-width="1.1" opacity=".6"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${frame}" stroke-width="1.8"/>`;
}

// A dark doorway with a split cloth curtain.
function svgNoren(x, y, w, h, color) {
    const p = w / 3;
    let cloth = '';
    for (let i = 0; i < 3; i++) cloth += `<rect x="${(x + p * i + 0.7).toFixed(1)}" y="${y}" width="${(p - 1.4).toFixed(1)}" height="${(h * 0.52).toFixed(1)}" fill="${color}"/>`;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#4a3426"/>${cloth}<circle cx="${x + w / 2}" cy="${(y + h * 0.26).toFixed(1)}" r="${(w * 0.11).toFixed(1)}" fill="#f4ead8"/>`;
}

function svgPaperLantern(x, y, r = 5) {
    return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${(r * 1.3).toFixed(1)}" fill="#c84426"/><path d="M ${x - r * 0.6} ${(y - r * 1.25).toFixed(1)} h ${r * 1.2} M ${x - r * 0.6} ${(y + r * 1.25).toFixed(1)} h ${r * 1.2}" stroke="#f1c56b" stroke-width="1.8"/>`;
}

const LEARN_BUILDINGS = {
    // Long, low townhouse
    machiya: { w: 150, h: 100, draw: v => svgMachiya(0, 0, 150, 100, { roof: ROOF_COLORS[v % 3][0], roofDark: ROOF_COLORS[v % 3][1], roofLight: ROOF_COLORS[v % 3][2], noren: NOREN_COLORS[v % 5] }) },

    // Two-storey townhouse with a slatted upper window
    townhouse: {
        w: 122, h: 142, draw: v => {
            let slats = '';
            for (let x = 25; x < 98; x += 6) slats += `M ${x} 47 V 66 `;
            return `<rect x="14" y="36" width="94" height="40" fill="#d9c4a0"/><rect x="21" y="45" width="80" height="23" rx="3" fill="#6b4a33"/><path d="${slats}" stroke="#e6d3b0" stroke-width="2.2"/>
                ${svgRoof(4, 118, 6, 38, 15, ROOF_COLORS[v % 3])}
                <rect x="9" y="88" width="104" height="50" fill="#a87a52"/>
                ${svgShoji(15, 98, 32, 34)}${svgNoren(51, 96, 26, 42, NOREN_COLORS[(v + 1) % 5])}${svgShoji(81, 98, 27, 34, '#8d6441', 3)}
                ${svgRoof(1, 121, 74, 90, 7, ROOF_COLORS[v % 3])}
                ${svgPaperLantern(48, 103, 4.5)}${svgPaperLantern(80, 103, 4.5)}
                <rect x="7" y="136" width="108" height="6" rx="2" fill="#7b5638"/>`;
        }
    },

    // Thatched farmhouse
    farmhouse: {
        w: 168, h: 128, draw: () => {
            let straw = '';
            for (let i = 0; i < 17; i++) straw += `M ${(58 + i * 3.25).toFixed(1)} 16 L ${(12 + i * 9).toFixed(1)} 76 `;
            return `<rect x="22" y="74" width="124" height="48" fill="#c9ad82"/><path d="M 22 98 H 146 M 52 74 V 122 M 116 74 V 122" stroke="#7a5536" stroke-width="4"/>
                ${svgShoji(28, 84, 20, 34, '#7a5536', 2)}<rect x="58" y="84" width="52" height="38" fill="#5a3f2b"/>${svgShoji(62, 87, 21, 35, '#7a5536', 2)}${svgShoji(121, 84, 20, 34, '#7a5536', 2)}
                <path d="M 2 82 Q 34 58, 54 12 L 114 12 Q 134 58, 166 82 Q 84 90, 2 82 Z" fill="#b8954f"/>
                <path d="${straw}" stroke="#8d6d34" stroke-width="1.8" opacity=".55"/>
                <path d="M 2 82 Q 84 90, 166 82 L 160 75 Q 84 83, 8 75 Z" fill="#87662f"/>
                <rect x="48" y="7" width="72" height="11" rx="5" fill="#6f5a38"/><path d="M 60 3 L 66 21 M 82 3 L 86 21 M 102 3 L 108 21" stroke="#4f3d25" stroke-width="4.5" stroke-linecap="round"/>
                <rect x="18" y="120" width="132" height="6" rx="2" fill="#7a5536"/>`;
        }
    },

    // Open-front teahouse with a red parasol and bench
    teahouse: {
        w: 178, h: 118, draw: v => `<rect x="14" y="46" width="112" height="64" fill="#d8c19a"/><rect x="42" y="54" width="56" height="56" fill="#4a3426"/>
                ${svgShoji(19, 56, 21, 46, '#7a5536', 2, 4)}${svgShoji(100, 56, 21, 46, '#7a5536', 2, 4)}
                <rect x="42" y="92" width="56" height="18" fill="#8fa35e"/><path d="M 60 92 V 110 M 80 92 V 110" stroke="#5f7340" stroke-width="1.6"/>
                <path d="M 42 55 H 98 V 68 Q 84 72, 70 68 Q 56 72, 42 68 Z" fill="${NOREN_COLORS[(v + 2) % 5]}"/>
                ${svgRoof(2, 138, 8, 48, 26, ['#6d7c55', '#4b583a', '#9aa67c'])}
                <rect x="9" y="108" width="122" height="7" rx="2" fill="#7a5536"/>
                <path d="M 154 48 V 112" stroke="#6b4a33" stroke-width="3"/><path d="M 130 60 Q 154 28, 178 60 Z" fill="#c43c22"/><path d="M 146 60 Q 148 46, 154 43 M 162 60 Q 160 46, 154 43" fill="none" stroke="#ef9a78" stroke-width="1.6"/>
                <rect x="138" y="98" width="34" height="7" rx="2" fill="#c43c22"/><path d="M 143 105 V 113 M 167 105 V 113" stroke="#6b4a33" stroke-width="3"/>`
    },

    // Small shop with a striped awning and hanging sign
    shop: {
        w: 128, h: 118, draw: v => {
            const c = ['#b5476d', '#2d754b', '#c43c22', '#40546b'][v % 4];
            let awning = '';
            for (let i = 0; i < 8; i++) awning += `<path d="M ${12 + i * 13} 52 h 13 v 13 a 6.5 6.5 0 0 1 -13 0 Z" fill="${i % 2 ? '#fbf3e2' : c}"/>`;
            return `<rect x="12" y="38" width="104" height="74" fill="#c49a6c"/><rect x="20" y="66" width="56" height="30" fill="#5a3f2b"/>
                <path d="M 24 90 h 48" stroke="#e8c36a" stroke-width="7"/><g fill="#e9849f"><circle cx="30" cy="84" r="4"/><circle cx="54" cy="84" r="4"/></g><g fill="#a9c878"><circle cx="42" cy="84" r="4"/><circle cx="66" cy="84" r="4"/></g>
                <rect x="17" y="94" width="62" height="16" fill="#8d6441"/>${svgNoren(84, 68, 26, 42, c)}
                ${svgRoof(3, 125, 6, 40, 13, ROOF_COLORS[(v + 1) % 3])}
                <rect x="38" y="24" width="52" height="19" rx="3" fill="#f6ead0" stroke="#7a5536" stroke-width="2.5"/><path d="M 48 33.5 h 32" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 7"/>
                ${awning}<rect x="8" y="109" width="112" height="6" rx="2" fill="#7b5638"/>`;
        }
    },

    // White-walled storehouse with a diamond-tiled base
    storehouse: {
        w: 104, h: 122, draw: v => {
            let tiles = '';
            for (let x = 14; x < 90; x += 13) tiles += `M ${x} 88 l 13 26 M ${x + 13} 88 l -13 26 `;
            return `<rect x="13" y="34" width="78" height="82" fill="#f5f0e4"/><rect x="13" y="88" width="78" height="26" fill="#4b5257"/><path d="${tiles}" stroke="#f1ece0" stroke-width="2.2"/>
                <rect x="42" y="50" width="20" height="17" rx="1.5" fill="#4b5257"/><path d="M 49 50 V 67 M 55 50 V 67" stroke="#d9d2c2" stroke-width="1.6"/><rect x="37" y="47" width="5" height="23" fill="#d8d0be"/><rect x="62" y="47" width="5" height="23" fill="#d8d0be"/>
                <path d="M 39 116 V 84 h 26 V 116 Z" fill="#6b4a33" stroke="#d8d0be" stroke-width="3"/><path d="M 52 85 V 116" stroke="#4a3426" stroke-width="2"/>
                ${svgRoof(3, 101, 7, 37, 13, ROOF_COLORS[(v + 2) % 3])}<rect x="9" y="114" width="86" height="6" rx="2" fill="#8f8a7d"/>`;
        }
    },

    // Wide two-winged inn
    ryokan: {
        w: 214, h: 132, draw: v => {
            const roof = ROOF_COLORS[(v + 1) % 3];
            return `<rect x="60" y="34" width="94" height="38" fill="#dcc7a3"/>${svgShoji(68, 43, 34, 22, '#7a5536', 4, 2)}${svgShoji(112, 43, 34, 22, '#7a5536', 4, 2)}
                ${svgRoof(48, 166, 6, 37, 16, roof)}
                <rect x="12" y="80" width="190" height="46" fill="#b98c61"/>${svgShoji(18, 90, 31, 30)}${svgShoji(53, 90, 31, 30)}${svgShoji(130, 90, 31, 30)}${svgShoji(165, 90, 31, 30)}
                ${svgNoren(90, 88, 34, 38, NOREN_COLORS[(v + 3) % 5])}
                ${svgRoof(2, 212, 66, 83, 12, roof, 13)}
                <path d="M 78 82 Q 107 50, 136 82 Z" fill="${roof[0]}" stroke="${roof[2]}" stroke-width="4"/><circle cx="107" cy="73" r="4.5" fill="#e0b45a"/>
                ${svgPaperLantern(86, 96)}${svgPaperLantern(128, 96)}<rect x="8" y="124" width="198" height="6" rx="2" fill="#7b5638"/>`;
        }
    },

    // Vermilion shrine hall
    shrine: {
        w: 176, h: 140, draw: () => `<rect x="24" y="60" width="128" height="58" fill="#f7efe0"/>${svgShoji(50, 74, 24, 40, '#7a5536', 3, 4)}${svgShoji(102, 74, 24, 40, '#7a5536', 3, 4)}<rect x="76" y="72" width="24" height="46" fill="#4a3426"/>
                <path d="M 28 60 V 118 M 47 60 V 118 M 129 60 V 118 M 148 60 V 118" stroke="#c43c22" stroke-width="7"/><path d="M 22 67 H 154" stroke="#c43c22" stroke-width="7"/><path d="M 22 104 H 74 M 102 104 H 154" stroke="#c43c22" stroke-width="4"/>
                <path d="M 68 72 Q 88 84, 108 72" fill="none" stroke="#e9d9a8" stroke-width="5"/><path d="M 79 78 l -3 9 h 6 Z M 97 78 l -3 9 h 6 Z" fill="#fffaf0"/>
                ${svgRoof(2, 174, 14, 60, 34, ['#5e6f66', '#3e4c45', '#8fa096'])}
                <path d="M 60 60 Q 88 24, 116 60 Z" fill="#6d8076" stroke="#e0b45a" stroke-width="3"/><circle cx="88" cy="50" r="5" fill="#e0b45a"/>
                <path d="M 52 16 L 40 2 M 124 16 L 136 2" stroke="#e0b45a" stroke-width="4" stroke-linecap="round"/>
                <rect x="14" y="117" width="148" height="9" fill="#b7b19f"/><rect x="64" y="126" width="48" height="6" fill="#cbc5b2"/><rect x="58" y="132" width="60" height="6" fill="#b7b19f"/>`
    },

    // Five-storey pagoda
    pagoda: {
        w: 136, h: 236, draw: () => {
            let out = '<path d="M 68 0 V 34" stroke="#c8932f" stroke-width="4" stroke-linecap="round"/><path d="M 61 10 h 14 M 60 17 h 16 M 59 24 h 18" stroke="#e0b45a" stroke-width="3" stroke-linecap="round"/>';
            for (let i = 4; i >= 0; i--) {
                const half = 40 + i * 6;
                const top = 30 + i * 38;
                const body = half - 18;
                out += `<rect x="${68 - body}" y="${top + 17}" width="${body * 2}" height="25" fill="#f3e6c9"/><path d="M ${68 - body + 2} ${top + 17} v 25 M ${68 + body - 2} ${top + 17} v 25 M ${68 - 9} ${top + 17} v 25 M ${68 + 9} ${top + 17} v 25 M ${68 - body} ${top + 37} h ${body * 2}" stroke="#a8442c" stroke-width="4"/>`;
            }
            for (let i = 4; i >= 0; i--) {
                const half = 40 + i * 6;
                const top = 30 + i * 38;
                out += svgRoof(68 - half, 68 + half, top, top + 17, 20, ROOF_COLORS[0], 10);
            }
            return `${out}<rect x="16" y="224" width="104" height="10" rx="2" fill="#b7b19f"/>`;
        }
    },

    // Kinkaku-style golden pavilion
    pavilion: {
        w: 150, h: 148, draw: () => {
            const tier = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>${svgShoji(x + 8, y + 7, w / 2 - 12, h - 11, '#a87324', 3, 2)}${svgShoji(x + w / 2 + 4, y + 7, w / 2 - 12, h - 11, '#a87324', 3, 2)}<path d="M ${x - 5} ${y + h} h ${w + 10}" stroke="#a87324" stroke-width="4"/>`;
            const roof = ['#8a6a3c', '#5e4524', '#c9a25a'];
            return `<path d="M 75 16 V 6 M 67 7 q 8 -9 16 0" stroke="#c8932f" stroke-width="4" fill="none" stroke-linecap="round"/>
                ${tier(46, 34, 58, 25, '#efc75c')}${svgRoof(36, 114, 15, 36, 28, roof, 9)}
                ${tier(29, 74, 92, 26, '#e7b74c')}${svgRoof(16, 134, 60, 76, 17, roof, 10)}
                ${tier(22, 112, 106, 27, '#d9c39a')}${svgRoof(10, 140, 101, 113, 8, roof, 11)}
                <rect x="12" y="138" width="126" height="8" rx="2" fill="#b7b19f"/>`;
        }
    }
};

function svgBuilding(kind, x, y, s = 1, v = 0) {
    const b = LEARN_BUILDINGS[kind];
    const shadow = kind === 'machiya' ? '' : `<ellipse cx="${b.w / 2 + 6}" cy="${b.h - 3}" rx="${b.w * 0.52}" ry="11" fill="#24321f" opacity=".2"/>`;
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(3)})">${shadow}${b.draw(v)}</g>`;
}

// ── DISTRICTS ──────────────────────────────────────────────────
// What each district is made of. Buildings are dealt out in turn, so a map
// always shows a mix rather than the same house over and over.
const LEARN_DISTRICTS = {
    torii:  { buildings: ['shop', 'townhouse', 'teahouse', 'machiya', 'storehouse', 'ryokan'], trees: ['green', 'maple', 'pine', 'cherry'], extra: 'torii', petals: '#d28a44' },
    bamboo: { buildings: ['farmhouse', 'teahouse', 'storehouse', 'ryokan', 'farmhouse', 'machiya'], trees: ['green', 'pine', 'willow'], extra: 'bamboo', petals: '#8fb565' },
    maple:  { buildings: ['townhouse', 'ryokan', 'shop', 'machiya', 'teahouse', 'townhouse', 'storehouse'], trees: ['maple', 'amber', 'maple', 'green'], extra: 'none', petals: '#d9803c' },
    sakura: { buildings: ['teahouse', 'storehouse', 'farmhouse', 'shrine', 'ryokan', 'machiya'], trees: ['cherry', 'cherry', 'pine', 'green'], extra: 'zen', petals: '#eaa0b8' }
};

// The one big sight in each district, fitted to the space the road leaves.
function svgLandmark(themeName, f, uid, T) {
    const centred = (kind, cx, cy, maxW, maxH) => {
        const b = LEARN_BUILDINGS[kind];
        const s = Math.min(maxW / b.w, maxH / b.h, 1.75);
        return svgBuilding(kind, cx - b.w * s / 2, cy - b.h * s / 2, s);
    };
    const { x, y, rx, ry } = f;
    const roomy = rx > 200;
    const red = { deck: '#c0492c', rail: '#8f2f1a', railTop: '#dc6a47' };

    if (themeName === 'bamboo') {
        return svgPond(x, y, rx, ry, uid) + svgBridge(x, y + ry * 0.1, rx * 1.3, -7, red)
            + (rx > 80 ? svgBoat(x + rx * 0.52, y + ry * 0.48, 62, Math.min(1.2, rx / 140)) : '');
    }
    if (themeName === 'sakura') {
        return svgPond(x, y + ry * 0.12, rx, ry * 0.88, uid, { koi: rx > 80 })
            + svgPatch(x, y + ry * 0.24, rx * 0.56, ry * 0.3, '#a9bd86', 1)
            + centred('pavilion', x, y - ry * 0.12, rx * 1.15, ry * 1.4)
            + (roomy ? svgBridge(x - rx * 0.68, y + ry * 0.42, rx * 0.5, 16, red) : '');
    }
    const court = svgPatch(x, y + ry * 0.2, rx, ry * 0.86, T.sand, .95);
    if (themeName === 'maple') {
        return court + centred('pagoda', x, y - ry * 0.05, rx * 1.3, ry * 1.95)
            + (rx > 100 ? svgTree(x - rx * 0.66, y + ry * 0.35, rx * 0.15, 'maple') + svgTree(x + rx * 0.66, y + ry * 0.35, rx * 0.15, 'maple', 20) : '')
            + (roomy ? svgStoneLantern(x - rx * 0.4, y + ry * 0.72, 1.2) + svgStoneLantern(x + rx * 0.4, y + ry * 0.72, 1.2) : '');
    }
    return court + centred('shrine', x, y - ry * (roomy ? 0.22 : 0.05), rx * 1.6, ry * 1.4)
        + (roomy ? svgTorii(x, y + ry * 0.68, 1.35) + svgStoneLantern(x - rx * 0.42, y + ry * 0.68, 1.2) + svgStoneLantern(x + rx * 0.42, y + ry * 0.68, 1.2) : '');
}

// Lays out scenery around whichever road the unit was given.
function buildLearnScene(unit, road, layout, seed, uid, T) {
    const { width: W, height: H, top, wide } = layout;
    const spread = W / layout.baseWidth;
    const district = LEARN_DISTRICTS[unit.theme];
    let rnd = learnSeeded(seed * 31 + unit.id * 977 + (wide ? 0 : 13));
    const roadPts = sampleLearnPath([road.lead, ...road.segs, road.exit].join(' '));
    const lanePts = (road.lanes || []).flatMap(d => sampleLearnPath(d, 50));
    const laneGap = (road.laneWidth || 0) / 2 + 6;
    const f = road.feature;

    // Reserved: the landmark, checkpoint labels and any gate posts.
    const taken = [{ x: f.x - f.rx - 16, y: f.y - f.ry - 14, w: f.rx * 2 + 34, h: f.ry * 2 + 34 }];
    taken.push(...layout.reserved);
    road.stops.forEach(([x, y, side]) => {
        const lw = wide ? 130 : 118;
        if (side === 'below') taken.push({ x: x - lw / 2, y: y + 50, w: lw, h: 68 });
        else taken.push({ x: side === 'left' ? x - 64 - lw : x + 64, y: y - 32, w: lw, h: 64 });
    });
    (road.gates || []).forEach(y => taken.push({ x: W / 2 - 140, y: y - 45, w: 280, h: 125 }));

    const nearest = (r, pts) => pts.reduce((m, [px, py]) => {
        const dx = Math.max(r.x - px, 0, px - r.x - r.w);
        const dy = Math.max(r.y - py, 0, py - r.y - r.h);
        return Math.min(m, dx * dx + dy * dy);
    }, Infinity);
    const free = (r, pad) =>
        !taken.some(t => r.x < t.x + t.w + pad && r.x + r.w + pad > t.x && r.y < t.y + t.h + pad && r.y + r.h + pad > t.y)
        && nearest(r, roadPts) > 58 * 58 && nearest(r, lanePts) > laneGap * laneGap;

    let zone = [top, H];
    const items = [];
    const peers = {};
    // Tries many spots and keeps the one furthest from others of its kind.
    const place = (group, w, h, pad, draw, picks = 8) => {
        const same = peers[group] || (peers[group] = []);
        let best = null;
        for (let i = 0, found = 0; i < 140 && found < picks; i++) {
            const r = { x: 12 + rnd() * (W - w - 24), y: zone[0] + 14 + rnd() * (zone[1] - zone[0] - h - 28), w, h };
            if (r.y < 4) continue;
            if (!free(r, pad)) continue;
            found++;
            const cx = r.x + w / 2;
            const cy = r.y + h / 2;
            const d = same.length ? Math.min(...same.map(([a, b]) => Math.hypot(a - cx, b - cy))) : rnd() * 100;
            if (!best || d > best.d) best = { r, d, cx, cy };
        }
        if (!best) return false;
        taken.push(best.r);
        same.push([best.cx, best.cy]);
        items.push({ z: best.r.y + h, svg: draw(best.r.x, best.r.y) });
        return true;
    };

    const start = Math.floor(rnd() * district.buildings.length);
    const scale = wide ? 1.04 : 0.56;
    const total = Math.round((wide ? (road.lanes ? 15 : 11) : 9) * spread);
    for (let i = 0; i < total; i++) {
        const kind = district.buildings[(start + i) % district.buildings.length];
        const b = LEARN_BUILDINGS[kind];
        const v = Math.floor(rnd() * 30);
        const s = scale * (0.94 + rnd() * 0.12);
        place('building', b.w * s, b.h * s, wide ? 14 : 7, (x, y) => svgBuilding(kind, x, y, s, v), 14);
    }

    const k = wide ? 1 : 0.55;
    if (district.extra === 'torii') {
        for (let i = 0; i < 3; i++) place('extra', 116 * k, 74 * k, 8, (x, y) => svgTorii(x + 58 * k, y + 28 * k, k));
    } else if (district.extra === 'bamboo') {
        for (let i = 0; i < (wide ? 9 : 6); i++) place('extra', 116 * k, 150 * k, 0, (x, y) => svgBamboo(x + 54 * k, y + 133 * k, k), 3);
    } else if (district.extra === 'zen') {
        const zw = wide ? 190 : 92;
        const zh = wide ? 118 : 76;
        place('extra', zw + 10, zh + 12, 6, (x, y) => svgZenGarden(uid, Math.round(x), Math.round(y), zw, zh, wide ? [[58, 62, 19], [132, 54, 15]] : [[46, 38, 11]]));
    }

    for (let i = 0; i < Math.round((wide ? 5 : 4) * spread); i++) place('lantern', 38 * k * 1.1, 66 * k * 1.1, 5, (x, y) => svgStoneLantern(x + 19 * k * 1.1, y + 41 * k * 1.1, k * 1.1), 4);
    for (let i = 0; i < Math.round((wide ? 28 : 18) * spread); i++) {
        const type = district.trees[i % district.trees.length];
        const r = (wide ? 24 : 14) + rnd() * (wide ? 16 : 8);
        const rot = Math.round(rnd() * 50 - 25);
        place('tree', r * 2.2, r * 2.3, 3, (x, y) => svgTree(Math.round(x + r * 1.05), Math.round(y + r * 1.1), Math.round(r), type, rot), 3);
    }
    for (let i = 0; i < 4; i++) {
        const r = (wide ? 16 : 9) + rnd() * 6;
        place('rock', r * 2.2, r * 2.2, 4, (x, y) => svgRock(x + r, y + r, r, i), 2);
    }

    // The approach above the first checkpoint has its own dice, so its height
    // can change with the screen without moving anything further down.
    zone = [0, top + 40];
    rnd = learnSeeded(seed * 17 + unit.id * 401);
    const share = (W * top) / (layout.baseWidth * layout.baseHeight);
    for (let i = 0; i < Math.round(share * 11); i++) {
        const kind = district.buildings[(start + total + i) % district.buildings.length];
        const b = LEARN_BUILDINGS[kind];
        const v = Math.floor(rnd() * 30);
        place('building', b.w * scale, b.h * scale, wide ? 14 : 7, (x, y) => svgBuilding(kind, x, y, scale, v), 14);
    }
    for (let i = 0; i < Math.round(share * 34); i++) {
        const type = district.trees[i % district.trees.length];
        const r = (wide ? 22 : 13) + rnd() * (wide ? 14 : 7);
        place('tree', r * 2.2, r * 2.3, 4, (x, y) => svgTree(Math.round(x + r * 1.05), Math.round(y + r * 1.1), Math.round(r), type, 0), 3);
    }
    items.sort((a, b) => a.z - b.z);

    const lanes = (road.lanes || []).map(d => `<path d="${d}" stroke="#c6bca4" stroke-width="${road.laneWidth}"/>`).join('')
        + (road.lanes || []).map(d => `<path d="${d}" stroke="#ece4d0" stroke-width="${road.laneWidth - 8}"/>`).join('');
    const gates = (road.gates || []).map(y =>
        svgStoneLantern(W / 2 - (wide ? 115 : 100), y + 14, wide ? 1.1 : 0.7) + svgStoneLantern(W / 2 + (wide ? 115 : 100), y + 14, wide ? 1.1 : 0.7) + svgTorii(W / 2, y, road.gateScale)).join('');

    return {
        under: `${svgPatch(W * 0.18, top + 230, W * 0.26, 170, T.patchA, .55, -8)}${svgPatch(W * 0.84, H * 0.72, W * 0.24, H * 0.18, T.patchB, .4, 10)}
            ${svgTufts(seed % 9000 + 11, Math.round((wide ? 60 : 32) * spread), W, H, ['#8fae76', '#7a9f62', '#a9c18b', '#6f955b'])}
            ${svgPetals(seed % 7000 + 29, Math.round((wide ? 34 : 18) * spread), W, H, district.petals, 1)}
            <g fill="none" stroke-linecap="round" stroke-linejoin="round">${lanes}</g>${svgLandmark(unit.theme, f, uid, T)}${items.map(i => i.svg).join('')}`,
        over: gates
    };
}

function buildLearnMapSvg(unit, layout, road, seed, groundBelow) {
    const theme = LEARN_THEMES[unit.theme];
    const uid = `learn-u${unit.id}`;
    const { width: W, height: H } = layout;
    // Gold studs mark the road as far as the learner has reached: up to the
    // current checkpoint, or the whole road once the unit is finished.
    const roadPath = [road.lead, ...road.segs, road.exit].join(' ');
    const reached = unit.current >= 0 ? unit.current + 1 : unit.done;
    const progressPath = unit.done >= road.segs.length ? roadPath
        : reached > 0 ? [road.lead, ...road.segs.slice(0, reached)].join(' ') : '';

    const defs = `
        <defs>
            <linearGradient id="ground-${uid}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="${theme.ground[0]}"/>
                <stop offset="0.6" stop-color="${theme.ground[1]}"/>
                <stop offset="1" stop-color="${groundBelow || theme.ground[2]}"/>
            </linearGradient>
            <radialGradient id="pond-${uid}" cx="0.36" cy="0.3" r="0.82">
                <stop offset="0" stop-color="${theme.waterLight}"/>
                <stop offset="0.58" stop-color="${theme.water}"/>
                <stop offset="1" stop-color="#5c8b88"/>
            </radialGradient>
            <linearGradient id="gold-${uid}" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#f6d985"/>
                <stop offset="0.5" stop-color="#e7b74c"/>
                <stop offset="1" stop-color="#c8932f"/>
            </linearGradient>
            <pattern id="grain-${uid}" width="46" height="46" patternUnits="userSpaceOnUse">
                <circle cx="6" cy="8" r="1.25" fill="#fffdf4" opacity=".34"/>
                <circle cx="27" cy="22" r="1.05" fill="#425339" opacity=".16"/>
                <circle cx="38" cy="41" r="0.95" fill="#fffdf4" opacity=".28"/>
                <path d="M 12 33 h 6 M 34 6 h 5" stroke="#425339" stroke-width="1" stroke-linecap="round" opacity=".1"/>
            </pattern>
        </defs>`;

    const scene = buildLearnScene(unit, road, layout, seed, uid, theme);

    const roadSvg = `
        <g fill="none" stroke-linecap="round" stroke-linejoin="round">
            <path d="${roadPath}" stroke="#24321f" stroke-width="96" opacity=".2" transform="translate(4 9)"/>
            <path d="${roadPath}" stroke="#e9e1ce" stroke-width="100"/>
            <path d="${roadPath}" stroke="#c6bca4" stroke-width="91"/>
            <path d="${roadPath}" stroke="#4d5551" stroke-width="82"/>
            <path d="${roadPath}" stroke="#69726d" stroke-width="74"/>
            <path d="${roadPath}" stroke="#7b8680" stroke-width="34" opacity=".24"/>
            <path d="${roadPath}" stroke="#dad2bf" stroke-width="4.4" stroke-dasharray="0.1 24" opacity=".9"/>
            ${progressPath ? `<path d="${progressPath}" stroke="#f3c869" stroke-width="6.2" stroke-dasharray="0.1 24"/>` : ''}
        </g>`;

    return `<svg class="map-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        ${defs}
        <rect width="${W}" height="${H}" fill="url(#ground-${uid})"/>
        ${scene.under}
        ${roadSvg}
        ${scene.over}
        <rect width="${W}" height="${H}" fill="url(#grain-${uid})"/>
    </svg>`;
}

let learnFit = '';
let learnResizeTimer = 0;

window.addEventListener('resize', () => {
    clearTimeout(learnResizeTimer);
    learnResizeTimer = setTimeout(() => initLearnPage(), 140);
});

function initLearnPage(reshuffle = false) {
    const root = document.getElementById('learn-units');
    const hero = document.getElementById('learn-hero');
    // Nothing to measure while another page is showing; showPage() calls back.
    if (!root || !hero || !root.offsetWidth) return;

    const roadPlan = linkLearnPlans(getLearnRoadPlan(reshuffle));
    const shuffleBtn = document.getElementById('learn-shuffle');
    if (shuffleBtn) shuffleBtn.onclick = () => initLearnPage(true);

    // ── Journey overview ──────────────────────────
    const totalCheckpoints = LEARN_UNITS.reduce((n, u) => n + u.checkpoints.length, 0);
    const doneCheckpoints = LEARN_UNITS.reduce((n, u) => n + Math.min(u.done, u.checkpoints.length), 0);
    const percent = totalCheckpoints ? Math.round((doneCheckpoints / totalCheckpoints) * 100) : 0;

    const progressText = document.getElementById('learn-progress-text');
    const progressPct = document.getElementById('learn-progress-pct');
    const progressFill = document.getElementById('learn-progress-fill');
    const progressBar = document.getElementById('learn-progress');
    if (progressText) progressText.textContent = `${doneCheckpoints} of ${totalCheckpoints} checkpoints complete`;
    if (progressPct) progressPct.textContent = `${percent}%`;
    if (progressFill) progressFill.style.width = `${(doneCheckpoints / totalCheckpoints) * 100}%`;
    if (progressBar) progressBar.setAttribute('aria-valuenow', String(percent));

    // ── Kyoto road maps ───────────────────────────
    const pageWidth = root.offsetWidth;
    const fit = `${pageWidth}x${hero.offsetHeight}`;
    if (fit === learnFit && !reshuffle) return;
    // Checkpoints pop in on the first drawing only, not on every resize.
    root.classList.toggle('is-refit', learnFit !== '' && !reshuffle);
    learnFit = fit;

    const base = getLearnLayout(pageWidth);
    const units = px => px / base.scale;
    const heroBox = root.getBoundingClientRect();
    const heroRects = [...hero.children].map(el => {
        const b = el.getBoundingClientRect();
        return { x: units(b.left - heroBox.left) - 12, y: 0, w: units(b.width) + 24, h: units(b.bottom - heroBox.top) + 14 };
    });
    const gateWidth = Math.min(pageWidth - 28, 470);
    const gateHeight = 142;

    let endX = pageWidth / 2;
    root.innerHTML = LEARN_UNITS.map((unit, u) => {
        const plan = roadPlan[u % roadPlan.length];
        const heroUnits = units(hero.offsetHeight);
        const top = Math.round(u === 0
            ? heroUnits + units(gateHeight) + 70
            : Math.max(base.wide ? 400 : 310, units(gateHeight) + 176));
        const layout = { ...base, top, height: top + base.baseHeight };
        const road = getLearnRoad(plan, layout, top);
        const previous = u > 0 ? getLearnRoad(roadPlan[(u - 1) % roadPlan.length], layout, -base.baseHeight) : null;
        road.lead = getLearnLead(road, previous, heroUnits + 34);

        endX = parseFloat(road.exit.match(/(-?[\d.]+) -?[\d.]+$/)[1]) * base.scale;

        // The district gate stands over the road, just above checkpoint 1.
        const gateX = Math.min(pageWidth - gateWidth / 2 - 14, Math.max(gateWidth / 2 + 14, parseFloat(road.start.slice(2)) * base.scale));
        const gateFoot = top - 26;
        layout.reserved = [
            { x: units(gateX - gateWidth / 2) - 8, y: gateFoot - units(gateHeight), w: units(gateWidth) + 16, h: units(gateHeight) + 8 },
            { x: layout.width - units(66), y: top, w: units(66), h: units(66) },
            ...(u === 0 ? heroRects : [])
        ];
        const stopsHtml = unit.checkpoints.map((checkpoint, i) => {
            let status = 'locked';
            if (i < unit.done) status = 'done';
            else if (i === unit.current) status = 'current';

            const statusText = status === 'done' ? 'completed'
                : status === 'current' ? 'up next — start here'
                : 'locked';
            const [x, y, side] = road.stops[i];
            const style = [
                `--x:${((x / layout.width) * 100).toFixed(3)}`,
                `--y:${((y / layout.height) * 100).toFixed(3)}`,
                `--i:${i}`
            ].join(';');

            let badge = '';
            if (status === 'done') badge = `<span class="node-badge" aria-hidden="true"><i class='bx bx-check'></i></span>`;
            else if (status === 'locked') badge = `<span class="node-badge" aria-hidden="true"><i class='bx bx-lock-keyhole'></i></span>`;

            const callout = status === 'current'
                ? `<span class="stop-callout" aria-hidden="true">Start here</span>` : '';
            const ring = status === 'current' ? `<span class="node-ring" aria-hidden="true"></span>` : '';
            // The panda waits at the current checkpoint, on the side without the sign.
            const panda = status === 'current'
                ? `<img class="road-panda${side === 'left' ? ' is-right' : ''}" src="mascot/panda-wave.svg" alt="">` : '';
            const disabled = status === 'locked' ? ' disabled' : '';
            const label = `Checkpoint ${i + 1}: ${checkpoint.name}`;
            const aria = `${label} — ${statusText}`;

            return `
                    <div class="road-stop is-${status} label-${side}" style="${style}">
                        ${callout}
                        ${panda}
                        <span class="node-base" aria-hidden="true"></span>
                        <button type="button" class="stop-node"${disabled} title="${aria}" aria-label="${aria}">
                            ${ring}
                            <span class="stop-index" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
                            <span class="stop-glyph">${checkpoint.glyph}</span>
                            ${badge}
                        </button>
                        <span class="stop-plaque">
                            <span class="stop-kicker">Checkpoint ${i + 1}</span>
                            <span class="stop-name">${checkpoint.name}</span>
                        </span>
                    </div>`;
        }).join('');

        const completed = Math.min(unit.done, unit.checkpoints.length);
        const pillIcon = unit.current >= 0 ? 'bx-play-circle' : 'bx-lock-keyhole';

        return `
                <article class="road-map" data-theme="${unit.theme}" aria-labelledby="unit-title-${unit.id}">
                    <div class="map-scene" style="aspect-ratio:${layout.width} / ${layout.height}" role="group" aria-label="Unit ${unit.number}, ${unit.title}: a top-to-bottom Kyoto road through ${unit.district} with five checkpoints.">
                        ${buildLearnMapSvg(unit, layout, road, plan.seed, LEARN_UNITS[u + 1] ? LEARN_THEMES[LEARN_UNITS[u + 1].theme].ground[0] : '')}
                        <span class="map-compass" style="top:calc(${(top / layout.height * 100).toFixed(3)}% + 12px)" aria-hidden="true"><span>北</span></span>
                        <header class="map-gate" style="left:${gateX.toFixed(1)}px;top:${(gateFoot / layout.height * 100).toFixed(3)}%;width:${gateWidth}px">
                            <div class="gate-board">
                                <span class="unit-badge" aria-hidden="true"><small>Unit</small>${unit.number}</span>
                                <div class="unit-title">
                                    <h2 id="unit-title-${unit.id}">${unit.title}<span class="unit-jp" lang="ja">${unit.jp}</span></h2>
                                    <p><span class="map-district"><span lang="ja">${unit.districtJp}</span> · ${unit.district}</span></p>
                                </div>
                                <span class="unit-pill"><i class='bx ${pillIcon}'></i>${completed} / ${unit.checkpoints.length}</span>
                            </div>
                        </header>
                        ${stopsHtml}
                    </div>
                </article>`;
    }).join('');

    // ── End of the road: the panda is back in Japan ──
    const endWidth = Math.min(pageWidth - 28, 620);
    const endLeft = Math.min(pageWidth - endWidth - 14, Math.max(14, endX - endWidth / 2));
    root.insertAdjacentHTML('beforeend', `
                <section class="road-end" style="background:${LEARN_THEMES[LEARN_UNITS[LEARN_UNITS.length - 1].theme].ground[2]}" aria-labelledby="road-end-title">
                    <div class="road-end-card" style="width:${endWidth}px;margin-left:${endLeft.toFixed(1)}px">
                        <div class="panda-scene panda-scene--goal"><img src="mascot/panda-home.svg" width="392" height="384" alt="The panda in Japan with a suitcase, saying tadaima, I'm home"></div>
                        <div class="road-end-text">
                            <span class="road-end-label">Last stop</span>
                            <h2 id="road-end-title"><span lang="ja">ただいま！</span> I'm home!</h2>
                            <p>Finish all ${totalCheckpoints} checkpoints and the panda is ready to go back to Japan and talk with everyone.</p>
                        </div>
                    </div>
                </section>`);
}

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

document.addEventListener('DOMContentLoaded', () => {
    initKanjiPage();
    initLearnPage();
    initLettersPage();
    initVocabPage();
    initGamesPage();
    initTryPage();
    initTypingPage();
    initVocabTabs();
    initAccountMenu();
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
