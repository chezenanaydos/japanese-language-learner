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
