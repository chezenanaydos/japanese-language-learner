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
        spot: [695.4, 577.4], tag: [690, 702, 'l'], line: 'M695.400 577.400L738 712' },
    { id: 'tokyo', title: 'TOKYO!', note: 'Tokyo, where Pada lives',
        spot: [855.5, 530.6], tag: [905, 610, 'l'], line: 'M855.500 530.600L955 614' }
];

// Each island gets its own scenery picture. To open another one, give it
// `levels` and a `map`, like Okinawa. Story lines only show in Story mode.
const LEARN_UNITS = [
    {
        id: 'okinawa', name: 'Okinawa', jp: '沖縄', stamp: '沖', topic: 'Hiragana, first half', next: 'Yoron',
        story: 'Pada wakes up on a warm beach and can’t read a single sign. Help him find out where he is.',
        spot: [388, 925], tag: [334, 880, 'r'],
        levels: [
            { glyph: 'あ', name: 'A-row', row: 0, story: 'Pada looks around the beach. There is a sign, but he can’t read it. He starts with five letters.' },
            { glyph: 'か', name: 'Ka-row', row: 1, story: 'The sign makes a little more sense now. Pada follows the road to find out where he is.' },
            { glyph: 'さ', name: 'Sa-row', row: 2, story: 'More signs by the road. Pada reads them slowly, one letter at a time.' },
            { glyph: 'た', name: 'Ta-row', row: 3, story: 'Pada still has the bottle from the beach. There is a note inside, and he wants to read it.' },
            { glyph: 'な', name: 'Na-row', row: 4, story: 'Only five letters are left in the note that Pada can’t read.' },
            { glyph: '★', name: 'Master level', hint: 'Read the bottle note', story: 'Pada opens the bottle and takes out the note.',
                note: { jp: 'きたに いけ', romaji: 'kita ni ike', en: 'Go north.' } }
        ],
        map: {
            art: 'unit', geo: [-178290.4, 39173.04, 1400], box: [-1200, -900, 4200, 3200], view: [0, 0, 1780, 1400], fit: [200, 0, 1400, 1400], door: [281.3, 821.6, 0.125],
            road: ['M450 1271C459 1252 477 1202 501 1154', 'C525 1107 575 1041 595 987', 'C614 934 586 880 616 831', 'C645 783 714 745 770 695', 'C826 645 891 584 952 531', 'C1012 478 1089 427 1134 377', 'C1178 328 1206 257 1220 233'],
            stops: [[501, 1154], [595, 987], [616, 831], [770, 695], [952, 531], [1134, 377]],
            pandas: [[600, 1228], [716, 972], [738, 822], [892, 700], [1080, 522], [1272, 372]],
            end: { panda: [1290, 214], sign: [822, 78] }
        }
    },
    { id: 'yoron', name: 'Yoron', jp: '与論島', stamp: '与', spot: [548, 838], tag: [592, 806, 'l'] },
    { id: 'okinoerabu', name: 'Okinoerabu', jp: '沖永良部島', stamp: '永', spot: [424, 712], tag: [378, 680, 'r'] },
    { id: 'tokunoshima', name: 'Tokunoshima', jp: '徳之島', stamp: '徳', spot: [646, 684], tag: [690, 652, 'l'] },
    { id: 'amami', name: 'Amami', jp: '奄美大島', stamp: '奄', spot: [560, 516], tag: [514, 484, 'r'] },
    { id: 'yakushima', name: 'Yakushima', jp: '屋久島', stamp: '屋', spot: [762, 128], tag: [716, 96, 'r'] }
];

// Learning mode: the same lessons in a plain list. A part and an island with the same id share their progress.
const LEARN_COURSE = [
    { title: 'Reading', parts: [
        LEARN_UNITS[0],
        { id: 'hiragana-2', topic: 'Hiragana, second half', levels: [
            { glyph: 'は', name: 'Ha-row', row: 5 }, { glyph: 'ま', name: 'Ma-row', row: 6 }, { glyph: 'や', name: 'Ya-row', row: 7 },
            { glyph: 'ら', name: 'Ra-row', row: 8 }, { glyph: 'わ', name: 'Wa-row', row: 9 },
            { glyph: '★', name: 'Master level', hint: 'Read a line', note: { jp: 'ひろい うみと しろい やま', romaji: 'hiroi umi to shiroi yama', en: 'A wide sea and white mountains.' } }] },
        { id: 'marks', topic: 'Marks and small letters', levels: [
            { glyph: 'が', name: 'Ga-row', marks: ['がぎぐげご', 'かきくけこ', 'ga gi gu ge go'] }, { glyph: 'ざ', name: 'Za-row', marks: ['ざじずぜぞ', 'さしすせそ', 'za ji zu ze zo'] },
            { glyph: 'だ', name: 'Da-row', marks: ['だぢづでど', 'たちつてと', 'da ji zu de do'] }, { glyph: 'ば', name: 'Ba-row', marks: ['ばびぶべぼ', 'はひふへほ', 'ba bi bu be bo'] },
            { glyph: 'ぱ', name: 'Pa-row', marks: ['ぱぴぷぺぽ', 'はひふへほ', 'pa pi pu pe po'] },
            { glyph: 'ゃ', name: 'Small letters', letters: [
                { c: 'きゃ', r: 'kya', parts: 'きや' }, { c: 'しゅ', r: 'shu', parts: 'しゆ' }, { c: 'ちょ', r: 'cho', parts: 'ちよ' }, { c: 'にゃ', r: 'nya', parts: 'にや' }, { c: 'りょ', r: 'ryo', parts: 'りよ' },
                { c: 'っ', r: '', parts: ' つ', say: 'きって', about: 'A small っ is a short stop before the next letter, as in きって, a stamp.' }] },
            { glyph: '★', name: 'Master level', hint: 'Read a line', note: { jp: 'ちょっと まって ください', romaji: 'chotto matte kudasai', en: 'Please wait a moment.' } }] },
        { id: 'katakana-1', topic: 'Katakana, first half', levels: [
            { glyph: 'ア', name: 'A-row', script: 'katakana', row: 0 }, { glyph: 'カ', name: 'Ka-row', script: 'katakana', row: 1 }, { glyph: 'サ', name: 'Sa-row', script: 'katakana', row: 2 },
            { glyph: 'タ', name: 'Ta-row', script: 'katakana', row: 3 }, { glyph: 'ナ', name: 'Na-row', script: 'katakana', row: 4 },
            { glyph: '★', name: 'Master level', hint: 'Read three words', note: { jp: 'アイス テニス ネクタイ', romaji: 'aisu, tenisu, nekutai', en: 'Ice cream, tennis, necktie.' } }] },
        { id: 'katakana-2', topic: 'Katakana, second half', levels: [
            { glyph: 'ハ', name: 'Ha-row', script: 'katakana', row: 5 }, { glyph: 'マ', name: 'Ma-row', script: 'katakana', row: 6 }, { glyph: 'ヤ', name: 'Ya-row', script: 'katakana', row: 7 },
            { glyph: 'ラ', name: 'Ra-row', script: 'katakana', row: 8 }, { glyph: 'ワ', name: 'Wa-row', script: 'katakana', row: 9 },
            { glyph: 'ガ', name: 'Marks', letters: [
                { c: 'ガ', r: 'ga', base: 'カ', mark: '゛' }, { c: 'ザ', r: 'za', base: 'サ', mark: '゛' }, { c: 'ダ', r: 'da', base: 'タ', mark: '゛' }, { c: 'バ', r: 'ba', base: 'ハ', mark: '゛' }, { c: 'パ', r: 'pa', base: 'ハ', mark: '゜' },
                { c: 'ー', r: '', parts: 'ー', say: 'ケーキ', about: 'This line makes the sound before it longer, as in ケーキ, a cake.' }] },
            { glyph: '★', name: 'Master level', hint: 'Read a line', note: { jp: 'ハンバーガーと ミルク', romaji: 'hanbaagaa to miruku', en: 'A hamburger and milk.' } }] },
        { topic: 'First words', note: 'Greetings, your name, this and that, things you like, going places' }] },
    { title: 'First Talks' }, { title: 'Airport Words' }, { title: 'Getting Around' }, { title: 'Activities' }
];
const LEARN_PARTS = [...new Set([...LEARN_UNITS, ...LEARN_COURSE.flatMap(chapter => chapter.parts || [])])].filter(part => part.levels);

/** The letters that a level teaches. */
function learnLetters(level) {
    if (level.letters) return level.letters;
    if (level.marks) {
        const [letters, bases, sounds] = level.marks;
        return [...letters].map((c, i) => ({ c, r: sounds.split(' ')[i], base: bases[i], mark: level.glyph === 'ぱ' ? '゜' : '゛' }));
    }
    const { rows, extra } = DATA[level.script || 'hiragana'];
    return [...rows[level.row].filter(Boolean), ...(level.row === rows.length - 1 ? extra : [])];
}

/** "Ka-row", or "か-row" while romaji is turned off. */
const learnLevelName = level => level.name.endsWith('-row')
    ? `<span class="lesson-roma">${level.name.slice(0, -4)}</span><span class="lesson-kana" lang="ja">${level.glyph}</span>-row` : level.name;

// The closer maps are cuts of the map of Japan, drawn sharper: LEARN_ART says how each file is measured.
// Everything that stands on them comes from one list, learn/places.js.
const LEARN_ART = {
    japan: { geo: [-4480.68, 1991.85, 38.2] },
    chapter: { geo: [-32657.67, 9259.92, 254.667], box: [-4453, -5352, 10667, 9867] },     // the whole country
    unit: { geo: [-178290.4, 39173.04, 1400] }
};

// art: the cut to use. box: how much of it this look shows. view: the part that carries the buttons. fit: what must be visible when zoomed all the way out.
// door: where the picture sits on the wider map (left, top, scale), so zooming in runs from one into the other.
// geo: turns real places into spots on the picture (x at longitude 0, y at the equator, units per degree).
// over: a picture on top of the scenery.
// Every chapter shows the whole country, so its box is worked out below. It opens on its own part, and can be dragged anywhere in Japan.
const LEARN_MAPS = {
    japan: { art: 'japan', over: 'japan-routes', geo: [-4480.68, 1991.85, 38.2], box: [-1700, -1100, 4700, 2640], view: [0, 0, 1280, 1070], fit: [130, 22, 970, 1024], door: [0, 0, 1] },
    islands: { art: 'chapter', geo: [-22005, 5718.23, 175], view: [0, 0, 1280, 1040], fit: [70, 0, 1120, 1030], door: [322.7, 743.64, 0.2183] },
    // Later chapters: scenery and town names only, until they get units
    kyushu: { art: 'chapter', geo: [-32657.67, 9259.92, 254.667], view: [0, 0, 1280, 1000], fit: [240, 0, 800, 1000], door: [417.97, 602.86, 0.15],
        towns: [['Fukuoka', '福岡', 556, 166], ['Nagasaki', '長崎', 416, 424], ['Kumamoto', '熊本', 637, 470], ['Kagoshima', '鹿児島', 592, 770], ['Miyazaki', '宮崎', 811, 678], ['Oita', '大分', 856, 276]] },
    fukuoka: { art: 'chapter', geo: [-89998.18, 25318.89, 694.545], view: [0, 0, 1280, 1000], fit: [190, 90, 900, 820], door: [469.22, 599.31, 0.055],
        towns: [['Fukuoka', '福岡', 584, 525], ['Kitakyushu', '北九州', 904, 308], ['Itoshima', '糸島', 432, 575], ['Saga', '佐賀', 501, 800], ['Dazaifu', '太宰府', 661, 610]] },
    osaka: { art: 'chapter', geo: [-102843.8, 28779.38, 764], view: [0, 0, 1280, 1000], fit: [190, 90, 900, 890], door: [661.51, 552.88, 0.05],
        towns: [['Osaka', '大阪', 678, 491], ['Kobe', '神戸', 441, 481], ['Kyoto', '京都', 877, 193], ['Nara', '奈良', 907, 500], ['Wakayama', '和歌山', 434, 917]] },
    tokyo: { art: 'chapter', geo: [-106090.8, 29695.33, 764], view: [0, 0, 1280, 1000], fit: [190, 90, 900, 890], door: [823.86, 507.08, 0.05],
        towns: [['Tokyo', '東京', 634, 472], ['Yokohama', '横浜', 593, 703], ['Saitama', 'さいたま', 598, 311], ['Chiba', '千葉', 963, 550], ['Hachioji', '八王子', 347, 494]] }
};
Object.values(LEARN_MAPS).filter(map => map.art === 'chapter').forEach(map => {
    const { geo, box } = LEARN_ART.chapter, k = map.geo[2] / geo[2];
    map.box = [map.geo[0] + (box[0] - geo[0]) * k, map.geo[1] + (box[1] - geo[1]) * k, box[2] * k, box[3] * k].map(v => +v.toFixed(2));
});
const LEARN_PROGRESS_KEY = 'hirakata-learn-progress';
const LEARN_VIEW_KEY = 'hirakata-learn-view';
const LEARN_MODE_KEY = 'hirakata-learn-mode';

let learnView = 'japan';           // 'japan', a chapter id or a unit id
let learnMode = 'story';           // 'story' (the map) or 'learning' (the list)
let learnPictures = [];            // kept ready, so a zoom never opens on an empty sea
let learnProgress = {};            // unit id → levels finished

function loadLearnState() {
    try {
        const saved = JSON.parse(localStorage.getItem(LEARN_PROGRESS_KEY)) || {};
        saved.okinawa ??= saved.yonaguni;       // the first island used to be Yonaguni
        LEARN_PARTS.forEach(unit => {
            const n = Math.floor(Number(saved[unit.id]));
            if (n > 0) learnProgress[unit.id] = Math.min(n, unit.levels.length);
        });
        if (localStorage.getItem(LEARN_MODE_KEY) === 'learning') learnMode = 'learning';
        const view = localStorage.getItem(LEARN_VIEW_KEY)?.replace('yonaguni', 'okinawa');
        if (LEARN_CHAPTERS.some(c => c.id === view && learnChapterOpen(c)) || LEARN_UNITS.some(u => u.id === view && u.levels)) learnView = view;
    } catch (e) { /* storage unavailable */ }
}

function saveLearnProgress() {
    try { localStorage.setItem(LEARN_PROGRESS_KEY, JSON.stringify(learnProgress)); } catch (e) { /* storage unavailable */ }
}

const learnChapterOpen = chapter => chapter.open || LEARN_PREVIEW;
const learnDone = unit => learnProgress[unit.id] || 0;
const learnDoneTotal = () => LEARN_PARTS.reduce((n, unit) => n + learnDone(unit), 0);

/** Places a point of the picture on the stage, in percent. */
function learnAt([vx, vy, vw, vh], x, y) {
    return `left:${((x - vx) / vw * 100).toFixed(2)}%;top:${((y - vy) / vh * 100).toFixed(2)}%`;
}

/** What stands on a map: each thing in learn/places.js is a picture from learn/assets/, put down by its bottom middle. It grows with the map, only slower,
    so a castle never fills the screen. Things that would be tiny wait until the map is closer. */
function learnPlaces({ box, geo: [x0, y0, unit] }) {
    const zoom = (unit / LEARN_ART.japan.geo[2]) ** 0.6;
    return [...(window.LEARN_PLACES || [])].sort((a, b) => b.lat - a.lat).map(({ asset, lat, lon, size }) => {     // north first, so nearer things cover farther ones
        const x = x0 + lon * unit - box[0];
        const y = y0 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI * unit - box[1];
        const reach = 200 * size * zoom;
        if (size * zoom < 0.2 || x < -reach || y < 0 || x > box[2] + reach || y > box[3] + reach) return '';
        return `<img decoding="sync" src="learn/assets/${asset}.svg" alt="" draggable="false" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--size:${+(size * zoom).toFixed(3)}">`;
    }).join('');
}

/** The part of the background that a look shows, as a link that cuts it out of the file. */
function learnCut({ art, box, geo }) {
    const cut = LEARN_ART[art], k = cut.geo[2] / geo[2];
    const part = [cut.geo[0] + (box[0] - geo[0]) * k, cut.geo[1] + (box[1] - geo[1]) * k, box[2] * k, box[3] * k];
    return `learn/${art}.svg#svgView(viewBox(${part.map(v => +v.toFixed(2)).join(',')}))`;
}

/** The part of the map that is drawn: around a point for a chapter, because all of Japan at once is slow. Everything for the other maps. */
function learnWindow({ art, box }, x, y) {
    if (art !== 'chapter') return box;
    const w = 4400, h = 3600;
    return [Math.round(clampTo(x - w / 2, box[0], box[0] + box[2] - w)), Math.round(clampTo(y - h / 2, box[1], box[1] + box[3] - h)), w, h];
}

/** The background of that part, with everything that stands on it. */
function learnArt(map, part) {
    const sheet = src => `<img class="trip-sheet" decoding="sync" src="${src}" alt="" width="${part[2]}" height="${part[3]}" draggable="false">`;
    return `<div class="trip-art" data-part="${part.join()}" style="width:${part[2]}px;height:${part[3]}px" aria-hidden="true">${sheet(learnCut({ ...map, box: part }))}${learnPlaces({ ...map, box: part })}${map.over ? sheet(`learn/${map.over}.svg`) : ''}</div>`;
}

/** The picture reaches past the buttons on every side, so wide screens see more sea. */
function learnStage(kind, map, lines, inner) {
    const { view } = map, [x, y] = learnCam.look === learnView ? [learnCam.x, learnCam.y] : learnFocus();
    return `
        <div class="trip-stage trip-stage--${kind}" id="trip-stage">
            ${learnArt(map, learnWindow(map, x, y))}
            <div class="trip-signs"><svg class="trip-lines" viewBox="${view.join(' ')}" aria-hidden="true" focusable="false">${lines}</svg>${inner}</div>
        </div>
        ${kind === 'japan' ? '' : `<button type="button" class="trip-return" data-return hidden><img src="mascot/panda-wave.svg" alt="">${kind === 'unit' ? 'Back to current level' : 'Back to Pada'}</button>`}
        <div class="trip-tools" role="group" aria-label="Map view">
            <span class="trip-hint" id="trip-hint" ${learnCam.used ? 'hidden' : ''}>${kind === 'japan' ? '' : kind === 'unit' ? 'Drag along the levels, ' : 'Drag to move, '}${learnTouch.matches ? 'pinch to zoom' : 'scroll to zoom'}</span>
            <button type="button" data-zoom="in" aria-label="Zoom in"><i class='bx bx-plus' aria-hidden="true"></i></button>
            <button type="button" data-zoom="out" aria-label="Zoom out"><i class='bx bx-minus' aria-hidden="true"></i></button>
            <button type="button" data-zoom="fit" aria-label="Show the whole map"><i class='bx bx-fullscreen' aria-hidden="true"></i></button>
        </div>`;
}

/** Story or Learning, at the top of both. */
const learnModes = () => `
        <div class="learn-modes" role="group" aria-label="Way to learn">${[['story', 'Story'], ['learning', 'Learning']].map(([id, name]) =>
        `<button type="button" data-learn-mode="${id}" aria-pressed="${learnMode === id}">${name}</button>`).join('')}</div>`;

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
    const names = [['Hokkaido', '北海道', 978, 172], ['Honshu', '本州', 869, 443], ['Tokyo', '東京', 940, 533], ['Shikoku', '四国', 617, 635], ['Kyushu', '九州', 522, 680]]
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
    const panda = `<img class="trip-panda" src="mascot/panda-wave.svg" alt="" style="${learnAt(view, 350, 1002)}">`;
    const button = finished ? `<button type="button" class="trip-btn" data-go="islands">See the islands</button>`
        : `<button type="button" class="trip-btn" data-go="${unit.id}">${done ? `Continue: Level ${done + 1}` : 'Start the trip'}</button>`;
    return `
        <header class="trip-card">${learnModes()}
            <span class="trip-kicker">Your journey</span>
            <h1 tabindex="-1">Across Japan</h1>
            <p>Pada washed ashore and forgot his Japanese. Travel up the country and learn it again with him.</p>
            ${learnBar(done, unit.levels.length)}
            ${button}
        </header>
        ${learnStage('japan', LEARN_MAPS.japan, lines, names + panda + spots)}`;
}

/** Town names for a chapter: its own, then those of the other chapters where there is room. */
function learnTowns(id) {
    const map = LEARN_MAPS[id], placed = [];
    const add = (from, [en, jp, x, y]) => {
        [x, y] = learnCarry(from, map, x, y);
        if (from === map || !placed.some(p => p[0] === en || Math.abs(p[2] - x) < 100 && Math.abs(p[3] - y) < 48)) placed.push([en, jp, x, y]);
    };
    [map, ...Object.values(LEARN_MAPS)].forEach(from => (from.towns || []).forEach(town => add(from, town)));
    [['Hokkaido', '北海道', 978, 172], ['Shikoku', '四国', 617, 635]].forEach(name => add(LEARN_MAPS.japan, name));
    return placed.map(([en, jp, x, y]) => `<span class="trip-place" style="${learnAt(map.view, x, y)}">${en}<small lang="ja">${jp}</small></span>`).join('');
}

/** The other chapters, marked where they are. */
function learnSigns(id) {
    const map = LEARN_MAPS[id];
    return LEARN_CHAPTERS.map((chapter, i) => {
        if (chapter.id === id) return '';
        const open = learnChapterOpen(chapter), left = chapter.id === 'fukuoka';
        let [x, y] = learnCarry(LEARN_MAPS.japan, map, ...chapter.spot);
        y -= 46;                                     // above the town name
        if (id === 'kyushu' && chapter.id === 'islands') [x, y] = [560, 1010];      // closer by, as a signpost to the south
        let at = [x + (left ? -56 : 60), y + (left ? -60 : -35)];
        if (id === 'islands' && chapter.id === 'kyushu') at = [1250, 60];
        return `<span class="chapter-dot" style="${learnAt(map.view, x, y)}" aria-hidden="true"></span>
            <button type="button" class="chapter-tag is-${left ? 'r' : 'l'}${open ? ' is-preview' : ''}" style="${learnAt(map.view, ...at)}" ${open ? `data-go="${chapter.id}"` : 'disabled'}>
                <span class="chapter-num" aria-hidden="true">${open ? i + 1 : `<i class='bx bx-lock-keyhole'></i>`}</span>
                <span><small>Chapter ${i + 1}</small><strong>${chapter.title}</strong></span>
            </button>`;
    }).join('');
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
    const panda = `<img class="trip-panda" src="mascot/panda-wave.svg" alt="" style="${learnAt(view, 492, 952)}">`;
    return `
        <header class="trip-card">${learnModes()}
            <button type="button" class="trip-back" data-go="japan"><i class='bx bx-arrow-left' aria-hidden="true"></i>Across Japan</button>
            <div data-home><span class="trip-kicker">Chapter 1</span>
            <h1 tabindex="-1">The Islands</h1></div>
            <div class="trip-at" id="trip-at" aria-live="polite"></div>
            <div data-home><ul class="trip-stamps" aria-label="Island stamps">${stamps}</ul>
            <span class="trip-note">Island stamps: ${got} of ${LEARN_UNITS.length}</span></div>
        </header>
        ${learnStage('islands', LEARN_MAPS.islands, '', learnTowns('islands') + spots + panda + learnSigns('islands'))}`;
}

/** A later chapter that has no units yet. */
function learnChapterHtml(chapter) {
    const map = LEARN_MAPS[chapter.id];
    return `
        <header class="trip-card">${learnModes()}
            <button type="button" class="trip-back" data-go="japan"><i class='bx bx-arrow-left' aria-hidden="true"></i>Across Japan</button>
            <div id="trip-at"></div>
        </header>
        ${learnStage('chapter', map, '', learnTowns(chapter.id) + learnSigns(chapter.id))}`;
}

/** What the card says about a later chapter. near: looked at from another chapter, not opened yet. */
function learnChapterAbout(chapter, near) {
    const i = LEARN_CHAPTERS.indexOf(chapter), next = LEARN_CHAPTERS[i + 1];
    const [go, label] = near ? [chapter, 'Look closer'] : [next, next && `Next: ${next.title}`];
    return `<span class="trip-kicker">Chapter ${i + 1}</span>
            <h1 tabindex="-1">${chapter.title}</h1>
            <p>${chapter.note}</p>
            ${chapter.open ? '' : '<span class="trip-note">Coming soon: units and levels are not made yet.</span>'}
            ${go && learnChapterOpen(go) ? `<div><button type="button" class="trip-btn" data-go="${go.id}">${label}</button></div>` : ''}`;
}

/** What the card says about a level of the open island. */
function learnLevelAbout(unit, i) {
    const level = unit.levels[i], done = learnDone(unit), finished = done >= unit.levels.length;
    const state = i < done ? 'Finished' : i === done ? 'Up next' : 'Not there yet';
    const text = finished && i === done - 1 ? `You finished ${unit.name}! The boat to ${unit.next} is coming soon.` : !done && !i ? unit.story : level.story;
    return `<strong>Level ${i + 1} · ${learnLevelName(level)}</strong><small>${state}</small><p>${text}</p>`;
}

/** What the card says about an island on the map of islands. */
function learnUnitAbout(unit, i) {
    const state = !unit.levels ? 'Coming soon' : learnDone(unit) >= unit.levels.length ? 'Finished' : 'Pada is here';
    return `<strong>Unit ${i + 1} · ${unit.name} <span lang="ja">${unit.jp}</span></strong><small>${state}</small><p>${unit.topic || 'This island is not made yet.'}</p>`;
}

function learnUnitHtml(unit) {
    const { view, stops, pandas, end, road } = unit.map;
    const total = unit.levels.length;
    const done = learnDone(unit);
    const finished = done >= total;
    const walked = `<path class="trip-walked" d="${road.slice(0, finished ? undefined : done + 1).join('')}"/>`;
    const spots = unit.levels.map((level, i) => {
        const state = i < done ? 'done' : i === done ? 'current' : LEARN_PREVIEW ? 'open' : 'locked';
        const at = learnAt(view, ...stops[i]);
        const hint = level.hint || learnLetters(level).map(k => k.c).join('');
        const open = state === 'locked' ? '' : `data-level="${i}"`;
        const says = state === 'done' ? 'finished' : state === 'current' ? 'up next' : state;
        return `<button type="button" class="spot spot--level is-${state}${level.note ? ' is-master' : ''}" style="${at}" ${open || 'disabled'} aria-label="Level ${i + 1}: ${level.name}, ${says}">
                ${state === 'current' ? `<span class="spot-callout" aria-hidden="true">${done ? 'Next up' : 'Start here'}</span>` : ''}
                <span class="spot-num" aria-hidden="true">${i + 1}</span><span lang="ja">${level.glyph}</span>${learnBadge(state)}
            </button>
            <span class="spot-tag is-beside${level.note ? ' is-master' : ''} is-${state}" style="${at}" ${open} aria-hidden="true">
                <small>Level ${i + 1}</small><strong>${learnLevelName(level)}</strong><em${level.hint ? '' : ' lang="ja"'}>${hint}</em>
            </span>`;
    }).join('');
    const [px, py] = finished ? end.panda : pandas[done];
    const panda = `<img class="trip-panda" src="mascot/panda-${finished ? 'cheer' : 'wave'}.svg" alt="" draggable="false" style="${learnAt(view, px, py)}">`;
    const boat = `<span class="spot-tag is-under is-boat" style="${learnAt(view, ...end.sign)}"><small>Next unit</small><strong>Boat to ${unit.next}</strong><em>Coming soon</em></span>`;
    return `
        <header class="trip-card">${learnModes()}
            <button type="button" class="trip-back" data-go="islands"><i class='bx bx-arrow-left' aria-hidden="true"></i>The Islands</button>
            <span class="trip-kicker">Chapter 1 · Unit ${LEARN_UNITS.indexOf(unit) + 1} · ${unit.topic}</span>
            <h1 tabindex="-1">${unit.name} <span lang="ja">${unit.jp}</span></h1>
            <div class="trip-at" id="trip-at" aria-live="polite"></div>
            ${learnBar(done, total)}
        </header>
        ${learnStage('unit', unit.map, walked, spots + panda + boat)}`;
}

/** Learning mode: chapters, their parts and their levels in a list. */
function learnListHtml() {
    const part = (p, i) => {
        if (!p.levels) return `<article class="course-part is-soon"><header><div><small>Part ${i + 1} · Coming soon</small><h3>${p.topic}</h3><p>${p.note}</p></div></header></article>`;
        const done = learnDone(p), total = p.levels.length;
        const levels = p.levels.map((level, n) => {
            const state = n < done ? 'done' : n === done ? 'current' : LEARN_PREVIEW ? 'open' : 'locked';
            const says = state === 'done' ? 'finished' : state === 'current' ? 'up next' : state;
            const hint = level.hint || learnLetters(level).map(k => k.c).join(level.letters ? ' ' : '');
            return `<li><button type="button" class="course-level is-${state}${level.note ? ' is-master' : ''}" data-part="${p.id}" data-level="${n}" ${state === 'locked' ? 'disabled' : ''} aria-label="Level ${n + 1}: ${level.name}, ${says}">
                    <span class="course-glyph" lang="ja" aria-hidden="true">${level.glyph}</span>
                    <span class="course-text"><strong>${learnLevelName(level)}</strong><em${level.hint ? '' : ' lang="ja"'}>${hint}</em></span>
                    ${state === 'done' ? `<i class='bx bx-check' aria-hidden="true"></i>` : state === 'locked' ? `<i class='bx bx-lock-keyhole' aria-hidden="true"></i>` : state === 'current' ? '<b aria-hidden="true">Next</b>' : ''}
                </button></li>`;
        }).join('');
        return `<article class="course-part">
                <header><div><small>Part ${i + 1}</small><h3>${p.topic}</h3></div>${learnBar(done, total)}</header>
                <ol class="course-levels">${levels}</ol>
            </article>`;
    };
    return `
        <header class="page-header">
            <div class="page-header-text">
                <h1 tabindex="-1">Learn <span class="accent" lang="ja">学ぶ</span></h1>
                <p>Every lesson in order, without the story.</p>
            </div>
            ${learnModes()}
        </header>
        ${LEARN_COURSE.map((chapter, i) => chapter.parts
            ? `<section class="course-chapter"><h2><small>Chapter ${i + 1}</small>${chapter.title}</h2>${chapter.parts.map(part).join('')}</section>`
            : `<section class="course-chapter is-soon"><h2><small>Chapter ${i + 1}</small>${chapter.title}</h2><span>Coming soon</span></section>`).join('')}`;
}

function setLearnMode(mode) {
    if (mode === learnMode) return;
    learnMode = mode;
    try { localStorage.setItem(LEARN_MODE_KEY, mode); } catch (e) { /* storage unavailable */ }
    initLearnPage();
    window.scrollTo(0, 0);
    document.querySelector(`${mode === 'story' ? '#learn-trip' : '#learn-list'} [data-learn-mode="${mode}"]`).focus({ preventScroll: true });
}

// ---------- Moving around the map ----------
// learnCam holds the point of the map in the middle of the free space, and the zoom (screen pixels per map unit).
const learnTouch = window.matchMedia('(pointer: coarse)');
const learnCam = { x: 0, y: 0, s: 0, look: '', goal: null, frame: 0, drawn: 0, used: false, raw: null, top: 0 };   // raw: where a drag would be without limits
const learnRoot = () => document.getElementById('learn-trip');
const learnUnitOpen = () => LEARN_UNITS.find(u => u.id === learnView && u.levels);
const learnChapterView = () => LEARN_CHAPTERS.find(c => c.id === learnView && c.id !== 'islands');
const learnClosest = () => !!(learnUnitOpen() || learnChapterView());    // nothing closer to zoom into
const learnMap = () => { const unit = learnUnitOpen(); return unit ? unit.map : LEARN_MAPS[learnView]; };
const clampTo = (n, lo, hi) => lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, n));

const learnWide = () => learnView === 'islands' || learnView === 'kyushu';      // the wider chapters
const learnNearest = (spots, x, y) => spots.reduce((best, [a, b], i) => Math.hypot(a - x, b - y) < Math.hypot(spots[best][0] - x, spots[best][1] - y) ? i : best, 0);

/** The closest point of the line through the levels. */
function learnOnPath(stops, x, y) {
    let best = null, far = Infinity;
    for (let i = 1; i < stops.length; i++) {
        const [ax, ay] = stops[i - 1], dx = stops[i][0] - ax, dy = stops[i][1] - ay;
        const t = clampTo(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
        const px = ax + dx * t, py = ay + dy * t, d = Math.hypot(px - x, py - y);
        if (d < far) { far = d; best = [px, py]; }
    }
    return best;
}

/** The chapter closest to a point of the open map, measured on Japan. */
function learnChapterAt(x, y) {
    const [px, py] = learnCarry(learnMap(), LEARN_MAPS.japan, x, y);
    const far = ({ id }) => {
        const map = LEARN_MAPS[id], [fx, fy, fw, fh] = map.fit, [cx, cy] = learnCarry(map, LEARN_MAPS.japan, fx + fw / 2, fy + fh / 2);
        return Math.hypot(cx - px, cy - py);
    };
    return LEARN_CHAPTERS.reduce((best, c) => far(c) < far(best) ? c : best).id;
}

/** What is in the middle of the screen: a level or an island (its number), or a chapter (its id). */
function learnHere() {
    const unit = learnUnitOpen(), { x, y } = learnCam;
    if (unit && learnCam.s < learnSpace().min * 1.08) return Math.min(learnDone(unit), unit.levels.length - 1);     // all in view: the current level
    if (unit) return learnNearest(unit.map.stops, x, y);
    const chapter = learnChapterAt(x, y);
    return learnView === 'islands' && chapter === 'islands' ? learnNearest(LEARN_UNITS.map(u => u.spot), x, y) : chapter;
}

/** Keeps the card on what is in the middle, and offers the way back once Pada is out of sight. */
function updateLearnCard() {
    const at = document.getElementById('trip-at');
    if (!at) return;
    const unit = learnUnitOpen(), here = learnHere();
    if (at.dataset.here !== String(here)) {
        at.dataset.here = here;
        const focused = at.contains(document.activeElement);
        at.innerHTML = unit ? learnLevelAbout(unit, here) : typeof here === 'number' ? learnUnitAbout(LEARN_UNITS[here], here)
            : learnChapterAbout(LEARN_CHAPTERS.find(c => c.id === here), here !== learnView);
        learnRoot().querySelectorAll('[data-home]').forEach(el => { el.hidden = typeof here !== 'number'; });     // The Islands' own title and stamps
        if (focused) (at.querySelector('h1') || learnRoot().querySelector('h1')).focus({ preventScroll: true });
    }
    const back = learnRoot().querySelector('.trip-return'), root = learnRoot(), space = learnSpace();
    const [x, y] = learnFocus(), px = space.left + space.w / 2 + (x - learnCam.x) * learnCam.s, py = space.top + space.h / 2 + (y - learnCam.y) * learnCam.s;
    back.hidden = !learnChapterView() && px > 30 && py > (root.clientWidth < 1000 ? space.top : 60) && px < root.clientWidth - 30 && py < root.clientHeight - 30;
}

/** The part of the screen that the menu and the title card leave free, with the zoom limits for it. */
function learnSpace() {
    const root = learnRoot(), card = root.querySelector('.trip-card');
    const W = root.clientWidth, H = root.clientHeight;
    const narrow = W < 1000;
    const left = narrow ? 10 : learnView === 'japan' ? 200 : learnUnitOpen() ? 24 : 380;
    if (!learnCam.top) learnCam.top = card.offsetTop + card.offsetHeight + 10;     // kept, so new card text never moves the map
    const top = narrow ? learnCam.top : 86;
    const w = Math.max(80, W - left - (narrow ? 10 : 24)), h = Math.max(80, H - top - 18);
    const whole = ([, , fw, fh]) => Math.min(w / fw, h / fh);
    const fit = whole(learnMap().fit);
    return { left, top, w, h, W, H, fit, min: fit, max: Math.max(learnClosest() ? 1.7 : 1.1, fit * 1.8) };
}

/** Keeps the zoom in range and the map on the screen. */
function learnLimit(cam, space = learnSpace()) {
    const { fit, box, stops } = learnMap(), unit = learnUnitOpen();
    const s = clampTo(cam.s, space.min, space.max);
    const [fx, fy, fw, fh] = fit;
    if (learnView === 'japan') {
        const hw = space.w / 2 / s, hh = space.h / 2 / s;
        return { s, x: clampTo(cam.x, fx + hw, fx + fw - hw), y: clampTo(cam.y, fy + hh, fy + fh - hh) };
    }
    if (unit) {
        // On an island the screen follows the levels. Zoomed all the way out, the whole island is in view.
        if (s < space.min * 1.08) return { s, x: fx + fw / 2, y: fy + fh / 2 };
        const [px, py] = learnOnPath(stops, cam.x, cam.y), far = Math.hypot(cam.x - px, cam.y - py), k = far > 45 ? 45 / far : 1;
        return { s, x: px + (cam.x - px) * k, y: py + (cam.y - py) * k };
    }
    // Chapters: anywhere in Japan, as long as the picture still fills the screen
    const [jx, jy, jw, jh] = LEARN_MAPS.japan.fit, mx = space.left + space.w / 2, my = space.top + space.h / 2;
    const [west, north] = learnCarry(LEARN_MAPS.japan, learnMap(), jx, jy), [east, south] = learnCarry(LEARN_MAPS.japan, learnMap(), jx + jw, jy + jh);
    const x = clampTo(clampTo(cam.x, west, east), box[0] + mx / s, box[0] + box[2] - (space.W - mx) / s);
    const y = clampTo(clampTo(cam.y, north, south), box[1] + my / s, box[1] + box[3] - (space.H - my) / s);
    return { s, x, y };
}

/** The part of the map that a stage has drawn. */
const learnPart = stage => stage.querySelector('.trip-art').dataset.part.split(',').map(Number);

/** Puts the background in its place on the stage. */
function placeLearnArt(art, s) {
    const [x, y] = art.dataset.part.split(',').map(Number), { view } = learnMap();
    art.style.transform = `translate(${(x - view[0]) * s}px, ${(y - view[1]) * s}px) scale(${s})`;
}

/** Draws the next part of the map when the screen gets close to the edge of this one. */
function followLearnArt(stage, space) {
    const map = learnMap(), { x, y, s } = learnCam, { box } = map;
    if (map.art !== 'chapter') return;
    const [px, py, pw, ph] = learnPart(stage), mx = space.left + space.w / 2, my = space.top + space.h / 2;
    const inside = edge => x - mx / s >= Math.max(px + edge, box[0]) - 1 && y - my / s >= Math.max(py + edge, box[1]) - 1
        && x + (space.W - mx) / s <= Math.min(px + pw - edge, box[0] + box[2]) + 1 && y + (space.H - my) / s <= Math.min(py + ph - edge, box[1] + box[3]) + 1;
    const old = stage.querySelector('.trip-art'), now = !inside(0);
    if (!now && (inside(450) || stage.dataset.loading)) return;
    const part = learnWindow(map, x, y);
    if (part.join() === old.dataset.part) return;
    const make = document.createElement('div');
    make.innerHTML = learnArt(map, part);
    const art = make.firstElementChild, turn = stage.dataset.loading = String(performance.now());
    const swap = () => {
        if (!stage.isConnected || stage.dataset.loading !== turn) return;
        delete stage.dataset.loading;
        placeLearnArt(art, learnCam.drawn);
        old.before(art);
        if (now) old.remove();
        else setTimeout(() => old.remove(), 250);      // the old part stays until the new one is on the screen
    };
    if (now) swap();
    else Promise.all([...art.querySelectorAll('img')].map(img => img.decode().catch(() => {}))).then(swap);
}

/** live: mid-move, so only stretch what is already drawn. Drawing it all again on every frame is slow. */
function drawLearnCam(live = false) {
    const stage = document.getElementById('trip-stage');
    const { view } = learnMap(), { x, y, s } = learnCam, space = learnSpace();
    updateLearnCard();
    if (live && learnCam.drawn) {
        followLearnArt(stage, space);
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
    stage.querySelectorAll('.trip-art').forEach(art => placeLearnArt(art, s));
    followLearnArt(stage, space);
    const root = learnRoot();
    root.querySelector('[data-zoom="in"]').disabled = learnView !== 'japan' && s >= space.max - 0.001 && !learnCloser();
    root.querySelector('[data-zoom="out"]').disabled = learnView === 'japan' && s <= space.min + 0.001;
}

const learnStill = () => document.documentElement.dataset.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Moves the map, gliding there unless motion is reduced. magnet: snap there with a small bounce. */
function moveLearnCam(to, glide = false, magnet = false) {
    const goal = learnLimit(to);
    cancelAnimationFrame(learnCam.frame);
    learnCam.goal = learnCam.raw = null;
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
    const speed = { x: 0, y: 0, s: 0 };
    const step = now => {
        const ms = Math.min(32, Math.max(0, now - last)), k = 1 - Math.exp(-ms / 70);
        last = now;
        const near = !(magnet && Math.hypot(speed.x, speed.y) * learnCam.s > 12) && Math.abs(goal.s - learnCam.s) < 0.001 && Math.hypot(goal.x - learnCam.x, goal.y - learnCam.y) < 0.4;
        ['x', 'y', 's'].forEach(key => {
            const gap = goal[key] - learnCam[key];
            speed[key] += (gap * 260 - speed[key] * 18) * ms / 1000;
            learnCam[key] = near ? goal[key] : learnCam[key] + (magnet ? speed[key] * ms / 1000 : gap * k);
        });
        if (near) learnCam.goal = null;
        else learnCam.frame = requestAnimationFrame(step);
        drawLearnCam(!near);
    };
    learnCam.frame = requestAnimationFrame(step);
}

/** Drags the map by screen pixels. Past the limit it pulls back harder and harder, like a magnet. A drag never changes the zoom or opens another map. */
function dragLearn(dx, dy) {
    const raw = learnCam.raw || { x: learnCam.x, y: learnCam.y };
    raw.x -= dx / learnCam.s;
    raw.y -= dy / learnCam.s;
    const goal = learnLimit({ ...raw, s: learnCam.s });
    const over = Math.hypot(raw.x - goal.x, raw.y - goal.y) * learnCam.s, give = 90 / (over + 180);
    cancelAnimationFrame(learnCam.frame);
    learnCam.goal = null;
    learnCam.raw = raw;
    learnCam.x = goal.x + (raw.x - goal.x) * give;
    learnCam.y = goal.y + (raw.y - goal.y) * give;
    drawLearnCam(true);
}

/** Let go: when it was dragged too far, it snaps back. On an island it snaps to the closest level. */
function dropLearn() {
    const { raw, s } = learnCam;
    if (!raw) return;
    const goal = learnLimit({ ...raw, s });
    if (Math.hypot(raw.x - goal.x, raw.y - goal.y) * s < 1) { learnCam.raw = null; return; }
    const unit = learnUnitOpen();
    const [x, y] = unit ? unit.map.stops[learnNearest(unit.map.stops, goal.x, goal.y)] : [goal.x, goal.y];
    moveLearnCam({ x, y, s }, true, true);
}

/** A point of one picture, on another one. */
const learnCarry = (from, to, x, y) => [(from.door[0] + x * from.door[2] - to.door[0]) / to.door[2], (from.door[1] + y * from.door[2] - to.door[1]) / to.door[2]];

/** Back to the level Pada is on. */
function returnLearn() {
    const [x, y] = learnFocus();
    if (learnChapterView()) goLearn('islands');
    else moveLearnCam({ x, y, s: Math.max(learnCam.s, learnOpenZoom()) }, true);
    learnRoot().querySelector('h1').focus({ preventScroll: true });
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
    return unit.map.stops[Math.min(learnDone(unit), unit.levels.length - 1)];
}

/** The zoom a look opens with. */
function learnOpenZoom() {
    const space = learnSpace();
    return learnView === 'japan' || learnChapterView() ? space.fit : Math.max(space.min * 1.3, clampTo(space.w / 900, learnView === 'islands' ? 0.4 : 0.6, 1));
}

function openLearnCam() {
    learnCam.top = 0;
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
    const list = document.getElementById('learn-list');
    document.getElementById('page-learn').dataset.mode = learnMode;
    root.hidden = learnMode !== 'story';
    list.hidden = !root.hidden;
    list.innerHTML = list.hidden ? '' : learnListHtml();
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
    // One chapter to another goes out to Japan and in again, unless it is the one being looked at. Kyushu's map already shows Fukuoka and Osaka.
    const direct = zoomed || learnView !== 'japan' && !learnUnitOpen() && learnHere() === view;
    const inside = (wide, near) => wide === 'kyushu' && (near === 'fukuoka' || near === 'osaka');
    if (!direct && !inside(learnView, view) && !inside(view, learnView) && depth(learnView) === 1 && depth(view) === 1 && !learnStill()) {
        goLearn('japan', false, () => goLearn(view));
        return;
    }
    cancelAnimationFrame(learnCam.frame);
    learnCam.goal = null;
    learnRoot().classList.remove('is-dragging');
    if (learnCam.s) drawLearnCam();
    const from = { stage: document.getElementById('trip-stage'), map: learnMap(), space: learnSpace(), x: learnCam.x, y: learnCam.y, s: learnCam.s };
    const closer = depth(view) === depth(learnView) ? LEARN_MAPS[view].door[2] <= LEARN_MAPS[learnView].door[2] : depth(view) > depth(learnView);
    learnView = view;
    learnCam.look = '';
    learnCam.raw = null;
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
    let [doorX, doorY, doorK] = near.map.door;
    if (near.map.art === 'chapter' && wide.map.art === 'chapter') {      // both are measured on Japan, so work it out on the wider one
        [doorX, doorY] = learnCarry(near.map, wide.map, 0, 0);
        doorK /= wide.map.door[2];
    }
    const at = { x: doorX + near.x * doorK, y: doorY + near.y * doorK };    // middle of the near look, on the wide map
    const middle = look => [look.space.left + look.space.w / 2, look.space.top + look.space.h / 2];
    const [nx, ny] = middle(near), [mx, my] = middle(wide);
    const wx = mx + (at.x - wide.x) * wide.s, wy = my + (at.y - wide.y) * wide.s;
    const small = doorK * wide.s / near.s;       // size of the near picture while it still fits the wide map
    const ramp = (p, a, b) => clampTo((p - a) / (b - a), 0, 1);
    const [bx, by, bw, bh] = learnPart(near.stage);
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

/** The map point under a place on the screen, or in the middle of it. */
function learnPoint(px, py) {
    const space = learnSpace(), mx = space.left + space.w / 2, my = space.top + space.h / 2;
    return { x: learnCam.x + ((px ?? mx) - mx) / learnCam.s, y: learnCam.y + ((py ?? my) - my) / learnCam.s };
}

/** What zooming in opens: the closest place to the pointer (or to the middle of the screen), or nothing. */
function learnCloser(px, py) {
    if (learnView === 'japan' || learnUnitOpen()) return null;
    // Close up, the middle of the screen counts, so zooming in near an edge stays in the chapter
    const { x, y } = learnWide() ? learnPoint(px, py) : learnCam, here = learnChapterAt(x, y);
    if (here !== learnView) return learnChapterOpen(LEARN_CHAPTERS.find(c => c.id === here)) ? here : null;
    if (learnView === 'islands') {
        // Islands with levels reach further than the ones that are not made yet
        const far = unit => Math.hypot(unit.spot[0] - x, unit.spot[1] - y) * (unit.levels ? 0.6 : 1);
        const unit = LEARN_UNITS.reduce((best, u) => far(u) < far(best) ? u : best);
        return unit.levels ? unit.id : null;
    }
    return null;
}

/** Goes to the closer or wider look. Returns false when there is none. */
function leaveLearnLook(closer, px, py) {
    if (!closer) {
        if (learnView === 'japan') return false;
        goLearn(learnUnitOpen() ? 'islands' : 'japan');
        return true;
    }
    if (learnView !== 'japan') {
        const view = learnCloser(px, py);
        if (view) goLearn(view, true);
        return !!view;
    }
    // The open chapter closest to the pointer
    const { x, y } = learnPoint(px, py);
    const far = place => Math.hypot(place.spot[0] - x, place.spot[1] - y);
    goLearn(LEARN_CHAPTERS.filter(learnChapterOpen).sort((a, b) => far(a) - far(b))[0].id, true);
    return true;
}

/** One scroll: the next look, or on an island between its normal view and close up. */
function stepLearn(closer, px, py) {
    if (learnView !== 'japan' && !(closer && learnCloser(px, py)) && (closer || learnClosest())) {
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
    let dragged = false, start = null, pinch = 1, caught = false;
    const middle = () => {
        const all = [...fingers.values()], rect = root.getBoundingClientRect();
        const x = all.reduce((n, p) => n + p.x, 0) / all.length - rect.left, y = all.reduce((n, p) => n + p.y, 0) / all.length - rect.top;
        return { x, y, gap: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
    };
    root.addEventListener('pointerdown', ev => {
        if (ev.button || learnShift || ev.target.closest('.trip-card, .trip-tools, .trip-return')) return;
        if (!fingers.size) dragged = false;
        fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        start = middle();
        pinch = 1;
        if (learnCam.goal) {                     // catch it mid-glide
            cancelAnimationFrame(learnCam.frame);
            learnCam.goal = null;
            drawLearnCam();
        }
        caught = true;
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
        dragLearn(at.x - start.x, at.y - start.y);
        start = at;
    });
    const lift = ev => {
        if (!fingers.delete(ev.pointerId)) return;
        if (fingers.size) start = middle();
        else {
            const moved = root.classList.contains('is-dragging');
            root.classList.remove('is-dragging');
            if (moved) dropLearn();
            else if (caught && !learnShift) moveLearnCam(learnCam, true);     // a tap that stopped a glide
            caught = false;
            if (moved && !learnCam.goal) drawLearnCam();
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
        const unit = learnUnitOpen();
        if (by && unit) {                        // on an island: one level forward or back
            const { stops } = unit.map, i = learnNearest(stops, from.x, from.y) + (by[0] > 0 || by[1] < 0 ? 1 : -1);
            const [x, y] = stops[clampTo(i, 0, stops.length - 1)];
            moveLearnCam({ s: Math.max(from.s, learnOpenZoom()), x, y }, true);
        } else if (by) {
            const to = { x: from.x + by[0], y: from.y + by[1] };
            moveLearnCam({ s: learnCam.s, ...to }, true);
        }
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
        learnCam.top = 0;
        if (learnCam.look !== learnView || learnView === 'japan') openLearnCam();
        else moveLearnCam(learnCam);
    }).observe(root);
}

// One letter at a time: the plain letter, then the same letter with its picture hint
let lessonRow = [];
let lessonAt = 0;

let lessonPart = null;              // the island or part that the open level belongs to

/** A letter on the 200 x 200 grid: its own shape, or built from others (marks and small letters). */
function letterShape({ c, base, mark, parts }) {
    const path = (ch, move) => `<path transform="${move}" d="${LETTER_ART[ch].shape}"/>`;
    if (LETTER_ART[c]) return path(c, 'translate(0 0)');
    if (base) return path(base, 'translate(0 24) scale(0.88)') + (mark === '゜'
        ? '<circle class="letter-mark" cx="178" cy="24" r="15"/>' : '<path class="letter-mark" d="M154 12L166 38M180 2L192 28"/>');
    if (parts === 'ー') return '<rect x="18" y="82" width="164" height="36" rx="12"/>';
    return (parts[0] === ' ' ? '' : path(parts[0], 'translate(0 34) scale(0.66)')) + path(parts[1], parts[0] === ' ' ? 'translate(40 62) scale(0.6)' : 'translate(118 84) scale(0.42)');
}

function letterSay({ c, r, base, mark, parts, about }) {
    const word = LETTER_ART[c]?.word, same = /[ァ-ヶ]/.test(c[0]) ? String.fromCharCode(c.charCodeAt(0) - 0x60) : '';
    const ja = text => `<span lang="ja">${text}</span>`;
    if (about) return about;
    if (word && !word[0] && !word[2]) return `${ja(c)} sounds like “${word[1]}”.`;
    if (word) return `${ja(c)} sounds like the “${word[1]}” in “${word[0]}<u>${word[1]}</u>${word[2]}”.`;
    const how = base ? `${ja(c)} is ${ja(base)} with ${mark === '゜' ? 'a small circle' : 'two small lines'}.`
        : parts ? `${ja(parts[0])} and a small ${ja(parts[1])}, said as one sound.`
        : same ? `${ja(c)} has the same sound as ${ja(same)}.` : `<span class="lesson-kana">Press the button to hear ${ja(c)}.</span>`;
    return `${how} <span class="lesson-roma">${base || parts || same ? 'It' : ja(c)} is read “${r}”${r === 'wo' ? ', but people say “o”' : ''}.</span>`;
}

function showLessonLetter(at) {
    const dialog = document.getElementById('level-dialog');
    lessonAt = Math.max(0, Math.min(lessonRow.length - 1, at));
    const letter = lessonRow[lessonAt], { c, r } = letter, art = LETTER_ART[c] || {}, shape = letterShape(letter);
    const plain = `<svg viewBox="0 0 200 200" role="img" aria-label="${c}"><g class="letter-plain">${shape}</g></svg>`;
    const picture = art.art
        ? `<svg viewBox="-6 -12 212 212" role="img" aria-label="${art.hint}"><g class="letter-pale">${shape}</g><g class="letter-art">${art.art}</g></svg>` : '';
    dialog.querySelector('.letter-stage').innerHTML = `
        <div class="letter-pair${picture ? '' : ' is-single'}">${plain}${picture}</div>
        <p class="letter-say">${letterSay(letter)}</p>
        ${art.hint ? `<p class="letter-hint">${art.hint}</p>` : ''}`;
    dialog.querySelector('.letter-play span').textContent = letter.say || c;
    dialog.querySelector('.letter-play small').textContent = r;
    dialog.querySelector('.letter-play').setAttribute('aria-label', `Play the sound of ${letter.say || c}${r && prefs.romaji ? `, ${r}` : ''}`);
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

function openLearnLevel(unit, index) {
    const level = unit && unit.levels[index];
    const done = learnDone(unit);
    if (!level || (index > done && !LEARN_PREVIEW)) return;
    const dialog = document.getElementById('level-dialog');
    const story = learnMode === 'story', back = story ? 'Back to the island' : 'Back to the list';
    lessonPart = unit;
    const again = index !== done;           // finished before, or opened early in preview
    const intro = story && level.story ? `<p class="level-story">${level.story}</p>` : '';
    const body = intro + (level.note
        ? `<p>You know every letter here, so try to read it.</p>
            <div class="level-paper"><span lang="ja">${level.note.jp}</span></div>
            <details class="level-answer"><summary>Check your reading</summary><p><strong class="lesson-roma">${level.note.romaji}</strong> ${level.note.en}</p></details>`
        : `<div class="letter-tabs" style="--letters:${learnLetters(level).length}">${learnLetters(level).map((k, i) => `<button type="button" data-letter="${i}" lang="ja">${k.c}</button>`).join('')}</div>
            <div class="letter-stage" aria-live="polite"></div>
            <button type="button" class="letter-play"><i class='bx bx-volume-full' aria-hidden="true"></i><span lang="ja"></span><small class="lesson-roma"></small></button>
            <p class="letter-note" role="status"></p>`);
    const actions = level.note
        ? (again ? `<button type="button" class="trip-btn" data-close>${back}</button>`
            : `<button type="button" class="trip-btn trip-btn--quiet" data-close>Not yet</button>
                <button type="button" class="trip-btn" data-finish="${index}">I read it</button>`)
        : `<button type="button" class="trip-btn trip-btn--quiet" data-step="-1">Back</button>
                <button type="button" class="trip-btn" data-step="1">Next letter</button>
                ${again ? `<button type="button" class="trip-btn letter-end" data-close>${back}</button>`
                    : `<button type="button" class="trip-btn letter-end" data-finish="${index}">I can read these</button>`}`;
    dialog.innerHTML = `
        <header class="level-head">
            <div><small>${story ? unit.name : unit.topic} · Level ${index + 1}</small><h2 id="level-title">${learnLevelName(level)}</h2></div>
            <button type="button" class="level-close" data-close aria-label="Close"><i class='bx bx-x' aria-hidden="true"></i></button>
        </header>
        <div class="level-body">
            ${body}
            <div class="level-actions${level.note ? '' : ' is-steps'}">
                ${actions}
            </div>
        </div>`;
    if (!level.note) {
        lessonRow = learnLetters(level);
        showLessonLetter(0);
    }
    dialog.showModal();
}

function finishLearnLevel(index) {
    const unit = lessonPart;
    if (!unit || index !== learnDone(unit)) return;
    learnProgress[unit.id] = index + 1;
    saveLearnProgress();
    const finished = index + 1 >= unit.levels.length;
    playSound(finished ? 'finish' : 'correct');
    document.getElementById('level-dialog').close();
    initLearnPage();
    document.getElementById('learn-status').textContent = finished
        ? learnMode === 'story' ? `${unit.name} finished. You earned its stamp.` : `${unit.topic} finished.` : `Level ${index + 1} finished. Level ${index + 2} is open.`;
    if (learnMode === 'learning') {
        document.querySelector(`#learn-list [data-part="${unit.id}"][data-level="${Math.min(index + 1, unit.levels.length - 1)}"]`).focus();
        return;
    }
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
    const maps = [...Object.values(LEARN_MAPS), ...LEARN_UNITS.filter(u => u.map).map(u => u.map)];
    const assets = (window.LEARN_PLACES || []).map(p => `learn/assets/${p.asset}.svg`);
    learnPictures = [...new Set([...maps.flatMap(m => [learnCut({ ...m, box: learnWindow(m, m.fit[0] + m.fit[2] / 2, m.fit[1] + m.fit[3] / 2) }), m.over && `learn/${m.over}.svg`]), ...assets])].filter(Boolean).map(src => Object.assign(new Image(), { src }));
    setupLearnCam(root);
    document.getElementById('page-learn').addEventListener('click', ev => {
        const mode = ev.target.closest('[data-learn-mode]'), level = ev.target.closest('#learn-list [data-level]');
        if (mode) setLearnMode(mode.dataset.learnMode);
        else if (level) openLearnLevel(LEARN_PARTS.find(part => part.id === level.dataset.part), Number(level.dataset.level));
    });
    root.addEventListener('click', ev => {
        const target = ev.target.closest('[data-go], [data-level], [data-zoom], [data-return]');
        if (!target || learnShift) return;
        if (target.matches('[data-return]')) { returnLearn(); return; }
        if (target.dataset.zoom) {
            learnUsed();
            if (target.dataset.zoom === 'fit') {
                const [x, y, w, h] = learnMap().fit;
                moveLearnCam({ x: x + w / 2, y: y + h / 2, s: learnSpace().fit }, true);
            }
            else if (zoomLearnOn(target.dataset.zoom === 'in' ? 1.4 : 1 / 1.4)) {
                const same = root.querySelector(`[data-zoom="${target.dataset.zoom}"]`);
                if (!same.disabled) same.focus({ preventScroll: true });
            }
            return;
        }
        if (target.dataset.go) goLearn(target.dataset.go);
        else openLearnLevel(learnUnitOpen(), Number(target.dataset.level));
    });
    dialog.addEventListener('click', ev => {
        const finish = ev.target.closest('[data-finish]');
        const step = ev.target.closest('[data-step]');
        const letter = ev.target.closest('[data-letter]');
        if (step) showLessonLetter(lessonAt + Number(step.dataset.step));
        else if (letter) showLessonLetter(Number(letter.dataset.letter));
        else if (ev.target.closest('.letter-play')) speakJapanese(lessonRow[lessonAt].say || lessonRow[lessonAt].c);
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
    'あ': { shape: 'M112 105Q112 104 112 104Q112 103 111 103Q106 103 98 104Q96 104 96 106L96 128Q96 128 96 128Q97 129 97 128Q106 118 112 105M50 135Q50 148 60 149Q61 149 62 149Q62 148 62 147L62 117Q62 116 61 117Q50 125 50 135M112 71Q148 71 167 87Q186 102 186 129Q186 150 173 166Q161 181 139 188Q134 190 130 187Q126 185 125 180L121 170Q120 166 122 161Q124 157 129 155Q138 151 144 144Q150 137 150 129Q150 120 146 115Q146 114 145 114Q145 114 144 115Q130 147 107 164Q84 181 58 181Q38 181 26 170Q14 158 14 139Q14 119 26 103Q38 88 61 79Q62 79 62 77L62 63Q62 61 60 61L35 61Q31 61 27 58Q24 54 24 50L24 43Q24 38 27 35Q31 31 35 31L60 31Q62 31 62 29L62 23Q62 18 65 15Q69 11 73 11L85 11Q89 11 93 15Q96 18 96 23L96 29Q96 31 98 31L165 31Q169 31 173 35Q176 38 176 43L176 50Q176 54 173 58Q169 61 165 61L98 61Q96 61 96 63L96 70Q96 72 98 72Q104 71 112 71', word: ["c","a","r"], hint: "A capital A hides in the middle. Park your car next to it.",
        art: '<path class="t" d="M58 158L98 76L142 158M74 130H126"/><path class="r" d="M26 46Q28 34 42 34H62L76 14H118L136 34H158Q172 34 172 46V54H26z"/><path class="w" d="M72 34L82 21H96V34zM104 34V21H114L125 34z"/><ellipse class="f" cx="58" cy="56" rx="12" ry="12"/><ellipse class="f" cx="140" cy="56" rx="12" ry="12"/><ellipse class="o" cx="58" cy="56" rx="4" ry="4"/><ellipse class="o" cx="140" cy="56" rx="4" ry="4"/>' },
    'い': { shape: 'M133 27L146 24Q151 22 155 24Q160 26 161 31Q182 81 184 143Q184 148 181 151Q177 155 173 155L157 155Q153 155 149 151Q146 148 146 143Q144 90 126 41Q125 37 127 33Q129 29 133 27M105 105L115 109Q120 110 122 115Q124 119 122 123Q111 149 96 163Q81 177 66 177Q48 177 32 153Q16 129 16 95Q16 64 24 34Q25 29 29 26Q33 23 38 24L53 25Q57 26 60 30Q62 33 61 38Q54 68 54 95Q54 104 56 113Q57 121 59 127Q62 132 64 135Q67 139 69 139Q72 139 78 132Q83 124 90 111Q92 107 96 105Q100 103 105 105', word: ["","ee","l"], hint: "Two eels stand up side by side.",
        art: '<path class="g" d="M28 40C24 18 60 14 60 42C54 80 54 112 64 132C74 138 84 120 94 108C108 98 126 108 120 124C108 154 92 176 68 176C32 172 18 130 18 92C18 70 24 56 28 40z"/><ellipse class="f" cx="38" cy="38" rx="5" ry="5"/><ellipse class="f" cx="52" cy="38" rx="5" ry="5"/><path d="M38 54q7 6 13 0M26 84L40 86M26 108L42 108M34 134L48 128"/><path class="g" d="M128 44C122 20 154 14 162 36C178 76 184 112 184 146C182 160 150 160 146 146C146 108 140 76 128 44z"/><ellipse class="f" cx="138" cy="38" rx="5" ry="5"/><ellipse class="f" cx="152" cy="35" rx="5" ry="5"/><path d="M140 54q8 5 13 -2M150 84L166 80M156 110L176 108M158 134L178 134"/>' },
    'う': { shape: 'M114 67Q145 67 161 79Q178 91 178 113Q178 173 73 184Q68 184 65 181Q61 178 60 174L58 163Q58 158 61 155Q63 151 68 150Q107 145 123 137Q140 128 140 115Q140 108 133 104Q127 101 112 101Q88 101 39 111Q34 112 30 110Q26 107 25 103L22 92Q21 87 24 83Q26 79 31 78Q78 67 114 67M63 16Q102 20 139 21Q143 21 147 24Q150 28 150 32L150 43Q150 48 146 52Q143 55 138 55Q99 54 59 49Q55 49 52 45Q49 41 49 37L50 26Q51 21 55 19Q59 16 63 16', word: ["","U","NO"], hint: "The letter U lies on its side and wears a hat.",
        art: '<path class="t" d="M36 92C90 72 156 76 158 118C158 152 112 164 76 168"/><path class="b" d="M70 38Q72 -4 104 2Q136 4 132 44z"/><path class="b" d="M42 36Q96 36 158 48Q166 58 148 58Q90 46 48 48Q36 44 42 36z"/><path class="r" d="M71 28Q100 26 133 32V42Q100 36 70 38z"/>' },
    'え': { shape: 'M179 160L181 169Q182 174 179 178Q176 182 172 183Q161 184 151 184Q130 184 120 179Q109 173 107 160Q105 152 103 149Q101 146 99 146Q96 146 88 151Q81 156 44 180Q40 183 35 182Q31 181 28 177L21 168Q19 164 19 159Q20 155 24 152L113 95Q114 95 114 95Q114 94 113 94L42 94Q37 94 34 91Q31 88 31 83L31 74Q31 69 34 66Q37 62 42 62L153 62Q158 62 161 66Q165 69 165 74L165 88Q165 100 155 106L128 124L128 124Q131 124 134 128Q137 132 139 138Q141 147 143 149Q146 151 155 151Q158 151 165 151Q170 150 174 153Q178 155 179 160M62 16Q101 20 137 20Q142 20 145 24Q149 27 149 32L149 42Q149 47 145 50Q142 53 137 53Q98 52 58 48Q53 47 50 44Q47 40 48 35L49 26Q50 21 54 18Q57 15 62 16', word: ["","e","gg"], hint: "A fancy bird with long feathers sits next to its egg.",
        art: '<path class="y" d="M40 66Q66 52 92 64H148Q166 66 162 84L128 122Q138 128 142 148L176 154Q184 168 174 180L140 180Q118 178 110 148L48 180Q24 182 26 164L102 96H52Q30 92 40 66z"/><path class="r" d="M70 50Q68 28 50 20Q78 16 84 44Q92 14 116 16Q100 26 98 48z"/><ellipse class="w" cx="70" cy="76" rx="26" ry="26"/><ellipse class="f" cx="62" cy="72" rx="5" ry="5"/><path class="y" d="M44 72L24 82L46 88z"/><path d="M126 80q12 8 24 0M118 96q10 8 22 2M52 166q18 -4 30 -18M126 142q8 20 22 24"/><ellipse class="o" cx="60" cy="128" rx="15" ry="20" transform="rotate(-12 60 128)"/><path d="M52 124l8 5l8 -5"/>' },
    'お': { shape: 'M63 145L63 123Q63 122 62 122Q62 122 61 122Q45 128 45 140Q45 145 49 149Q53 153 57 153Q61 153 62 151Q63 150 63 145M101 82L105 82Q134 82 153 96Q171 111 171 132Q171 176 124 186Q120 187 116 184Q111 182 110 177L108 167Q107 162 109 158Q112 155 116 153Q126 151 130 146Q134 141 134 134Q134 126 126 121Q118 116 105 116L101 116Q99 116 99 118L99 148Q99 170 91 178Q83 186 61 186Q39 186 24 173Q9 160 9 140Q9 122 23 108Q36 94 61 87Q63 87 63 85L63 67Q63 66 61 66L30 66Q26 66 22 62Q19 59 19 54L19 47Q19 43 22 39Q26 36 30 36L61 36Q63 36 63 34L63 25Q63 21 66 17Q70 14 74 14L88 14Q92 14 96 17Q99 21 99 25L99 34Q99 36 101 36L126 36Q130 36 134 39Q137 43 137 47L137 54Q137 59 134 62Q130 66 126 66L101 66Q99 66 99 67L99 80Q99 82 101 82M189 67Q192 71 190 75Q189 80 185 82L179 85Q175 87 170 86Q166 85 163 80Q156 67 147 53Q144 49 145 44Q146 39 150 37L156 34Q160 31 165 32Q169 33 172 37Q180 51 189 67', word: ["","o","rigami"], hint: "Two round letter o’s hide in this paper crane.",
        art: '<path class="w" d="M20 46L80 20L134 52L98 64L80 110L62 64z"/><path d="M80 20L62 64M80 20L98 64M62 64H98"/><path class="r" d="M140 30L192 76L160 72z"/><path d="M140 30L172 74"/><path class="t" d="M62 96A32 36 0 1 0 62 168A32 36 0 1 0 62 96M128 104A30 32 0 1 0 128 168A30 32 0 1 0 128 104"/>' },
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
    'の': { shape: 'M50 131Q55 142 58 142Q61 142 65 134Q69 127 74 107Q79 88 84 59Q84 58 84 58Q83 57 83 57Q65 63 56 77Q46 90 46 110Q46 121 50 131M108 20Q143 20 167 42Q190 65 190 100Q190 132 175 153Q159 174 133 180Q128 181 124 178Q120 175 119 171L117 159Q116 154 118 150Q121 147 125 145Q154 135 154 100Q154 84 146 72Q138 61 124 56Q122 55 122 57Q116 94 110 118Q103 142 95 155Q87 168 78 173Q70 178 58 178Q40 178 25 158Q10 138 10 110Q10 70 37 45Q64 20 108 20' },
    'は': { shape: 'M121 141L121 138Q121 136 119 135Q115 133 109 133Q95 133 95 143Q95 153 109 153Q115 153 118 150Q121 147 121 141M159 43L176 43Q180 43 184 46Q187 50 187 54L187 64Q187 68 184 72Q180 75 176 75L159 75Q157 75 157 77L157 121Q157 122 158 124Q166 131 181 147Q185 150 185 155Q184 160 181 163L174 170Q171 173 166 173Q161 173 158 170Q157 168 154 165Q153 164 152 165Q141 185 111 185Q87 185 74 174Q61 163 61 143Q61 124 74 112Q87 101 111 101Q115 101 119 102Q121 102 121 100L121 77Q121 75 119 75L80 75Q76 75 72 72Q69 68 69 64L69 54Q69 50 72 46Q76 43 80 43L119 43Q121 43 121 41L121 26Q121 22 124 18Q128 15 132 15L146 15Q150 15 154 18Q157 22 157 26L157 41Q157 43 159 43M34 18L47 20Q52 20 54 24Q57 28 56 32Q49 64 49 101Q49 138 56 170Q57 174 54 178Q52 182 47 182L34 184Q29 184 25 182Q21 179 20 174Q13 140 13 101Q13 62 20 28Q21 23 25 20Q29 18 34 18' },
    'ひ': { shape: 'M183 63Q187 66 188 70Q188 75 185 79L179 88Q176 91 172 92Q167 93 163 90Q159 86 151 79L151 79Q150 79 150 79Q156 99 156 118Q156 148 137 165Q118 182 84 182Q53 182 34 165Q15 148 15 118Q15 102 24 84Q33 67 48 52L48 52Q48 52 48 52L24 52Q19 52 16 48Q12 45 12 40L12 31Q12 27 16 23Q19 20 24 20L77 20Q81 20 85 23Q88 27 88 31L88 42Q88 53 79 61Q68 72 60 87Q53 102 53 116Q53 132 62 141Q70 150 84 150Q119 150 119 108Q119 89 117 76Q115 64 108 46Q104 36 113 28L122 21Q125 18 130 18Q135 18 138 22Q161 45 183 63' },
    'ふ': { shape: 'M110 74Q110 78 112 84Q115 89 123 98Q133 111 137 120Q142 129 142 138Q142 160 128 172Q114 184 90 184Q77 184 62 179Q58 177 56 173Q54 168 56 163L60 154Q61 149 66 147Q70 145 74 147Q82 150 88 150Q94 150 97 147Q101 144 101 138Q101 132 98 127Q95 121 86 112Q77 102 73 94Q70 86 70 78Q70 64 86 49Q86 48 86 48Q86 48 86 48L53 48Q48 48 45 45Q42 41 42 37L42 27Q42 23 45 19Q48 16 53 16L142 16Q147 16 150 19Q154 23 154 27L154 37Q154 41 150 45Q147 49 142 50Q127 53 118 60Q110 67 110 74M173 87Q184 112 194 140Q196 145 193 149Q191 153 187 154L175 158Q171 159 167 157Q163 155 161 150Q152 124 141 101Q139 97 140 93Q142 88 146 86L157 82Q162 80 166 81Q171 83 173 87M39 84L51 86Q55 87 58 91Q60 95 59 100Q51 126 38 153Q36 157 32 159Q27 161 23 159L12 154Q8 152 6 148Q4 144 6 140Q16 116 24 92Q26 87 30 85Q34 83 39 84' },
    'へ': { shape: 'M145 84Q184 120 190 126Q193 129 193 134Q194 138 191 142L179 155Q176 158 172 159Q167 159 164 156Q141 135 106 101Q92 88 88 85Q84 81 81 81Q78 81 74 84Q71 87 62 99Q46 121 37 133Q34 136 30 136Q25 137 22 134L10 123Q7 120 7 115Q6 110 9 107Q16 99 30 81Q45 61 52 53Q60 46 65 44Q71 41 82 41Q92 41 97 44Q103 46 113 54Q123 62 145 84' },
    'ほ': { shape: 'M118 140L118 139Q118 137 117 137Q113 136 110 136Q96 136 96 144Q96 148 99 150Q101 152 108 152Q118 152 118 140M175 52L156 52Q154 52 154 54L154 62Q154 64 156 64L175 64Q179 64 183 67Q186 71 186 75L186 84Q186 88 183 92Q179 95 175 95L156 95Q154 95 154 97L154 118Q154 120 155 121Q166 129 182 146Q185 149 185 154Q185 159 182 162L175 169Q172 172 167 172Q162 172 159 169Q154 163 152 161Q151 160 150 162Q145 172 136 178Q126 184 112 184Q62 184 62 144Q62 105 112 105L116 105Q118 105 118 103L118 97Q118 95 116 95L81 95Q77 95 73 92Q70 88 70 84L70 75Q70 71 73 67Q77 64 81 64L116 64Q118 64 118 62L118 54Q118 52 116 52L81 52Q77 52 73 49Q70 45 70 41L70 31Q70 27 73 23Q77 20 81 20L175 20Q179 20 183 23Q186 27 186 31L186 41Q186 45 183 49Q179 52 175 52M35 16L48 18Q53 18 55 22Q58 26 57 30Q50 62 50 99Q50 136 57 168Q58 172 55 176Q53 180 48 180L35 182Q30 182 26 180Q22 177 21 172Q14 138 14 99Q14 60 21 26Q22 21 26 18Q30 16 35 16' },
    'ま': { shape: 'M78 155Q88 155 92 153Q95 151 96 143Q96 141 95 141Q87 139 82 139Q66 139 66 147Q66 155 78 155M134 29L169 29Q173 29 177 32Q180 36 180 40L180 50Q180 54 177 58Q173 61 169 61L134 61Q132 61 132 63L132 67Q132 69 134 69L161 69Q165 69 169 72Q172 76 172 80L172 89Q172 93 169 97Q165 100 161 100L134 100Q132 100 132 102L132 123Q132 124 134 125Q150 136 168 151Q171 155 171 159Q172 164 168 167L162 175Q158 178 154 178Q149 179 146 175Q138 168 130 162Q129 161 128 163Q123 176 111 181Q99 187 78 187Q55 187 43 177Q30 166 30 147Q30 129 42 118Q55 108 78 108Q87 108 94 109Q96 110 96 108L96 102Q96 100 94 100L39 100Q35 100 31 97Q28 93 28 89L28 80Q28 76 31 72Q35 69 39 69L94 69Q96 69 96 67L96 63Q96 61 94 61L31 61Q27 61 23 58Q20 54 20 50L20 40Q20 36 23 32Q27 29 31 29L94 29Q96 29 96 27L96 24Q96 20 99 16Q103 13 107 13L121 13Q125 13 129 16Q132 20 132 24L132 27Q132 29 134 29' },
    'み': { shape: 'M55 142Q63 142 68 112Q69 111 68 110Q68 110 67 110Q46 115 46 128Q46 133 49 137Q52 142 55 142M184 97Q188 99 190 103Q191 108 189 112L184 123Q182 127 177 128Q173 130 169 127Q168 127 166 126Q164 125 163 124Q162 124 162 125Q158 146 150 158Q142 169 126 180Q122 183 117 182Q112 180 110 176L104 166Q101 162 102 157Q104 153 108 150Q117 144 122 136Q126 128 128 113Q128 111 127 111Q119 109 108 108Q107 108 106 109Q103 127 99 140Q95 153 91 161Q87 168 82 173Q77 177 72 179Q66 180 59 180Q40 180 25 164Q10 148 10 128Q10 109 26 95Q42 81 72 76Q73 76 73 74Q74 66 75 52Q75 50 74 50L36 50Q32 50 28 47Q25 43 25 39L25 30Q25 25 28 22Q32 18 36 18L103 18Q108 18 111 22Q115 25 115 30L115 50Q115 52 114 61Q113 69 112 73Q112 75 113 75Q119 75 128 77Q129 77 129 77Q130 76 130 75Q130 67 130 46Q130 41 133 38Q137 34 141 34L154 34Q159 34 162 38Q166 41 166 46Q166 63 165 86Q165 88 167 88Q175 92 184 97' },
    'む': { shape: 'M42 123Q44 126 48 126Q52 126 54 123Q56 119 56 110Q56 101 54 98Q52 94 48 94Q44 94 42 98Q40 101 40 110Q40 119 42 123M140 101L153 98Q158 97 162 100Q166 102 167 107Q172 134 172 151Q172 166 167 173Q162 181 149 184Q136 188 110 188Q82 188 67 186Q53 184 48 181Q44 177 44 170Q44 165 47 159Q50 152 50 151Q50 150 50 150L50 150Q44 152 40 152Q25 152 17 142Q8 131 8 110Q8 89 16 78Q25 68 40 68Q46 68 54 70L54 70Q54 70 54 70L54 64Q54 62 52 62L26 62Q21 62 18 59Q14 55 14 51L14 41Q14 37 18 33Q21 30 26 30L52 30Q54 30 54 28L54 23Q54 19 58 15Q61 12 66 12L79 12Q83 12 87 15Q90 19 90 23L90 28Q90 30 92 30L107 30Q111 30 115 33Q118 37 118 41L118 51Q118 55 115 59Q111 62 107 62L92 62Q90 62 90 64L90 112Q90 128 86 142Q84 150 84 152Q84 155 88 155Q91 156 110 156Q127 156 131 154Q135 151 135 143Q135 138 131 114Q130 110 133 106Q136 102 140 101M187 52Q191 55 192 59Q193 64 190 68L184 76Q182 80 177 81Q173 82 169 80Q150 68 136 60Q132 57 131 53Q130 48 132 44L138 36Q141 32 145 31Q150 29 154 32Q168 40 187 52' },
    'め': { shape: 'M103 74Q104 73 102 73Q91 73 83 75Q81 76 82 78Q82 79 85 89Q88 98 90 103Q90 103 90 103Q91 103 91 103Q98 90 103 74M44 125Q44 146 54 146Q59 146 65 140Q66 139 66 138Q58 116 52 99Q52 98 52 98Q51 98 51 99Q44 110 44 125M151 47Q169 56 180 73Q190 90 190 111Q190 173 135 187Q131 188 126 185Q122 182 121 178L118 167Q117 163 119 159Q122 155 126 153Q140 149 147 139Q154 128 154 111Q154 93 139 83Q138 82 137 83Q120 131 96 156Q73 181 50 181Q32 181 21 166Q10 152 10 125Q10 105 18 88Q25 72 39 60Q40 58 40 57Q37 47 35 36Q34 31 36 27Q39 23 43 23L55 20Q59 19 64 22Q68 24 69 29Q69 30 70 34Q71 38 71 40Q72 41 73 41Q88 37 104 37Q107 37 114 37Q116 37 116 36Q117 33 118 28Q119 23 119 22Q120 17 124 15Q128 12 133 13L145 16Q150 16 152 21Q154 25 153 29Q151 38 150 45Q149 46 151 47' },
    'も': { shape: 'M184 122Q186 133 186 139Q186 164 170 176Q155 187 118 187Q82 187 68 175Q54 162 54 131Q54 120 54 114Q54 112 53 112L25 112Q21 112 17 109Q14 105 14 101L14 91Q14 87 17 83Q21 80 25 80L54 80Q56 80 56 78Q56 77 56 73Q56 69 56 67Q56 65 55 65L31 65Q27 65 23 62Q20 58 20 54L20 44Q20 40 23 36Q27 33 31 33L57 33Q59 33 59 31L59 24Q59 19 63 16Q67 13 71 13L87 14Q91 14 94 17Q97 21 97 25L97 31Q97 33 98 33L149 33Q153 33 157 36Q160 40 160 44L160 54Q160 58 157 62Q153 65 149 65L96 65Q94 65 94 67Q94 71 94 78Q94 80 95 80L133 80Q137 80 141 83Q144 87 144 91L144 101Q144 105 141 109Q137 112 133 112L94 112Q92 112 92 114Q92 120 92 131Q92 145 97 149Q101 153 118 153Q132 153 139 151Q146 150 148 147Q150 143 150 136Q150 134 149 130Q149 125 151 121Q153 117 158 116L171 114Q176 113 180 115Q183 118 184 122' },
    'や': { shape: 'M143 36Q166 36 179 50Q193 64 193 86Q193 112 178 127Q163 141 137 141Q131 141 124 141Q119 140 116 137Q113 133 113 128L114 117Q115 112 118 109Q122 106 127 107Q129 107 133 107Q143 107 149 102Q155 97 155 88Q155 70 137 70Q136 70 136 72Q137 73 137 76Q138 79 139 81Q140 85 137 89Q135 93 131 95L118 98Q114 100 110 97Q106 95 104 90Q104 88 101 82Q101 80 99 81Q99 81 94 82Q89 84 86 85Q84 86 85 88Q99 137 108 169Q109 174 106 178Q104 182 99 183L84 187Q80 188 76 185Q72 183 71 178Q59 135 49 101Q49 99 47 100Q44 101 37 104Q31 107 27 108Q22 110 18 108Q14 106 12 102L8 91Q6 87 8 82Q9 78 14 76Q37 67 38 67Q39 66 39 65Q37 60 35 52Q32 44 31 40Q29 36 31 32Q34 27 38 26L53 22Q57 20 61 22Q65 25 67 29Q69 36 74 52Q74 53 76 53Q82 50 90 48Q91 47 91 46Q89 41 86 31Q84 27 87 23Q89 19 93 17L107 13Q112 12 116 14Q120 17 122 21Q126 35 126 36Q126 38 128 38Q137 36 143 36' },
    'ゆ': { shape: 'M131 118Q151 113 151 92Q151 70 131 65Q130 65 130 67L130 116L130 117Q130 118 131 118M131 30Q159 34 174 49Q189 65 189 92Q189 120 173 135Q157 151 126 153Q125 153 124 155Q116 177 90 188Q85 189 81 188Q76 186 74 182L68 171Q66 167 67 163Q69 159 73 157Q80 153 83 150Q84 149 83 148Q73 144 63 137Q59 134 59 129Q58 124 61 120L68 112Q70 108 75 108Q80 107 83 110Q88 112 91 114Q91 114 92 114Q93 114 93 113L93 70Q93 69 92 69Q92 68 91 68Q72 76 60 95Q47 114 45 140Q45 145 41 148Q38 152 33 152L23 152Q18 152 15 148Q12 145 12 140L12 43Q12 38 15 35Q18 32 23 32L34 32Q39 32 42 35Q46 38 46 43L46 63Q46 64 46 64Q46 64 46 63Q63 41 91 33Q93 33 93 31L93 23Q93 18 96 15Q99 12 104 12L118 12Q123 12 126 15Q130 18 130 23L130 29Q130 30 131 30' },
    'よ': { shape: 'M86 139L86 133Q86 132 84 131Q81 131 74 131Q56 131 56 143Q56 149 60 152Q64 155 74 155Q81 155 83 152Q86 148 86 139M169 73L126 73Q124 73 124 75L124 109Q124 111 126 111Q144 120 175 145Q179 148 179 152Q180 157 176 160L169 170Q165 173 161 174Q156 174 152 171Q135 157 125 150Q124 149 123 151Q118 187 74 187Q48 187 34 175Q20 163 20 143Q20 123 34 111Q48 99 74 99Q77 99 84 99Q86 99 86 98L86 24Q86 20 89 16Q93 13 97 13L113 13Q117 13 121 16Q124 20 124 24L124 39Q124 41 126 41L169 41Q173 41 177 44Q180 48 180 52L180 62Q180 66 177 70Q173 73 169 73' },
    'ら': { shape: 'M117 74Q149 74 163 87Q177 99 177 124Q177 151 154 167Q131 182 89 182Q69 182 49 181Q45 180 42 177Q39 173 39 168L40 159Q40 154 44 151Q48 148 52 149Q74 150 89 150Q110 150 122 143Q134 136 134 124Q134 106 111 106Q95 106 65 122Q55 127 44 125L32 123Q28 122 25 118Q22 114 23 109Q26 91 29 70Q30 65 34 62Q38 59 42 59L57 60Q61 61 64 65Q67 68 67 73Q66 76 65 82Q64 88 64 91L64 91L64 91Q93 74 117 74M63 18Q105 22 142 22Q146 22 150 26Q153 29 153 34L153 43Q153 48 150 51Q146 54 142 54Q98 54 59 50Q55 49 52 46Q49 42 49 37L51 28Q51 23 55 20Q59 17 63 18' },
    'り': { shape: 'M115 20Q141 20 157 38Q173 56 173 88Q173 136 146 159Q120 182 62 184Q57 184 54 181Q50 177 50 173L49 161Q49 157 52 153Q55 150 60 150Q101 148 117 135Q133 121 133 88Q133 56 111 56Q94 56 81 70Q68 84 64 107Q64 111 60 115Q57 118 52 118L39 118Q34 118 31 115Q28 111 28 107L28 27Q28 23 31 19Q34 16 39 16L53 16Q58 16 61 19Q65 23 65 27L65 44L65 44Q86 20 115 20' },
    'る': { shape: 'M97 152Q99 148 99 145Q99 141 96 139Q92 137 84 137Q70 137 70 145Q70 154 95 154Q97 154 97 152M124 75Q149 75 164 88Q180 101 180 122Q180 151 158 167Q137 183 98 183Q36 183 36 145Q36 131 49 121Q63 111 86 111Q108 111 119 118Q130 126 130 141Q130 142 130 143Q129 144 129 145Q129 146 131 145Q141 138 141 124Q141 114 132 108Q123 102 106 102Q86 102 72 105Q58 107 40 115Q36 116 31 115Q27 113 25 109L22 103Q19 99 21 94Q22 90 26 87L96 48L96 48L41 48Q36 48 33 45Q30 41 30 37L30 28Q30 24 33 20Q36 17 41 17L152 17Q157 17 160 20Q164 24 164 28L164 38Q164 49 153 54L110 76L110 76Q118 75 124 75' },
    'れ': { shape: 'M185 138L190 146Q193 150 193 155Q192 160 188 163Q168 179 150 179Q133 179 125 168Q118 158 118 131Q118 120 121 108Q124 95 124 85Q124 71 119 71Q117 71 115 72Q113 74 106 80Q100 86 86 99Q85 101 85 102L85 176Q85 180 81 184Q78 187 73 187L60 187Q55 187 52 184Q49 180 49 176L49 137Q49 137 48 137Q48 136 47 137Q43 140 35 149Q31 152 27 152Q22 152 19 149L11 141Q7 138 7 133Q7 129 11 125Q27 109 47 89Q49 88 49 86L49 73Q49 71 47 71L20 71Q15 71 12 68Q9 64 9 60L9 50Q9 46 12 42Q15 39 20 39L47 39Q49 39 49 37L49 24Q49 20 52 16Q55 13 60 13L73 13Q78 13 81 16Q85 20 85 24L85 52Q85 53 85 53Q86 53 86 53Q102 39 109 36Q117 33 129 33Q146 33 154 43Q162 53 162 81Q162 91 159 104Q156 116 156 127Q156 141 161 141Q163 141 170 136Q173 133 178 134Q182 135 185 138' },
    'ろ': { shape: 'M122 78Q150 78 165 89Q180 101 180 121Q180 150 159 165Q138 181 99 181Q80 181 62 180Q57 180 54 176Q50 172 50 168L50 156Q50 152 53 149Q56 146 61 146Q78 147 96 147Q138 147 138 124Q138 114 130 110Q122 105 104 105Q77 105 40 121Q35 123 31 122Q27 120 25 116L22 110Q20 106 21 101Q22 97 26 94L96 50L96 50L45 50Q40 50 37 47Q34 43 34 39L34 30Q34 26 37 22Q40 19 45 19L150 19Q155 19 158 22Q162 26 162 30L162 41Q162 52 151 57L108 79L108 79Q116 78 122 78' },
    'わ': { shape: 'M132 33Q162 33 175 50Q188 66 188 107Q188 142 173 161Q157 179 130 179Q118 179 106 175Q101 173 99 169Q97 164 99 159L103 149Q104 144 108 142Q112 140 117 142Q125 144 130 144Q140 144 146 135Q151 127 151 107Q151 90 149 82Q147 73 143 71Q139 68 130 68Q123 68 112 74Q102 80 85 96Q84 97 84 98L84 176Q84 180 81 184Q77 187 73 187L62 187Q57 187 54 184Q50 180 50 176L50 133Q50 133 50 132Q49 132 49 133Q48 134 44 138Q41 141 40 143Q37 146 32 146Q27 147 24 143L16 136Q12 132 12 128Q12 123 15 119Q32 100 49 83Q50 82 50 80L50 71Q50 69 49 69L26 69Q21 69 18 66Q14 62 14 58L14 50Q14 46 18 42Q21 39 26 39L49 39Q50 39 50 37L50 24Q50 20 54 16Q57 13 62 13L73 13Q77 13 81 16Q84 20 84 24L84 50Q84 50 85 51Q85 51 86 51Q110 33 132 33' },
    'を': { shape: 'M103 31L169 31Q173 31 177 35Q180 38 180 43L180 50Q180 54 177 58Q173 61 169 61L90 61Q88 61 87 63L84 69L84 69L84 69L84 69Q92 67 98 67Q127 67 138 88Q139 90 141 89Q150 88 167 85Q171 85 175 88Q179 91 179 95L180 104Q180 109 177 112Q174 116 170 116Q161 118 149 120Q147 120 147 122Q147 125 148 132Q148 136 145 140Q141 143 137 143L121 143Q117 143 113 140Q110 137 110 132Q110 130 108 131Q90 139 90 145Q90 151 97 154Q104 156 124 156Q136 156 164 153Q168 152 172 155Q176 158 176 162L177 172Q177 177 174 180Q171 184 167 185Q144 187 124 187Q86 187 69 178Q52 168 52 149Q52 135 64 122Q76 110 100 101Q101 100 101 100Q101 99 100 99Q96 95 88 95Q79 95 72 100Q65 106 53 122Q50 126 45 127Q40 128 36 126L26 121Q22 119 21 114Q20 110 22 106Q38 83 48 63Q48 62 48 62Q48 61 47 61L31 61Q27 61 23 58Q20 54 20 50L20 43Q20 38 23 35Q27 31 31 31L59 31Q61 31 62 29Q62 29 63 26Q64 23 64 22Q66 17 70 15Q74 12 79 13L95 15Q99 16 101 20Q104 24 102 28L102 30Q101 31 103 31' },
    'ん': { shape: 'M167 112L178 115Q182 116 185 121Q187 125 186 129Q176 161 166 173Q155 184 138 184Q119 184 109 174Q99 163 95 138Q94 127 92 124Q90 120 88 120Q81 120 72 133Q63 145 49 178Q47 182 43 184Q38 186 34 184L21 180Q17 179 15 174Q13 170 15 166Q45 85 70 23Q72 18 77 16Q81 14 86 15L99 19Q103 20 105 24Q107 29 105 33Q85 84 85 86L85 86L85 86Q95 82 101 82Q114 82 121 92Q128 101 131 126Q132 138 134 142Q136 146 139 146Q145 146 153 120Q154 116 158 113Q162 111 167 112' },
    'ア': { shape: 'M28 22L172 22Q176 22 180 25Q183 29 183 33L183 43Q183 56 179 65Q166 93 140 114Q137 117 132 117Q127 116 124 112L114 101Q111 98 112 93Q113 89 116 86Q134 71 141 57Q141 56 141 55Q141 55 140 55L28 55Q24 55 20 51Q17 48 17 43L17 33Q17 29 20 25Q24 22 28 22M73 68L89 68Q93 68 97 71Q100 74 100 79Q99 121 90 141Q80 162 56 176Q52 179 47 178Q42 177 39 173L32 161Q29 157 30 153Q31 148 35 146Q50 136 56 123Q61 109 62 79Q62 74 65 71Q69 68 73 68', word: ["c","a","r"], hint: "Look for a capital A with one leg cut short.",
        art: '<path class="t" d="M42 176L98 30L140 138M68 110H130"/><path class="d" d="M143 146L154 178"/>' },
    'イ': { shape: 'M172 24L180 34Q183 38 183 42Q182 47 179 50Q158 68 133 81Q131 82 131 84L131 168Q131 173 128 176Q125 180 120 180L102 180Q97 180 94 176Q90 173 90 168L90 102Q90 102 90 101Q89 101 89 101Q60 112 33 117Q28 118 24 115Q20 112 19 107L17 95Q17 90 19 87Q22 83 27 82Q62 75 96 60Q130 45 156 23Q159 20 164 20Q169 21 172 24', word: ["","ea","gle"], hint: "An eagle sits up straight on a branch and opens its wing.",
        art: '<path d="M58 184H164"/><path class="y" d="M92 92Q84 140 96 172L110 186L124 172Q136 130 130 84z"/><path class="y" d="M18 104Q60 50 120 54Q160 40 184 18Q188 66 132 94Q70 112 18 104z"/><path d="M40 102Q74 84 104 82M64 104Q92 94 118 92"/><ellipse class="w" cx="112" cy="52" rx="23" ry="23"/><ellipse class="f" cx="118" cy="48" rx="5" ry="5"/><path class="r" d="M132 46L154 56L132 64z"/><path d="M102 182v8M118 182v8"/>' },
    'ウ': { shape: 'M120 42L169 42Q173 42 177 46Q180 49 180 54L180 84Q180 176 71 186Q66 186 63 183Q59 180 58 175L57 164Q56 159 59 156Q62 152 66 152Q107 148 125 132Q142 116 142 84L142 77Q142 75 140 75L59 75Q57 75 57 77L57 103Q57 108 54 111Q50 114 46 114L31 114Q27 114 23 111Q20 108 20 103L20 54Q20 49 23 46Q27 42 31 42L78 42Q80 42 80 41L80 26Q80 21 83 18Q87 14 91 14L107 14Q111 14 115 18Q118 21 118 26L118 41Q118 42 120 42', word: ["","U","NO"], hint: "Another U on its side with a hat, like う but with straight lines.",
        art: '<path class="t" d="M38 100V60H162C164 122 128 158 78 166"/><path class="b" d="M62 36Q62 -6 100 -4Q138 -6 138 36z"/><path class="b" d="M34 34H166Q176 44 164 50H36Q24 44 34 34z"/><path class="r" d="M62 22H138V34H62z"/>' },
    'エ': { shape: 'M122 140L169 140Q173 140 177 143Q180 147 180 151L180 163Q180 167 177 171Q173 174 169 174L31 174Q27 174 23 171Q20 167 20 163L20 151Q20 147 23 143Q27 140 31 140L78 140Q80 140 80 138L80 62Q80 60 78 60L37 60Q33 60 29 57Q26 53 26 49L26 37Q26 33 29 29Q33 26 37 26L163 26Q167 26 171 29Q174 33 174 37L174 49Q174 53 171 57Q167 60 163 60L122 60Q120 60 120 62L120 138Q120 140 122 140', word: ["","e","levator"], hint: "The elevator doors are closed. You see the line between them.",
        art: '<path class="w" d="M26 60H174V140H26z"/><path class="b" d="M34 62H92V138H34zM108 62H166V138H108z"/><path d="M100 60V140M22 44H174M22 156H178"/><path class="r" d="M78 50L90 34L102 50zM108 34H132L120 50z"/>' },
    'オ': { shape: 'M150 43L173 43Q177 43 181 46Q184 50 184 54L184 65Q184 69 181 73Q177 76 173 76L150 76Q148 76 148 78L148 145Q148 155 148 161Q147 167 146 172Q144 177 142 179Q140 181 135 183Q129 184 124 185Q118 185 108 185Q102 185 86 184Q82 184 78 180Q75 176 76 172L76 161Q77 157 80 154Q84 151 88 151Q99 152 104 152Q109 152 110 151Q111 150 111 145L111 111Q111 110 111 110Q110 110 110 110Q76 138 42 159Q38 162 33 160Q29 159 26 155L21 145Q18 141 20 136Q21 132 25 129Q62 107 97 77Q97 77 97 76Q97 76 97 76L27 76Q23 76 19 73Q16 69 16 65L16 54Q16 50 19 46Q23 43 27 43L109 43Q111 43 111 41L111 26Q111 22 114 18Q118 15 122 15L137 15Q141 15 145 18Q148 22 148 26L148 41Q148 43 150 43', word: ["","o","pera"], hint: "An opera singer stretches out both arms and sings.",
        art: '<path class="r" d="M112 62H148L160 176H84L112 112L40 152L30 136L106 78z"/><path class="o" d="M22 50H112V70H22Q14 60 22 50zM146 50H176Q186 60 176 70H146z"/><ellipse class="w" cx="130" cy="30" rx="24" ry="24"/><ellipse class="f" cx="122" cy="26" rx="3.5" ry="3.5"/><ellipse class="f" cx="138" cy="26" rx="3.5" ry="3.5"/><ellipse class="r" cx="130" cy="40" rx="7" ry="9"/><path d="M108 20Q128 -6 152 20M52 36V8L70 4V30"/><ellipse class="f" cx="46" cy="36" rx="7" ry="5"/><ellipse class="f" cx="64" cy="30" rx="7" ry="5"/>' },
    'カ': { shape: 'M106 44L167 44Q171 44 175 47Q178 51 178 55L178 74Q178 104 177 124Q175 143 173 155Q170 168 165 174Q160 180 154 182Q149 184 139 184Q129 184 106 182Q102 182 99 178Q96 174 96 170L97 158Q97 154 101 151Q105 148 109 148Q121 149 127 149Q131 149 133 146Q135 142 137 130Q138 118 138 93L138 80Q138 78 136 78L104 78Q102 78 102 80Q97 116 85 139Q74 162 53 181Q49 184 44 184Q40 183 36 180L28 170Q24 167 25 162Q25 158 29 155Q44 141 53 124Q61 107 65 80Q65 78 63 78L33 78Q29 78 25 75Q22 71 22 67L22 55Q22 51 25 47Q29 44 33 44L66 44Q68 44 68 42Q68 33 68 27Q68 23 71 19Q75 16 79 16L94 16Q98 16 102 19Q105 23 105 28Q105 33 105 42Q105 44 106 44', hint: "This is か without its small extra line.",
        art: '<path class="d" d="M182 24L198 62"/><path class="t" d="M88 20C86 120 64 158 38 178M28 62H160C158 130 152 176 106 166"/>' },
    'キ': { shape: 'M123 109L172 107Q177 107 180 110Q184 114 184 118L184 130Q184 134 181 138Q178 141 173 141L126 143Q124 143 124 145L127 174Q127 178 124 182Q121 185 117 186L99 187Q95 188 91 184Q87 181 87 177L84 146Q84 145 82 145L28 147Q23 147 20 143Q16 140 16 136L16 124Q16 120 19 116Q22 113 27 113L79 111Q81 111 81 109L78 80Q78 79 76 79L36 80Q31 80 28 77Q24 74 24 69L24 58Q24 53 27 50Q30 46 35 46L73 45Q75 45 75 43L73 26Q73 22 76 18Q79 15 83 14L101 13Q105 12 109 15Q113 19 113 23L115 42Q115 43 117 43L164 42Q169 42 172 45Q176 48 176 53L176 64Q176 69 173 72Q170 76 165 76L120 77Q118 77 118 79L121 108Q121 109 123 109', word: ["","key",""], hint: "A key with two big teeth on each side.",
        art: '<path class="y" d="M90 52H116L122 180Q112 192 100 182z"/><path class="y" d="M26 50L92 48V74L26 76zM112 48L182 46V70L114 74zM20 120L96 114V138L20 144zM118 114L188 112V136L120 138z"/><ellipse class="y" cx="103" cy="28" rx="27" ry="25"/><ellipse class="o" cx="103" cy="27" rx="11" ry="10"/>' },
    'ク': { shape: 'M95 33L167 33Q172 33 175 37Q179 40 179 45Q178 112 148 144Q118 177 54 184Q49 185 45 182Q42 179 41 174L39 162Q38 158 41 154Q43 150 48 150Q92 144 112 126Q133 108 137 69Q138 67 136 67L84 67Q83 67 82 69Q71 93 52 114Q48 118 44 118Q39 118 35 115L25 107Q22 104 21 99Q21 94 24 91Q48 62 57 26Q58 22 61 19Q65 16 70 16L84 17Q89 17 92 20Q95 24 94 28Q94 29 94 30Q94 31 94 31Q93 33 95 33', word: ["","coo","k"], hint: "A cook in a tall hat, seen from the side.",
        art: '<path class="w" d="M62 62L54 96L36 108L58 120Q60 166 104 156Q160 130 160 62z"/><path class="o" d="M56 60Q30 50 42 26Q54 6 80 16Q100 -8 126 12Q160 2 172 28Q182 52 162 62z"/><path d="M58 50H164M84 34V46M112 30V46M138 34V46"/><ellipse class="f" cx="82" cy="86" rx="5" ry="5"/><path d="M72 128q14 8 26 -2"/><path class="r" d="M62 156Q96 172 138 134L150 156Q110 190 58 182z"/>' },
    'ケ': { shape: 'M79 42L174 42Q179 42 182 45Q186 48 186 53L186 64Q186 69 182 72Q179 76 174 76L147 76Q146 76 146 77Q145 124 127 149Q109 174 71 183Q66 184 62 182Q58 179 56 175L52 163Q51 159 53 155Q55 151 60 150Q85 144 96 128Q106 111 107 77Q107 76 105 76L68 76Q67 76 66 77Q59 94 47 110Q44 114 39 114Q34 115 30 113L19 106Q15 103 15 99Q14 94 16 90Q35 62 42 27Q43 22 47 19Q50 16 55 16L69 17Q74 17 77 21Q80 24 79 29Q78 36 77 40Q77 42 79 42', word: ["","K",""], hint: "The letter K has fallen over to one side.",
        art: '<path class="t" d="M66 24L34 104M50 62H182M104 62C134 90 122 150 70 170"/>' },
    'コ': { shape: 'M37 26L163 26Q167 26 171 29Q174 33 174 37L174 163Q174 167 171 171Q167 174 163 174L37 174Q33 174 29 171Q26 167 26 163L26 151Q26 147 29 143Q33 140 37 140L134 140Q136 140 136 138L136 62Q136 60 134 60L37 60Q33 60 29 57Q26 53 26 49L26 37Q26 33 29 29Q33 26 37 26', word: ["","co","rners"], hint: "A shape with two corners.",
        art: '<path class="t" d="M36 43H156V157H36"/><path d="M128 43V71H156M128 157V129H156"/><ellipse class="r" cx="156" cy="43" rx="10" ry="10"/><ellipse class="r" cx="156" cy="157" rx="10" ry="10"/>' },
    'サ': { shape: 'M160 48L177 48Q181 48 185 51Q188 54 188 59L188 70Q188 75 185 78Q181 82 177 82L160 82Q158 82 158 83L158 92Q158 135 137 157Q116 179 67 184Q62 185 59 182Q55 179 54 175L51 163Q50 158 53 155Q55 151 60 150Q78 148 89 144Q100 141 107 133Q114 126 116 117Q119 107 119 92L119 83Q119 82 117 82L81 82Q79 82 79 83L79 106Q79 111 76 114Q72 118 68 118L53 118Q49 118 45 114Q42 111 42 106L42 83Q42 82 40 82L23 82Q19 82 15 78Q12 75 12 70L12 59Q12 54 15 51Q19 48 23 48L40 48Q42 48 42 46L42 27Q42 22 45 19Q49 16 53 16L68 16Q72 16 76 19Q79 22 79 27L79 46Q79 48 81 48L117 48Q119 48 119 46L119 27Q119 22 122 19Q126 16 130 16L147 16Q151 16 155 19Q158 22 158 27L158 46Q158 48 160 48', hint: "Two fish on a stick. Fish is さかな in Japanese.",
        art: '<path class="k" d="M2 67H196"/><path d="M196 60L212 67L196 74z"/><path class="b" d="M62 18Q88 50 64 100L78 120H46L58 100Q36 50 62 18z"/><path class="b" d="M138 14Q172 60 140 128L142 158L108 150L128 124Q106 60 138 14z"/><ellipse class="f" cx="62" cy="42" rx="5" ry="5"/><ellipse class="f" cx="139" cy="40" rx="5" ry="5"/><path d="M50 66q12 8 24 0M50 80q12 8 22 0M124 70q14 8 28 0M124 90q14 8 26 0M58 176q24 -6 44 -18"/>' },
    'シ': { shape: 'M160 46L174 48Q178 49 181 53Q184 56 183 61Q170 120 137 147Q105 175 40 183Q35 183 32 180Q28 177 27 173L25 159Q24 155 27 151Q30 147 34 147Q87 141 112 121Q137 101 147 55Q148 50 152 48Q156 45 160 46M71 106Q44 101 26 98Q22 97 19 93Q16 89 17 85L20 75Q21 70 25 68Q29 65 33 66Q51 69 78 74Q83 75 85 79Q88 83 87 88L84 98Q83 102 79 105Q76 107 71 106M43 18Q61 21 89 26Q93 27 96 31Q99 35 98 40L95 51Q94 55 90 58Q86 60 82 59Q67 56 36 51Q32 50 29 46Q26 42 27 38L30 27Q31 22 34 19Q38 17 43 18', word: ["","she",""], hint: "She smiles, with both eyes on one side of her face.",
        art: '<ellipse class="y" cx="100" cy="102" rx="97" ry="92"/><ellipse class="f" cx="66" cy="42" rx="26" ry="10" transform="rotate(10 66 42)"/><ellipse class="f" cx="52" cy="88" rx="26" ry="10" transform="rotate(10 52 88)"/><path class="t" d="M46 160C110 152 150 118 166 66"/><path d="M152 58q16 -2 24 10"/>' },
    'ス': { shape: 'M134 110Q154 127 176 148Q179 151 180 156Q180 160 176 164L166 174Q163 177 158 177Q154 177 150 174Q130 155 108 136Q107 135 106 136Q77 161 44 177Q39 179 35 178Q30 176 28 172L22 161Q20 157 21 152Q23 148 27 146Q89 114 122 58Q123 58 123 57Q122 57 122 57L46 57Q41 57 38 53Q34 50 34 45L34 33Q34 29 38 25Q41 22 46 22L155 22Q160 22 163 25Q166 29 166 33L166 45Q166 57 161 67Q149 89 133 107Q132 108 134 110', word: ["","su","perhero"], hint: "A superhero’s suit, ready to fly.",
        art: '<path class="r" d="M66 38L138 40L152 58Q110 150 32 176Q24 166 30 152Q72 124 66 38z"/><path class="b" d="M42 30H158L166 56L134 62L128 98L176 158L156 176L112 128L72 172L52 156L92 104L86 62L38 52z"/><path class="y" d="M110 54L116 68L130 69L119 78L123 92L110 84L97 92L101 78L90 69L104 68z"/>' },
    'セ': { shape: 'M187 46L189 59Q191 71 185 80Q170 105 148 126Q145 130 140 130Q135 129 132 126L122 116Q119 113 119 108Q119 104 122 100Q134 89 143 78Q144 77 142 77L91 85Q90 85 90 87L90 125Q90 142 93 145Q96 149 112 149Q142 149 170 146Q175 145 179 148Q182 151 182 155L183 167Q184 171 181 175Q177 179 173 179Q138 183 102 183Q73 183 63 172Q52 162 52 133L52 92Q52 92 51 91Q51 90 50 91L25 94Q20 95 17 92Q13 89 12 85L10 72Q10 68 13 64Q15 60 20 59L50 55Q52 55 52 53L52 28Q52 24 55 20Q59 17 63 17L78 17Q83 17 86 20Q90 24 90 28L90 47Q90 49 91 49L175 37Q179 36 183 39Q187 42 187 46', hint: "This is せ without its second line down.",
        art: '<path class="d" d="M146 8V34"/><path class="t" d="M28 84L170 58Q160 92 138 116M72 30V142Q72 166 100 166H168"/>' },
    'ソ': { shape: 'M155 21L170 22Q175 23 178 26Q182 29 182 34Q180 83 168 112Q155 142 130 158Q105 174 62 179Q57 179 53 176Q49 173 49 169L46 156Q45 152 48 148Q51 144 55 143Q88 139 106 127Q125 116 134 93Q143 71 144 32Q144 28 147 24Q151 21 155 21M72 98L57 104Q53 105 49 104Q44 102 42 97Q31 72 20 47Q18 43 19 38Q21 34 25 32L39 26Q44 24 48 26Q53 28 55 32Q66 57 78 83Q80 87 78 92Q77 96 72 98', word: ["","sew",""], hint: "One needle and a long thread. Time to sew.",
        art: '<path class="o" d="M34 28L46 30L76 102z"/><ellipse class="f" cx="43" cy="42" rx="3" ry="6" transform="rotate(-22 43 42)"/><path class="t" d="M170 30C172 110 134 158 62 168"/><path class="b" d="M152 8H188V16H182V36H188V44H152V36H158V16H152z"/><path d="M76 102q-4 30 -14 66"/>' },
    'タ': { shape: 'M93 31L168 31Q173 31 176 35Q180 38 180 43Q179 112 150 145Q120 179 55 186Q50 187 46 184Q43 181 42 176L40 164Q39 160 42 156Q44 152 49 152Q90 146 109 131Q110 131 109 130Q92 121 79 115Q75 113 73 109Q72 104 74 100L81 87Q83 83 88 81Q93 80 97 82Q116 91 130 98Q132 99 133 97Q137 84 138 67Q138 65 137 65L82 65Q81 65 80 67Q69 90 50 112Q46 116 42 116Q37 116 33 113L24 105Q21 102 20 97Q20 92 23 89Q47 60 56 24Q57 20 60 17Q64 14 69 14L82 15Q87 15 90 18Q93 22 92 26Q92 27 92 28Q92 29 92 29Q91 31 93 31', hint: "A kite in the wind. Kite is たこ in Japanese.",
        art: '<path class="r" d="M100 12L176 62L122 140L48 90z"/><path d="M100 12L122 140M48 90L176 62"/><path class="y" d="M100 12L110 76L48 90z"/><path d="M122 140C124 168 84 154 78 172S44 176 40 192"/><path class="b" d="M84 156l18 -6l-4 18zM50 172l16 10l-18 8z"/>' },
    'チ': { shape: 'M128 84L177 84Q181 84 185 88Q188 91 188 96L188 107Q188 112 185 115Q181 118 177 118L126 118Q124 118 124 120Q120 148 105 163Q90 178 61 184Q56 185 52 183Q48 180 46 176L43 164Q41 160 43 156Q46 152 50 151Q66 147 74 140Q82 133 85 120Q85 118 83 118L23 118Q19 118 15 115Q12 112 12 107L12 96Q12 91 15 88Q19 84 23 84L85 84Q87 84 87 83L87 63Q87 61 85 61Q66 62 45 62Q41 62 37 59Q34 56 34 51L34 40Q34 35 37 32Q41 28 45 28Q84 28 108 25Q132 22 151 16Q156 15 160 17Q164 19 166 23L169 35Q171 39 169 44Q167 48 162 49Q145 55 128 58Q126 58 126 60L126 83Q126 84 128 84', word: ["","chee","r"], hint: "A cheerleader holds out two pom-poms.",
        art: '<path class="o" d="M20 92H180V108H20z"/><path class="b" d="M84 92H120L134 146H68z"/><path class="o" d="M84 146L60 182L42 172L66 146z"/><ellipse class="w" cx="102" cy="56" rx="24" ry="24"/><ellipse class="f" cx="94" cy="54" rx="3.5" ry="3.5"/><ellipse class="f" cx="110" cy="54" rx="3.5" ry="3.5"/><path d="M94 64q8 8 16 0"/><path class="y" d="M76 54Q74 26 102 26Q140 20 156 32Q140 44 126 46Q104 34 76 54z"/><ellipse class="r" cx="20" cy="100" rx="18" ry="18"/><ellipse class="r" cx="182" cy="100" rx="18" ry="18"/><path d="M10 94l10 6l10 -8M172 94l10 6l10 -8M20 100v12M182 100v12"/>' },
    'ツ': { shape: 'M158 21L173 22Q178 23 181 26Q184 29 184 34Q183 71 176 96Q169 121 154 139Q139 156 117 165Q95 175 64 179Q59 179 55 176Q51 173 50 169L47 156Q47 152 49 148Q52 144 57 143Q82 140 98 133Q114 126 125 113Q136 100 141 80Q145 61 146 32Q146 27 150 24Q153 21 158 21M63 82Q65 86 62 90Q60 94 55 95L41 98Q37 99 33 97Q29 94 28 90Q21 61 16 45Q15 40 17 36Q20 32 24 31L37 28Q42 27 46 30Q50 32 51 37Q57 58 63 82M77 25L91 22Q96 21 100 24Q104 26 105 31Q112 55 117 77Q119 81 116 85Q114 89 109 90L95 93Q91 94 87 92Q83 89 81 85Q79 75 69 39Q68 34 70 30Q73 26 77 25', hint: "Two needles and one long thread. ソ has only one needle.",
        art: '<path class="o" d="M28 32L40 30L56 98z"/><ellipse class="f" cx="36" cy="44" rx="3" ry="6" transform="rotate(-14 36 44)"/><path class="o" d="M82 26L94 24L110 92z"/><ellipse class="f" cx="90" cy="38" rx="3" ry="6" transform="rotate(-14 90 38)"/><path class="t" d="M172 28C174 108 136 156 54 166"/>' },
    'テ': { shape: 'M47 18L153 18Q157 18 161 21Q164 25 164 29L164 41Q164 45 161 49Q157 52 153 52L47 52Q43 52 39 49Q36 45 36 41L36 29Q36 25 39 21Q43 18 47 18M23 72L177 72Q181 72 185 75Q188 79 188 83L188 95Q188 99 185 103Q181 106 177 106L128 106Q126 106 126 108Q125 167 61 182Q56 183 52 180Q48 178 47 173L42 161Q41 157 43 153Q46 149 50 148Q69 143 77 133Q86 124 86 108Q86 106 84 106L23 106Q19 106 15 103Q12 99 12 95L12 83Q12 79 15 75Q19 72 23 72', word: ["","te","lephone"], hint: "A telephone pole with its wires.",
        art: '<path class="y" d="M90 20H116V104C116 150 92 172 56 180L48 162C80 150 90 138 90 104z"/><path class="y" d="M38 24H164V44H38zM16 80H184V100H16z"/><path d="M-4 8Q30 30 52 18M148 18Q176 30 206 8M-4 64Q16 84 34 74M166 74Q184 84 206 64"/><path class="b" d="M46 14h12v10h-12zM142 14h12v10h-12zM28 70h12v10h-12zM160 70h12v10h-12z"/>' },
    'ト': { shape: 'M164 98Q168 100 170 104Q172 108 171 113L166 127Q165 132 160 134Q156 136 152 134Q111 120 70 109Q69 109 69 110Q68 110 68 111L68 173Q68 177 65 181Q62 184 57 184L40 184Q35 184 32 181Q28 177 28 173L28 27Q28 23 32 19Q35 16 40 16L57 16Q62 16 65 19Q68 23 68 27L68 68Q68 70 70 70Q120 83 164 98', word: ["","to","tem"], hint: "A totem pole with one wing.",
        art: '<path class="y" d="M26 18H70V182H26z"/><path class="r" d="M70 70L170 100L156 134L70 108z"/><path d="M96 78L90 114M122 86L114 122M146 93L138 129M26 72H70M26 128H70"/><ellipse class="f" cx="39" cy="40" rx="4.5" ry="4.5"/><ellipse class="f" cx="57" cy="40" rx="4.5" ry="4.5"/><path d="M38 56h20M39 114q9 -10 18 0"/><ellipse class="f" cx="39" cy="92" rx="4.5" ry="4.5"/><ellipse class="f" cx="57" cy="92" rx="4.5" ry="4.5"/><ellipse class="f" cx="39" cy="146" rx="4.5" ry="4.5"/><ellipse class="f" cx="57" cy="146" rx="4.5" ry="4.5"/><path class="o" d="M38 160H58L48 172z"/>' },
    'ナ': { shape: 'M128 50L175 50Q179 50 183 53Q186 57 186 61L186 75Q186 79 183 83Q179 86 175 86L128 86Q126 86 126 88L126 90Q126 129 108 152Q89 175 52 184Q47 185 43 182Q39 180 38 175L33 162Q32 157 34 153Q37 150 41 149Q65 143 76 129Q86 116 86 90L86 88Q86 86 84 86L25 86Q21 86 17 83Q14 79 14 75L14 61Q14 57 17 53Q21 50 25 50L84 50Q86 50 86 48L86 27Q86 23 89 19Q93 16 97 16L115 16Q119 16 123 19Q126 23 126 27L126 48Q126 50 128 50', word: ["","na","rwhal"], hint: "A narwhal swims up with its long horn in front.",
        art: '<path class="o" d="M98 50L106 -2L114 50z"/><path d="M101 30l10 -4M100 42l12 -5"/><path class="b" d="M88 62L26 54Q12 66 24 84L86 86zM124 62L176 54Q194 66 180 84L124 86z"/><path class="b" d="M84 62Q106 32 128 62Q134 120 78 164L82 188L58 174L34 180L44 154Q88 122 84 62z"/><ellipse class="f" cx="95" cy="66" rx="4" ry="4"/><ellipse class="f" cx="117" cy="66" rx="4" ry="4"/><path d="M100 80q6 6 12 0"/>' },
    'ニ': { shape: 'M43 26L157 26Q161 26 165 29Q168 33 168 37L168 52Q168 56 165 60Q161 63 157 63L43 63Q39 63 35 60Q32 56 32 52L32 37Q32 33 35 29Q39 26 43 26M29 137L171 137Q175 137 179 140Q182 144 182 148L182 163Q182 167 179 171Q175 174 171 174L29 174Q25 174 21 171Q18 167 18 163L18 148Q18 144 21 140Q25 137 29 137', word: ["","nee","dles"], hint: "Two needles lie next to each other.",
        art: '<path class="o" d="M34 44Q36 34 50 36L172 45L50 54Q36 54 34 44z"/><ellipse class="f" cx="52" cy="45" rx="9" ry="3"/><path class="o" d="M20 156Q22 145 38 147L186 156L38 165Q22 166 20 156z"/><ellipse class="f" cx="40" cy="156" rx="10" ry="3"/><path class="t" d="M43 45C0 60 -6 110 30 156"/>' },
    'ヌ': { shape: 'M174 142Q177 145 178 149Q178 154 175 158L166 169Q163 173 158 173Q154 174 150 171Q144 166 131 156Q119 147 113 142Q112 141 110 142Q83 163 44 179Q40 181 35 179Q31 178 29 173L23 161Q21 157 23 153Q25 148 29 147Q57 135 79 119Q81 118 79 117Q76 115 72 111Q68 108 64 105Q61 103 58 100Q54 98 53 93Q53 89 56 85L65 73Q68 69 72 68Q77 68 81 71L108 91Q109 92 110 91Q125 74 133 55Q134 54 132 54L45 54Q40 54 37 50Q34 47 34 42L34 31Q34 27 37 23Q40 20 45 20L163 20Q168 20 171 23Q175 27 175 31L175 42Q175 55 171 65Q159 93 141 114Q140 115 141 116Q167 137 174 142', word: ["","noo","dles"], hint: "Chopsticks pick up some noodles.",
        art: '<path class="y" d="M44 30H168Q158 120 38 172L30 158Q118 116 134 50H44z"/><path d="M52 40H152Q136 120 34 166M110 32q10 8 24 4"/><path class="r" d="M50 74L60 66L182 158L174 168zM66 60L76 54L190 140L184 150z"/>' },
    'ネ': { shape: 'M181 129Q185 132 185 136Q186 141 183 145L174 155Q171 159 166 160Q161 160 157 157Q137 140 123 130Q122 129 122 130Q121 130 121 130L121 177Q121 181 118 185Q114 188 110 188L93 188Q88 188 85 185Q81 181 81 177L81 145Q81 143 80 144Q56 152 32 158Q28 159 24 156Q20 154 18 149L15 136Q14 132 16 128Q19 124 23 123Q56 115 84 102Q112 89 131 73Q131 73 131 72Q131 72 130 72L38 72Q33 72 30 69Q26 65 26 61L26 49Q26 45 30 41Q33 38 38 38L79 38Q81 38 81 36L81 23Q81 19 85 15Q88 12 93 12L110 12Q114 12 118 15Q121 19 121 23L121 36Q121 38 123 38L169 38Q173 38 177 41Q180 45 180 49L180 61Q180 73 174 81Q165 93 152 104Q151 105 152 106Q171 120 181 129', word: ["","nei","gh"], hint: "A horse jumps over a fence and neighs.",
        art: '<path class="o" d="M92 112H106V186H92zM22 134H178V146H22zM22 160H178V172H22zM26 120H38V186H26zM160 120H172V186H160z"/><path class="y" d="M36 92Q44 60 84 56Q112 52 126 30L128 12L140 20L168 42Q172 54 158 56L144 52Q136 84 116 94L146 110L138 122L100 104L62 104L38 130L26 122z"/><ellipse class="f" cx="143" cy="34" rx="3.5" ry="3.5"/><path d="M118 42Q104 30 120 14M38 84Q14 88 12 110"/>' },
    'ノ': { shape: 'M143 20L163 22Q168 22 170 26Q173 29 173 34Q165 97 136 131Q107 164 48 180Q43 181 39 179Q35 177 33 172L28 156Q26 152 28 148Q31 144 35 143Q81 130 103 105Q125 80 131 30Q131 25 135 22Q139 19 143 20', word: ["","no","se"], hint: "What a long nose!",
        art: '<ellipse class="w" cx="162" cy="32" rx="34" ry="34"/><path class="y" d="M146 34C142 86 104 132 36 142Q20 152 30 172Q36 182 50 178C132 166 176 112 178 40z"/><ellipse class="f" cx="150" cy="20" rx="4.5" ry="4.5"/><ellipse class="f" cx="174" cy="20" rx="4.5" ry="4.5"/><ellipse class="f" cx="46" cy="164" rx="7" ry="5" transform="rotate(-10 46 164)"/><path d="M142 8l14 2M168 8l14 -3"/>' },
    'ハ': { shape: 'M152 31Q174 93 190 159Q191 164 188 168Q186 172 181 173L162 176Q158 177 154 175Q150 172 149 167Q135 104 115 42Q113 38 115 34Q118 30 122 28L137 24Q142 22 146 25Q150 27 152 31M56 25L73 26Q78 26 81 30Q84 33 84 38Q80 108 49 169Q46 173 42 174Q37 176 33 174L17 166Q12 164 11 160Q9 156 12 152Q39 98 44 36Q44 31 47 28Q51 25 56 25', hint: "A wide straw hat, the kind worn in rice fields.",
        art: '<path class="y" d="M100 18L196 156Q100 192 4 156z"/><path d="M100 18L52 170M100 18L148 170M100 18V176M52 88Q100 104 148 88M28 124Q100 146 172 124"/>' },
    'ヒ': { shape: 'M171 51L174 63Q176 68 173 72Q171 76 167 77Q118 92 66 101Q64 101 64 103L64 131Q64 139 67 142Q70 145 78 145Q118 145 159 143Q164 142 167 146Q171 149 171 153L171 166Q171 170 168 174Q165 177 160 178Q117 180 75 180Q48 180 37 169Q25 158 25 130L25 31Q25 27 29 23Q32 20 37 20L53 20Q58 20 61 23Q64 27 64 31L64 63Q64 65 66 65Q114 56 157 43Q161 42 165 44Q169 46 171 51', word: ["","he",""], hint: "He has a huge grin on his face.",
        art: '<ellipse class="y" cx="104" cy="102" rx="92" ry="90"/><path class="o" d="M44 92Q50 152 96 160H176Q166 176 120 180Q40 176 44 92z"/><path d="M86 158v18M112 161v18M138 161v15"/><ellipse class="f" cx="74" cy="58" rx="6" ry="6"/><ellipse class="f" cx="138" cy="50" rx="6" ry="6"/><path class="t" d="M50 42V104M56 88L156 62"/>' },
    'フ': { shape: 'M32 23L168 23Q172 23 176 26Q179 29 179 34Q178 101 147 136Q117 170 54 177Q50 178 46 175Q42 172 41 167L38 155Q37 150 40 147Q43 143 47 142Q90 137 111 118Q132 99 137 60Q137 60 137 59Q136 59 136 59L32 59Q28 59 24 55Q21 52 21 47L21 34Q21 29 24 26Q28 23 32 23', hint: "A flag blows in the wind: fuu, fuu.",
        art: '<path class="k" d="M14 10V196"/><path class="r" d="M18 26Q70 14 112 30T184 32C184 110 130 162 52 174Q112 120 132 64Q70 50 18 62z"/><path d="M196 76q14 6 8 22M178 126q16 4 12 20"/>' },
    'ヘ': { shape: 'M135 72Q164 104 190 131Q194 134 194 139Q194 144 190 147L178 160Q174 163 170 163Q165 163 162 160Q139 137 106 100Q95 86 90 82Q86 78 83 78Q81 78 77 83Q73 88 64 102Q43 133 41 137Q38 141 33 141Q28 142 25 140L11 131Q7 129 7 124Q6 120 8 116L30 84Q52 52 59 45Q66 38 75 37Q78 37 83 37Q97 37 104 42Q111 47 135 72', hint: "This looks almost the same as へ. Think of a hill.",
        art: '<path class="g" d="M12 140Q60 44 86 42Q104 42 190 152L182 176H14z"/><path class="o" d="M62 72Q78 42 90 44Q102 46 118 68L104 62L92 74L80 62z"/><ellipse class="r" cx="158" cy="34" rx="15" ry="15"/>' },
    'ホ': { shape: 'M184 50L184 62Q184 66 180 70Q177 73 172 73L124 73Q122 73 122 75L122 151Q122 160 121 165Q121 170 120 175Q118 180 116 182Q114 184 110 185Q105 186 100 187Q95 187 86 187Q80 187 65 186Q60 186 57 182Q54 178 54 174L55 163Q55 158 59 155Q62 152 67 153Q71 153 77 153Q81 153 82 152Q83 151 83 146L83 75Q83 73 81 73L27 73Q23 73 19 70Q16 66 16 62L16 50Q16 46 19 42Q23 39 27 39L81 39Q83 39 83 37L83 24Q83 20 86 16Q90 13 94 13L110 13Q115 13 118 16Q122 20 122 24L122 37Q122 39 124 39L172 39Q177 39 180 42Q184 46 184 50M48 88L60 92Q65 93 67 97Q69 101 67 106Q58 131 45 160Q43 164 39 166Q35 168 30 166L18 161Q14 160 12 155Q11 151 12 147Q23 123 33 96Q34 91 39 89Q43 87 48 88M188 147Q189 152 187 156Q186 160 181 162L168 166Q164 168 160 166Q155 164 154 159Q142 127 133 105Q131 101 133 97Q135 93 139 91L151 87Q156 85 160 87Q165 89 166 93Q177 118 188 147', word: ["","ho","ly"], hint: "A holy cross that shines on both sides.",
        art: '<path class="y" d="M88 16H114V52H174V72H114V180H88V72H28V52H88z"/><path class="t" d="M52 104L30 150M150 104L172 150"/><path d="M62 122L52 142M140 122L150 142M34 24l-10 -10M168 24l10 -10"/>' },
    'マ': { shape: 'M29 21L171 21Q176 21 179 24Q183 28 183 32L183 45Q183 57 178 67Q169 88 153 104Q138 120 113 135Q111 135 112 137Q120 147 123 153Q126 156 125 161Q124 166 120 168L105 177Q101 180 97 179Q92 178 89 174Q68 143 44 110Q42 106 42 102Q43 97 47 95L61 85Q65 83 70 83Q75 84 77 88Q81 93 88 102Q89 104 90 103Q125 83 139 58Q140 57 139 57Q139 56 138 56L29 56Q24 56 21 53Q18 49 18 45L18 32Q18 28 21 24Q24 21 29 21', hint: "Lines and angles from your math homework.",
        art: '<path class="t" d="M24 38H170C156 90 130 116 104 138M60 98L112 170"/><path d="M140 38A34 34 0 0 0 150 78M88 122A24 24 0 0 1 124 118"/><ellipse class="r" cx="170" cy="38" rx="7" ry="7"/><ellipse class="r" cx="98" cy="140" rx="7" ry="7"/><text class="f" x="14" y="172" font-size="34" font-weight="700" stroke="none">1+2</text>' },
    'ミ': { shape: 'M170 144Q174 145 177 149Q180 152 180 157L178 172Q178 176 174 179Q170 182 165 181Q95 170 31 167Q27 167 23 164Q20 160 20 155L21 141Q22 137 25 133Q28 130 33 130Q100 133 170 144M52 73Q97 76 149 84Q153 85 156 89Q159 92 158 97L156 112Q156 116 152 119Q148 122 144 121Q94 113 49 110Q44 110 41 107Q38 103 39 98L40 84Q40 80 44 76Q47 73 52 73M173 42L171 55Q171 60 167 63Q163 65 158 65Q96 57 39 55Q34 55 31 51Q28 48 28 43L29 30Q30 25 33 22Q36 19 41 19Q101 21 162 29Q167 29 170 33Q173 37 173 42', hint: "Three missiles fly past in a row.",
        art: '<g transform="translate(38 37) rotate(7) scale(1)"><path class="w" d="M0 -12H94Q122 -10 132 4Q120 16 94 16H0z"/><path class="r" d="M94 -12Q122 -10 132 4Q120 16 94 16zM0 -12L-8 -24H16L26 -12zM0 16L-8 28H16L26 16z"/><path class="y" d="M-4 -6L-24 2L-4 10z"/></g><g transform="translate(48 92) rotate(7) scale(0.86)"><path class="w" d="M0 -12H94Q122 -10 132 4Q120 16 94 16H0z"/><path class="r" d="M94 -12Q122 -10 132 4Q120 16 94 16zM0 -12L-8 -24H16L26 -12zM0 16L-8 28H16L26 16z"/><path class="y" d="M-4 -6L-24 2L-4 10z"/></g><g transform="translate(30 148) rotate(7) scale(1.12)"><path class="w" d="M0 -12H94Q122 -10 132 4Q120 16 94 16H0z"/><path class="r" d="M94 -12Q122 -10 132 4Q120 16 94 16zM0 -12L-8 -24H16L26 -12zM0 16L-8 28H16L26 16z"/><path class="y" d="M-4 -6L-24 2L-4 10z"/></g>' },
    'ム': { shape: 'M156 87Q174 126 188 159Q189 164 188 168Q186 172 181 174L167 180Q162 181 158 179Q153 178 152 173Q151 172 150 170Q149 168 149 167Q148 166 147 166Q83 175 23 177Q19 178 15 174Q12 171 12 166L11 155Q11 151 15 147Q18 144 22 143Q26 143 28 143Q30 143 30 141Q51 84 64 29Q66 24 70 22Q74 19 78 20L95 23Q99 24 102 28Q104 31 103 36Q90 90 73 138Q73 139 75 139Q109 136 133 133Q134 133 134 131Q122 105 121 102Q119 98 120 94Q122 89 126 87L141 81Q145 79 149 81Q154 83 156 87', word: ["","moo",""], hint: "A cow’s face. Moo!",
        art: '<path class="w" d="M84 34Q104 26 112 42L124 88Q176 100 182 150Q176 182 108 182Q30 184 24 152Q26 112 62 92z"/><path class="y" d="M74 44Q52 36 54 10Q66 24 88 30zM110 36Q130 28 130 4Q142 30 118 48z"/><path class="f" d="M62 92L84 34Q96 30 100 52Q92 84 70 90z"/><ellipse class="f" cx="82" cy="96" rx="6" ry="6"/><ellipse class="f" cx="122" cy="96" rx="6" ry="6"/><path class="r" d="M44 146Q52 120 104 122Q160 120 164 146Q160 170 104 170Q50 170 44 146z"/><ellipse class="f" cx="84" cy="142" rx="6" ry="6"/><ellipse class="f" cx="126" cy="142" rx="6" ry="6"/>' },
    'メ': { shape: 'M138 101Q163 122 177 135Q180 139 181 143Q181 148 178 152L168 163Q165 167 160 167Q155 168 152 164Q133 147 114 131Q112 130 111 131Q84 159 47 180Q43 183 38 182Q34 181 31 177L21 163Q18 159 19 155Q20 151 24 148Q57 128 79 105Q80 104 79 103Q59 87 41 74Q37 71 36 66Q36 62 39 58L48 47Q51 43 56 42Q61 42 65 45Q83 58 103 73Q103 74 104 74Q105 74 105 73Q119 52 129 27Q130 22 135 20Q139 17 144 18L160 22Q165 23 167 27Q170 30 168 35Q158 68 137 99Q136 100 138 101', hint: "An X over an eye. Eye is め in Japanese.",
        art: '<path class="o" d="M6 104Q100 20 196 104Q100 188 6 104z"/><ellipse class="b" cx="102" cy="104" rx="38" ry="38"/><ellipse class="f" cx="102" cy="104" rx="17" ry="17"/><path class="t" d="M42 58L166 154M154 32Q124 130 34 172"/>' },
    'モ': { shape: 'M108 79L177 79Q181 79 185 82Q188 86 188 90L188 102Q188 106 185 110Q181 113 177 113L108 113Q106 113 106 115L106 128Q106 140 109 143Q112 146 124 146Q142 146 160 145Q164 145 168 148Q171 151 171 155L172 168Q172 172 169 176Q165 180 161 180Q138 181 116 181Q86 181 75 170Q64 159 64 129L64 115Q64 113 62 113L23 113Q19 113 15 110Q12 106 12 102L12 90Q12 86 15 82Q19 79 23 79L62 79Q64 79 64 77L64 56Q64 54 62 54L41 54Q37 54 33 51Q30 47 30 43L30 30Q30 26 33 22Q37 19 41 19L159 19Q163 19 167 22Q170 26 170 30L170 43Q170 47 167 51Q163 54 159 54L108 54Q106 54 106 56L106 77Q106 79 108 79', hint: "This is も, but the line starts at the top bar.",
        art: '<path class="d" d="M88 -8V12"/><path class="t" d="M44 36H156M22 96H178M88 38V140Q92 164 124 164H158"/>' },
    'ヤ': { shape: 'M186 41L188 55Q191 67 187 77Q176 107 157 131Q154 134 149 135Q144 135 140 132L128 123Q124 120 124 116Q123 111 126 107Q138 92 146 76Q147 75 146 75L97 84Q95 85 95 86L110 169Q110 173 108 177Q105 181 100 182L83 185Q78 186 74 183Q70 180 70 176L55 94Q55 92 53 93L27 98Q22 99 18 96Q14 93 13 89L11 75Q10 71 13 67Q15 63 20 62L47 56Q49 56 49 54L45 31Q44 27 47 23Q49 19 54 18L71 15Q76 14 80 17Q84 20 85 24L88 47Q89 49 90 48L172 32Q177 31 181 34Q185 37 186 41', hint: "This is や without its short line on top.",
        art: '<path class="d" d="M112 4L128 32"/><path class="t" d="M26 84L168 54Q160 92 138 118M64 32L92 168"/>' },
    'ユ': { shape: 'M151 140L175 140Q179 140 183 143Q186 147 186 151L186 163Q186 167 183 171Q179 174 175 174L25 174Q21 174 17 171Q14 167 14 163L14 151Q14 147 17 143Q21 140 25 140L105 140Q107 140 107 138L110 62Q110 60 109 60L45 60Q41 60 37 57Q34 53 34 49L34 37Q34 33 37 29Q41 26 45 26L143 26Q147 26 151 29Q154 33 154 37L149 138Q149 140 151 140', word: ["","you",""], hint: "“Hey, you!” A pirate points with his hook.",
        art: '<path class="b" d="M52 34H146Q160 36 158 50L154 146H176Q186 158 176 168H28Q12 156 26 140L132 146L134 56H52z"/><path class="r" d="M6 20H50V70H6z"/><path d="M18 20V70M34 20V70"/>' },
    'ヨ': { shape: 'M34 24L166 24Q170 24 174 27Q177 31 177 35L177 165Q177 169 174 173Q170 176 166 176L34 176Q30 176 26 173Q23 169 23 165L23 153Q23 149 26 145Q30 142 34 142L134 142Q136 142 136 140L136 115Q136 113 134 113L46 113Q42 113 38 110Q35 106 35 102L35 91Q35 87 38 83Q42 80 46 80L134 80Q136 80 136 78L136 59Q136 57 134 57L34 57Q30 57 26 54Q23 50 23 46L23 35Q23 31 26 27Q30 24 34 24', word: ["","yo","ga"], hint: "Someone sits up tall and stretches in yoga class.",
        art: '<path class="b" d="M134 36H170V170H32Q22 158 32 146H134z"/><path class="o" d="M134 36H34Q24 44 34 54H134zM134 88H46Q36 98 46 108H134z"/><ellipse class="w" cx="152" cy="10" rx="22" ry="22"/><ellipse class="f" cx="140" cy="8" rx="3.5" ry="3.5"/><path d="M136 20q6 3 10 -1M134 54V88"/><path class="y" d="M156 -12Q182 -10 174 20Q190 30 180 44Q166 30 166 8z"/>' },
    'ラ': { shape: 'M31 71L169 71Q174 71 177 75Q181 78 180 82Q179 128 151 153Q122 177 64 182Q59 182 55 179Q51 176 50 171L48 159Q48 155 50 152Q53 148 58 148Q92 145 111 135Q129 125 137 107Q137 105 136 105L31 105Q26 105 23 102Q19 98 19 94L19 83Q19 78 23 75Q26 71 31 71M45 18L158 18Q163 18 166 22Q169 25 169 30L169 41Q169 45 166 49Q163 52 158 52L45 52Q40 52 37 49Q33 45 33 41L33 30Q33 25 37 22Q40 18 45 18', hint: "A raptor in cool sunglasses.",
        art: '<path class="g" d="M30 86Q30 50 76 36H132Q182 44 180 92C176 142 132 176 66 180L54 160C102 152 128 134 136 106H34z"/><path class="o" d="M44 106L52 122L60 106L68 122L76 106L84 122L92 106L100 122L108 106z"/><path class="f" d="M56 44H98L94 72H62zM108 44H152L146 72H112z"/><path d="M50 46H166M36 82v6"/><path class="g" d="M132 36L146 18L152 42zM154 44L172 30L172 58z"/>' },
    'リ': { shape: 'M139 16L158 16Q162 16 166 20Q169 23 169 28L169 74Q169 124 144 151Q119 178 68 183Q63 184 60 181Q56 178 55 173L52 162Q51 157 54 154Q57 150 61 149Q99 144 114 128Q128 112 128 75L128 28Q128 23 131 20Q135 16 139 16M71 28L71 97Q71 102 68 105Q64 108 60 108L42 108Q38 108 34 105Q31 102 31 97L31 28Q31 23 34 20Q38 16 42 16L60 16Q64 16 68 20Q71 23 71 28', hint: "This is り with straighter lines. Think of reeds by a river.",
        art: '<path class="g" d="M32 104Q28 50 52 18Q72 52 68 104z"/><path d="M50 34V104"/><path class="g" d="M130 90Q126 46 146 16Q170 50 168 92C166 142 126 178 66 184L58 164C106 158 132 136 130 90z"/><path d="M147 34C154 120 130 158 68 174"/><path class="b" d="M4 186q16 -12 32 0t32 0t32 0t32 0t32 0t32 0V200H4z"/>' },
    'ル': { shape: 'M169 85L182 87Q187 87 190 91Q193 95 192 99Q186 142 165 161Q144 180 103 181Q98 182 95 178Q91 175 91 170L91 30Q91 25 95 22Q98 18 103 18L119 18Q124 18 127 22Q130 25 130 30L130 139Q130 141 132 140Q142 135 148 125Q153 114 156 95Q157 90 160 87Q164 84 169 85M49 18L64 18Q69 18 72 22Q75 25 75 30L75 60Q75 99 72 121Q68 143 59 156Q51 169 34 179Q30 181 26 180Q21 179 18 175L10 162Q7 158 8 154Q9 149 13 147Q21 142 26 136Q30 131 33 121Q36 111 37 98Q37 84 37 60L37 30Q37 25 41 22Q44 18 49 18', word: ["","rou","te"], hint: "Two routes that go different ways.",
        art: '<path class="w" d="M42 20H74V90C74 134 54 168 24 180L12 158C34 142 42 120 42 90zM96 20H128V132Q150 120 160 88L190 98C178 144 148 172 104 176Q94 174 96 160z"/><g stroke-dasharray="10 11"><path d="M58 24V92C58 130 46 154 24 166M112 24V150C146 144 166 122 172 98"/></g><path class="r" d="M4 156L36 176L2 190zM158 92L180 66L198 100z"/>' },
    'レ': { shape: 'M156 72L170 78Q174 80 176 84Q178 88 176 93Q157 141 124 161Q91 181 34 182Q29 182 26 179Q23 175 23 171L23 29Q23 25 26 21Q29 18 34 18L52 18Q57 18 60 21Q64 25 64 29L64 142Q64 144 65 144Q94 139 112 124Q129 109 142 79Q143 74 148 72Q152 71 156 72', word: ["","Ray",""], hint: "Ray has long red hair that swings to the side.",
        art: '<path class="r" d="M26 64Q24 12 72 12Q116 14 114 58L66 62L62 140Q118 132 158 74Q184 78 186 92C160 148 108 176 42 180Q28 178 26 160z"/><ellipse class="w" cx="88" cy="66" rx="30" ry="30"/><ellipse class="f" cx="82" cy="62" rx="4" ry="4"/><ellipse class="f" cx="102" cy="62" rx="4" ry="4"/><path d="M84 78q8 7 16 0M42 60V160M50 150Q110 146 162 90"/><path class="r" d="M58 56Q72 28 116 46Q116 22 88 20Q58 20 58 56z"/>' },
    'ロ': { shape: 'M142 140L142 60Q142 58 140 58L60 58Q58 58 58 60L58 140Q58 142 60 142L140 142Q142 142 142 140M29 24L171 24Q175 24 179 27Q182 31 182 35L182 165Q182 169 179 173Q175 176 171 176L58 176L29 176Q25 176 21 173Q18 169 18 165L18 35Q18 31 21 27Q25 24 29 24', word: ["","roa","d"], hint: "A road that goes around in a square.",
        art: '<path class="w" d="M20 26H180V174H20zM58 62H142V138H58z"/><g stroke-dasharray="12 11"><path d="M39 44H161V156H39z"/></g><path class="g" d="M62 66H138V134H62z"/><path class="r" d="M66 148Q66 140 76 140L84 130H108L116 140Q128 140 128 150V160H66z"/><ellipse class="f" cx="80" cy="162" rx="7" ry="7"/><ellipse class="f" cx="114" cy="162" rx="7" ry="7"/>' },
    'ワ': { shape: 'M31 21L169 21Q173 21 177 25Q180 28 180 33L180 71Q180 120 152 147Q123 174 63 179Q58 179 55 176Q51 173 50 168L49 156Q48 151 51 147Q54 144 58 144Q105 139 123 123Q141 107 141 71L141 59Q141 57 139 57L60 57Q58 57 58 59L58 90Q58 95 55 98Q51 101 47 101L31 101Q27 101 23 98Q20 95 20 90L20 33Q20 28 23 25Q27 21 31 21', word: ["","wha","t"], hint: "“What?” It looks like a question mark.",
        art: '<path class="t" d="M36 104V44H162C164 110 138 136 104 150"/><ellipse class="r" cx="76" cy="176" rx="12" ry="12"/><ellipse class="f" cx="78" cy="72" rx="6" ry="6"/><ellipse class="f" cx="122" cy="72" rx="6" ry="6"/><ellipse class="w" cx="100" cy="100" rx="9" ry="11"/>' },
    'ヲ': { shape: 'M33 21L167 21Q171 21 175 25Q178 28 178 33Q177 83 166 113Q154 143 129 159Q104 174 60 178Q56 179 52 176Q48 173 47 168L45 157Q44 152 47 148Q50 145 54 144Q83 141 99 134Q116 126 125 111Q125 111 125 110Q125 109 124 109L43 109Q39 109 35 106Q32 103 32 98L32 88Q32 83 35 80Q39 76 43 76L134 76Q136 76 136 75Q138 64 138 57Q138 55 137 55L33 55Q29 55 25 52Q22 49 22 44L22 33Q22 28 25 25Q29 21 33 21', hint: "A dog barks with its tongue out. Woof!",
        art: '<path class="y" d="M28 32Q100 14 168 30Q182 40 178 74C172 130 134 168 64 180L52 160C90 150 118 130 130 104H30Q22 92 30 80H56Q24 66 28 32z"/><path class="r" d="M42 104H92Q94 142 70 144Q44 142 42 104z"/><path d="M68 106V126"/><path class="f" d="M22 32H46V48H26z"/><ellipse class="f" cx="92" cy="50" rx="6" ry="6"/><path class="w" d="M124 26Q148 6 160 30Q168 70 148 78Q128 68 124 26z"/>' },
    'ン': { shape: 'M26 57Q22 55 21 51Q19 47 21 43L29 29Q31 25 35 23Q40 21 44 23Q66 33 87 44Q91 46 92 50Q94 55 91 59L84 73Q81 77 77 79Q72 80 68 78Q45 66 26 57M157 41L171 44Q176 45 178 49Q181 53 180 58Q168 111 133 141Q98 170 37 178Q32 178 29 175Q25 172 24 168L22 153Q21 149 24 145Q27 141 31 140Q80 134 106 112Q132 91 143 50Q145 45 149 43Q153 40 157 41', hint: "A man with only one eye. シ has two eyes.",
        art: '<ellipse class="y" cx="100" cy="102" rx="97" ry="92"/><ellipse class="o" cx="62" cy="58" rx="34" ry="20" transform="rotate(24 62 58)"/><ellipse class="f" cx="62" cy="58" rx="12" ry="12"/><path d="M36 26Q62 18 88 38"/><path class="t" d="M46 162C112 152 150 116 168 62"/><path d="M112 76q14 8 6 22"/>' }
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
