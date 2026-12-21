// =============================================
//  PAGE SWITCHER
// =============================================

function showPage(pageId, linkEl) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const target = document.getElementById('page-' + pageId);
    if (target) target.classList.add('active');

    document.querySelectorAll('.nav-link:not(.disabled)').forEach(l => l.classList.remove('active'));
    if (linkEl) linkEl.classList.add('active');

    // Reset letter panel when navigating away
    if (pageId !== 'letters') closePanel(true);

    // Focus typing input when opening Typing Test
    if (pageId === 'typing') {
        const ttInput = document.getElementById('typing-input');
        if (ttInput) setTimeout(() => ttInput.focus(), 40);
    }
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

/** Called when the user clicks one of the four big cards */
function selectCategory(category, cardEl) {
    const isSame = activeCategory === category;

    if (isSame) {
        // Toggle off → restore grid view
        activeCategory = null;
        closePanel();
        return;
    }

    activeCategory = category;

    // Switch from grid to compact tab header
    document.getElementById('letters-grid').classList.add('hidden');
    document.getElementById('letters-tab-header').classList.add('visible');

    // Highlight the matching tab
    _setActiveTab(category);

    // Fill & show the panel
    _openPanel(category);
}

/** Called when the user clicks one of the compact header tabs */
function selectCategoryTab(category, tabEl) {
    if (activeCategory === category) return; // already showing
    activeCategory = category;
    _setActiveTab(category);
    _openPanel(category);
}

/** Shared logic: fill and show the letter panel */
function _openPanel(category) {
    const panel = document.getElementById('letter-panel');
    const d     = DATA[category];

    panel.style.setProperty('--cat-color', d.color);
    panel.style.setProperty('--cat-bg',    d.bg);

    document.getElementById('panel-glyph').textContent    = d.glyph;
    document.getElementById('panel-name').textContent     = d.label;
    document.getElementById('panel-subtitle').textContent = d.subtitle;

    const body = document.getElementById('panel-body');
    body.innerHTML = renderContent(d);

    panel.classList.add('visible');

    setTimeout(() => {
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
}

/** Mark the correct tab as active, clear the rest */
function _setActiveTab(category) {
    document.querySelectorAll('.letters-tab').forEach(t => t.classList.remove('tab-active'));
    const tab = document.getElementById('tab-' + category);
    if (tab) tab.classList.add('tab-active');
}

function closePanel(silent = false) {
    const panel = document.getElementById('letter-panel');
    panel.classList.remove('visible');

    // Restore the full grid view
    document.getElementById('letters-grid').classList.remove('hidden');
    document.getElementById('letters-tab-header').classList.remove('visible');
    document.querySelectorAll('.letters-tab').forEach(t => t.classList.remove('tab-active'));

    document.querySelectorAll('.letter-card').forEach(c => c.classList.remove('selected'));
    activeCategory = null;
}

// =============================================
//  CONTENT RENDERERS
// =============================================

function renderContent(data) {
    if (data.type === 'syllabary') return renderSyllabary(data);
    if (data.type === 'kanji')     return renderKanji(data);
    if (data.type === 'phrases')   return renderPhrases(data);
    return '';
}

/** Renders the gojuuon grid (5 columns × 10 rows + extra) */
function renderSyllabary(data) {
    let html = '';

    // Column headers
    html += `<div class="syllabary-col-headers">`;
    ['a','i','u','e','o'].forEach(v => {
        html += `<div class="col-header">${v}</div>`;
    });
    html += `</div>`;

    // Rows
    html += `<div class="char-rows">`;
    data.rows.forEach(row => {
        html += `<div class="char-row">`;
        row.forEach(cell => {
            if (cell) {
                html += `<div class="char-cell"><span class="char">${cell.c}</span><span class="roma">${cell.r}</span></div>`;
            } else {
                html += `<div class="char-cell empty"></div>`;
            }
        });
        html += `</div>`;
    });
    html += `</div>`;

    // Extra (ん / ン)
    if (data.extra && data.extra.length) {
        html += `<div class="char-rows" style="margin-top:8px;">`;
        html += `<div class="char-row">`;
        data.extra.forEach(cell => {
            html += `<div class="char-cell extra"><span class="char">${cell.c}</span><span class="roma">${cell.r}</span></div>`;
        });
        html += `</div></div>`;
    }

    return html;
}

/** Renders the N5 kanji grid */
function renderKanji(data) {
    let html = `<div class="kanji-grid">`;
    data.chars.forEach(k => {
        html += `
            <div class="kanji-cell">
                <span class="char">${k.c}</span>
                <span class="reading">${k.r}</span>
                <span class="meaning">${k.m}</span>
            </div>`;
    });
    html += `</div>`;
    return html;
}

/** Renders the phrase list as a clean table */
function renderPhrases(data) {
    let html = `
        <div class="phrase-header">
            <span>Japanese</span>
            <span>Romanization</span>
            <span>English</span>
        </div>
        <div class="phrase-list">`;

    data.list.forEach(p => {
        html += `
            <div class="phrase-row">
                <span class="phrase-jp">${p.jp}</span>
                <span class="phrase-roma">${p.roma}</span>
                <span class="phrase-en">${p.en}</span>
            </div>`;
    });

    html += `</div>`;
    return html;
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

    function setKeyboardCollapsed(collapsed) {
        kb.classList.toggle('collapsed', collapsed);
        document.getElementById('page-try').classList.toggle('kb-collapsed', collapsed);
        kbToggle.textContent = collapsed ? 'Show keyboard ⌃' : 'Hide keyboard ⌄';
        kbToggle.setAttribute('aria-expanded', String(!collapsed));
    }

    if (kbToggle) {
        kbToggle.addEventListener('click', () => {
            setKeyboardCollapsed(!kb.classList.contains('collapsed'));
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

    // On-screen keyboard: tap for the あ-row, flick for the other vowels
    const pad = document.getElementById('flick-pad');
    const guide = document.getElementById('flick-guide');
    let press = null;

    const GUIDE_SIZE = 172;

    function showGuide(key) {
        const rect = key.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const left = Math.max(8, Math.min(window.innerWidth - GUIDE_SIZE - 8, cx - GUIDE_SIZE / 2));
        const top = Math.max(8, Math.min(window.innerHeight - GUIDE_SIZE - 8, cy - GUIDE_SIZE / 2));
        guide.style.left = left + 'px';
        guide.style.top = top + 'px';

        const cells = [
            ['center', key.dataset.center],
            ['left', key.dataset.left],
            ['up', key.dataset.up],
            ['right', key.dataset.right],
            ['down', key.dataset.down],
        ];
        guide.innerHTML = cells.map(([dir, ch]) =>
            `<div class="fg-cell ${dir}${ch ? '' : ' empty'}" data-dir="${dir}">${ch || ''}</div>`
        ).join('');
        guide.classList.add('show');
    }

    function highlightDir(dir) {
        guide.querySelectorAll('.fg-cell').forEach(cell => {
            cell.classList.toggle('active', cell.dataset.dir === (dir || 'center'));
        });
    }

    function hideGuide() {
        guide.classList.remove('show');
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

    function pressKey(key, ev) {
        press = { key, x: ev.clientX, y: ev.clientY, dir: null };
        key.classList.add('pressing');
        showGuide(key);
        highlightDir(null);
        if (key.setPointerCapture) key.setPointerCapture(ev.pointerId);
    }

    function movePress(ev) {
        if (!press) return;
        const dx = ev.clientX - press.x;
        const dy = ev.clientY - press.y;
        let dir = null;
        if (Math.hypot(dx, dy) > 12) {
            dir = Math.abs(dx) > Math.abs(dy)
                ? (dx < 0 ? 'left' : 'right')
                : (dy < 0 ? 'up' : 'down');
        }
        if (dir !== press.dir) {
            press.dir = dir;
            highlightDir(dir);
        }
    }

    function releasePress() {
        if (!press) return;
        const { key, dir } = press;
        press = null;
        key.classList.remove('pressing');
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
            ev.preventDefault();
            pressKey(key, ev);
        });

        pad.addEventListener('pointermove', movePress);

        pad.addEventListener('pointerup', releasePress);

        pad.addEventListener('pointercancel', () => {
            if (!press) return;
            press.key.classList.remove('pressing');
            press = null;
            hideGuide();
        });

        // Keyboard users (Enter / Space on a focused key)
        pad.addEventListener('click', ev => {
            if (ev.detail !== 0) return;
            const key = ev.target.closest('.flick-key');
            if (key) insertKana(key.dataset.center);
        });
    }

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
            keyboardScript = tab.dataset.script;
            document.querySelectorAll('.kb-tab').forEach(t => t.classList.toggle('active', t === tab));
            renderKeyboard();
        });
    });

    // 12-key flick pad / QWERTY layout switch
    document.querySelectorAll('.kb-layout-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            keyboardLayout = tab.dataset.layout;
            document.querySelectorAll('.kb-layout-tab').forEach(t => t.classList.toggle('active', t === tab));
            hideGuide();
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

    function fillQueue(minRemaining) {
        const pool = buildPool(state.category);
        if (!pool.length) return;
        while (state.queue.length - state.index < minRemaining) {
            state.queue.push(...shuffle(pool).map(item => ({ ...item, status: 'pending' })));
        }
    }

    function normalizeForMode(str) {
        const converted = romajiToKana(str);
        return state.category === 'katakana' ? hiraToKata(converted) : converted;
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
        const settled = typedConverted.replace(/[a-zA-Z]+$/, '');
        let hasMismatch = false;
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
        document.getElementById('tt-res-cat').textContent = `${state.category} · ${state.limit}`;
        document.getElementById('tt-res-streak').textContent = String(state.bestStreak);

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
        input.value = '';
        if (liveKanaEl) liveKanaEl.textContent = 'Romaji auto-converts as you type';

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
        if (liveKanaEl) liveKanaEl.textContent = 'Romaji auto-converts as you type';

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

        const settled = converted.replace(/[a-zA-Z]+$/, '');
        if (raw.length > state.prevTypedLen) {
            state.keystrokes++;
            const prefixMatches = current.jp.startsWith(settled);
            if (prefixMatches) {
                state.correctKeystrokes++;
            } else {
                state.errorCount++;
                state.hadMistakeOnCurrent = true;
            }
        }
        state.prevTypedLen = input.value.length;

        if (liveKanaEl) {
            liveKanaEl.textContent = converted ? `Typed: ${converted}` : 'Romaji auto-converts as you type';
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

    resetSession(false);
}

document.addEventListener('DOMContentLoaded', () => {
    initTryPage();
    initTypingPage();
});
