// 越前そばクリッカー: navigation, sound, settings, orders, farm, login bonus, visuals, hints
// Loaded as classic scripts in order (data → core → systems → save), sharing one global scope.

// ===================================================================
// Navigation: main groups along the top, sub tabs for the views inside a group
// ===================================================================
function getTotalBuildings() {
    return Object.values(state.buildings).reduce((a, b) => a + b, 0);
}

const TAB_GROUPS = [
    { id: 'shop', icon: '🏪', label: 'ショップ', views: [
        { id: 'shop', label: 'ショップ' },
        { id: 'daily', label: '📅 今日のお題', unlocked: () => state.allTimeSoba + state.pastSoba >= 1000 || state.dailyFullDays > 0, badge: () => getDailyBadge() },
        { id: 'dan', label: '🥋 段位', unlocked: () => state.allTimeSoba + state.pastSoba >= 500 || state.dan > 0 },
        { id: 'decor', label: '🎏 飾りつけ', unlocked: () => state.allTimeSoba + state.pastSoba >= 5000 || state.decorations.length > 0 }
    ] },
    { id: 'grow', icon: '🌱', label: '育成', views: [
        { id: 'farm', label: '🌾 そば畑', unlocked: () => state.allTimeSoba >= FARM_UNLOCK_SOBA || state.farm.discovered.length > 1 },
        { id: 'pantry', label: '🍤 お品書き', unlocked: () => state.pantry.found.length > 0, badge: () => getPantryBadge() },
        { id: 'lump', label: '🍡 熟成' },
        { id: 'shrine', label: '⛩️ 祭壇', unlocked: () => getTotalBuildings() >= 50 || state.spirits.length > 0 },
        { id: 'map', label: '🗾 地図', unlocked: () => getTotalBuildings() >= 350 || state.regions.length > 0 }
    ] },
    { id: 'journey', icon: '☁️', label: '転生', views: [
        { id: 'prestige', label: '☁️ 転生', unlocked: () => state.allTimeSoba >= 1e12 || state.prestigeCount > 0 },
        { id: 'challenge', label: '⚔️ 挑戦', unlocked: () => state.prestigeCount >= 1 || !!state.isChallengeRun }
    ] },
    { id: 'record', icon: '📊', label: '記録', views: [{ id: 'stats', label: '📊 統計' }, { id: 'titles', label: '📛 称号', badge: () => getTitleBadge() }, { id: 'story', label: '📜 物語', unlocked: () => state.storySeen.length > 0 }, { id: 'glossary', label: '📖 用語集' }] },
    { id: 'settings', icon: '⚙️', label: '設定', views: [{ id: 'settings', label: '設定' }] }
];

TAB_GROUPS.forEach(g => { g.label = t(g.label); g.views.forEach(v => { v.label = t(v.label); }); });

const VIEW_RENDERERS = {
    stats: () => renderStats(),
    shrine: () => renderShrine(),
    challenge: () => renderChallengeList(),
    map: () => renderMap(),
    glossary: () => renderGlossary(),
    farm: () => renderFarm(),
    pantry: () => renderPantry(),
    dan: () => renderDan(),
    titles: () => renderTitles(),
    decor: () => renderDecor(),
    lump: () => renderLumpList(),
    prestige: () => renderPrestigeView(),
    daily: () => renderDaily(),
    story: () => renderStory(),
    settings: () => renderSettings()
};

let activeView = 'shop';
const lastViewInGroup = {};
let tabSignature = '';

function isViewUnlocked(view) {
    return !view.unlocked || view.unlocked();
}

function findGroupOfView(viewId) {
    return TAB_GROUPS.find(g => g.views.some(v => v.id === viewId));
}

function renderTabs() {
    // Only rebuild when something visible changed; render() runs 10 times a second
    const signature = TAB_GROUPS.map(g => g.views.map(v => (isViewUnlocked(v) ? 1 : 0) + (v.badge ? v.badge() : '')).join('')).join('|') + ':' + activeView;
    if (signature === tabSignature) return;
    tabSignature = signature;

    const activeGroup = findGroupOfView(activeView);
    const main = document.getElementById('main-tabs');
    main.innerHTML = '';
    TAB_GROUPS.forEach(g => {
        const views = g.views.filter(isViewUnlocked);
        if (views.length === 0) return;
        const btn = document.createElement('button');
        btn.className = `main-tab ${g === activeGroup ? 'active' : ''}`;
        btn.innerHTML = `<span class="mt-icon">${iconHTML(EMOJI_ICON[g.icon], g.icon)}</span><span>${g.label}</span>`;
        btn.onclick = () => {
            const remembered = views.find(v => v.id === lastViewInGroup[g.id]);
            switchTab((remembered || views[0]).id);
        };
        main.appendChild(btn);
    });

    const sub = document.getElementById('sub-tabs');
    const views = activeGroup ? activeGroup.views.filter(isViewUnlocked) : [];
    sub.style.display = views.length > 1 ? 'flex' : 'none';
    sub.innerHTML = '';
    views.forEach(v => {
        const btn = document.createElement('button');
        btn.className = `sub-tab ${v.id === activeView ? 'active' : ''}`;
        btn.innerHTML = iconizeLabel(v.label) + (v.badge ? ` ${v.badge()}` : '');
        btn.onclick = () => switchTab(v.id);
        sub.appendChild(btn);
    });
}

function switchTab(viewId) {
    const group = findGroupOfView(viewId);
    if (!group) return;
    activeView = viewId;
    lastViewInGroup[group.id] = viewId;
    TAB_GROUPS.forEach(g => g.views.forEach(v => {
        const el = document.getElementById(v.id + '-view');
        if (el) el.style.display = 'none';
    }));
    document.getElementById(viewId + '-view').style.display = viewId === 'shop' ? 'flex' : 'block';
    hideTooltip();
    if (VIEW_RENDERERS[viewId]) VIEW_RENDERERS[viewId]();
    renderTabs();
}

function openSettingsFromPanel() {
    goToView('settings');
}

function renderPrestigeView() {
    const soulsToGet = Math.max(0, getSoulsToGet());
    document.getElementById('pv-souls').textContent = t('{0} 個 (+{1}%)', fmt(state.souls), getSoulBonusPercent());
    document.getElementById('pv-available').textContent = t('{0} 個', fmt(getAvailableSouls()));
    document.getElementById('pv-gain').textContent = t('{0} 個', fmt(soulsToGet));
    document.getElementById('pv-count').textContent = t('{0} 回', state.prestigeCount);

    const divGain = getDivinityToGet();
    document.getElementById('dv-current').textContent = t('✨ {0} (全生産+{1}%)', state.divinity, fmt(state.divinity * DIVINITY_PROD_PER_POINT * 100));
    document.getElementById('dv-gain').textContent = divGain > 0 ? `+${divGain}` : t('越前魂 {0} / {1} 個', fmt(state.souls), fmt(getNextDivinitySouls()));
    const btn = document.getElementById('divinity-btn');
    btn.disabled = divGain <= 0 || !!state.isChallengeRun;
    btn.textContent = divGain > 0 ? t('✨ 神格の儀を行い、神徳 {0} を得る', divGain) : t('✨ 神格の儀 (越前魂{0}個から)', fmt(getNextDivinitySouls()));
}

// ===================================================================
// Daily missions: three small goals a day, the same for everyone on that date
// ===================================================================
function seededRandom(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return () => {
        h = (h + 0x6D2B79F5) | 0;
        let x = Math.imul(h ^ (h >>> 15), 1 | h);
        x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
}

function isDailyMissionAvailable(m) {
    if (m.id === 'harvest') return viewUnlocked('farm');
    if (m.id === 'upgrade') return UPGRADES.filter(u => !state.upgrades.includes(u.id)).length >= 10;
    return true;
}

function rollDailyMissions(day) {
    const rand = seededRandom(day);
    const pool = DAILY_MISSIONS.filter(isDailyMissionAvailable);
    const picked = [];
    while (picked.length < DAILY_MISSION_COUNT && pool.length) picked.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    return {
        day,
        missions: picked.map(m => ({
            id: m.id,
            target: m.produceMinutes ? Math.max(1000, Math.ceil(getBaseCps() * 60 * m.produceMinutes)) : m.target,
            progress: 0
        })),
        lastTotal: state.totalSoba
    };
}

function getDailyMissionDef(m) {
    return DAILY_MISSIONS.find(d => d.id === m.id);
}

function getDailyMissionText(m) {
    const def = getDailyMissionDef(m);
    return t(def.text, def.produceMinutes ? fmt(m.target) : m.target);
}

function getDailyReward() {
    return Math.max(DAILY_MIN_REWARD, getBaseCps() * DAILY_REWARD_SECONDS);
}

function dailyTick() {
    if (state.isChallengeRun || isResetting) return;
    const today = localDateStr(new Date());
    if (!state.daily || state.daily.day !== today) state.daily = rollDailyMissions(today);
    // Production counts by this life's total, which restarts at a prestige (then only the new total counts)
    const delta = state.totalSoba - state.daily.lastTotal;
    if (delta > 0) progressDaily('produce', delta);
    state.daily.lastTotal = state.totalSoba;
}

function progressDaily(type, amount = 1) {
    const daily = state.daily;
    if (!daily || state.isChallengeRun || daily.day !== localDateStr(new Date())) return;
    daily.missions.forEach(m => {
        if (m.id !== type || m.progress >= m.target) return;
        m.progress = Math.min(m.target, m.progress + amount);
        if (m.progress < m.target) return;
        const reward = getDailyReward();
        state.soba += reward;
        state.totalSoba += reward;
        state.allTimeSoba += reward;
        daily.lastTotal += reward; // the reward itself doesn't count toward the produce mission
        notify(t('今日のお題を達成！「{0}」 報酬 {1} 杯', getDailyMissionText(m), fmt(reward)), "📅", true);
        playSound('achieve');
        if (daily.missions.every(x => x.progress >= x.target)) {
            state.lumps++;
            state.totalLumps++;
            state.dailyFullDays++;
            notify(t('今日のお題を全て達成！おまけに 🍡 そば粉の塊を1個もらった。'), "🎊", true);
        }
    });
}

// ===================================================================
// Story: a scene pops up when its chapter is reached, one at a time
// ===================================================================
function checkStory() {
    if (state.isChallengeRun || isResetting || isModalOpen()) return;
    const chapter = STORY.find(c => !state.storySeen.includes(c.id) && c.when());
    if (!chapter) return;
    state.storySeen.push(chapter.id);
    showStoryChapter(chapter.id);
}

// Main chapters are numbered; side stories (events, spirits, branches) are labelled by kind
const STORY_SIDE_LABELS = { event: '季節のお話', spirit: '精霊のお話', region: '支店のお話' };

function getStoryLabel(chapter) {
    if (chapter.side) return t(STORY_SIDE_LABELS[chapter.side]);
    return t('第{0}話', STORY.filter(c => !c.side).indexOf(chapter) + 1);
}

function getStoryCharacter(who) {
    const spirit = SPIRITS.find(s => s.id === who);
    return STORY_CHARACTERS[who] || (spirit && { icon: spirit.icon, name: spirit.name });
}

function showStoryChapter(id) {
    const chapter = STORY.find(c => c.id === id);
    const lines = chapter.lines.map(([who, text]) => {
        const ch = getStoryCharacter(who);
        return `<div class="story-line ${who === 'you' ? 'mine' : ''}"><div class="story-face">${ch.icon}</div>
            <div class="story-bubble"><div class="story-who">${ch.name}</div><div class="story-text">${text}</div></div></div>`;
    }).join('');
    showModal(`
        <div class="story-chapter">${getStoryLabel(chapter)}</div>
        <div class="modal-title">📜 ${chapter.title}</div>
        <div class="story-lines">${lines}</div>
        <button class="action-btn" style="background:var(--accent); color:#1a0f00; border-color:var(--accent); min-width:140px" onclick="closeModal()">${t('つづける')}</button>
    `);
}

function renderStory() {
    if (activeView !== 'story') return;
    const list = document.getElementById('story-list');
    if (!hasChanged('story', state.storySeen.join())) return;
    const item = (c) => state.storySeen.includes(c.id)
        ? `<button class="story-item" onclick="showStoryChapter('${c.id}')"><span class="story-num">${getStoryLabel(c)}</span>${c.title}</button>`
        : `<div class="story-item locked"><span class="story-num">${getStoryLabel(c)}</span>${t('？？？')}</div>`;
    const main = STORY.filter(c => !c.side), side = STORY.filter(c => c.side);
    const seen = (list) => list.filter(c => state.storySeen.includes(c.id)).length;
    list.innerHTML = main.map(item).join('')
        + `<div class="section-label" style="margin-top:18px">${t('寄り道のお話')} ${seen(side)}/${side.length}</div>`
        + side.map(item).join('');
    document.getElementById('story-count').textContent = `${seen(main)}/${main.length}`;
}

function getDailyBadge() {
    const daily = state.daily;
    if (!daily || state.isChallengeRun) return '';
    const done = daily.missions.filter(m => m.progress >= m.target).length;
    return done === daily.missions.length ? '✅' : `${done}/${daily.missions.length}`;
}

function renderDaily() {
    if (activeView !== 'daily') return;
    const list = document.getElementById('daily-list');
    const note = document.getElementById('daily-note');
    if (state.isChallengeRun || !state.daily) {
        setHTMLIfChanged(list, `<div class="view-desc">${t('挑戦モード中はお題は進みません。')}</div>`);
        note.textContent = '';
        return;
    }
    const html = state.daily.missions.map(m => {
        const def = getDailyMissionDef(m);
        const done = m.progress >= m.target;
        const pct = Math.min(100, m.progress / m.target * 100);
        const progressText = def.produceMinutes ? `${fmt(m.progress)} / ${fmt(m.target)}` : `${m.progress} / ${m.target}`;
        return `<div class="daily-item ${done ? 'done' : ''}">
            <div class="daily-icon">${done ? '✅' : def.icon}</div>
            <div class="daily-body">
                <div class="daily-text">${getDailyMissionText(m)}</div>
                <div class="daily-bar"><div class="daily-bar-fill" style="width:${pct}%"></div></div>
                <div class="daily-progress">${done ? t('達成！') : progressText}</div>
            </div>
        </div>`;
    }).join('');
    setHTMLIfChanged(list, html);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const allDone = state.daily.missions.every(m => m.progress >= m.target);
    note.textContent = (allDone ? t('今日のお題は全て達成しました！') + ' ' : '')
        + t('次のお題まで {0}', formatDuration(midnight - now)) + ' / ' + t('全達成した日: {0} 日', state.dailyFullDays);
}

// ===================================================================
// Sound effects (tiny WebAudio synth, no audio files needed)
// ===================================================================
const SOUNDS = {
    // [frequency, start offset (s), duration (s), waveform, volume]
    click: [[520, 0, 0.05, 'triangle', 0.035]],
    buy: [[660, 0, 0.06, 'square', 0.02], [880, 0.05, 0.08, 'square', 0.018]],
    golden: [[784, 0, 0.1, 'triangle', 0.05], [988, 0.08, 0.1, 'triangle', 0.05], [1319, 0.16, 0.2, 'triangle', 0.05]],
    achieve: [[659, 0, 0.12, 'sine', 0.06], [988, 0.1, 0.22, 'sine', 0.06]],
    wrath: [[110, 0, 0.35, 'sawtooth', 0.04]],
    order: [[523, 0, 0.1, 'sine', 0.05], [659, 0.1, 0.1, 'sine', 0.05], [784, 0.2, 0.22, 'sine', 0.05]],
    harvest: [[440, 0, 0.08, 'triangle', 0.05], [660, 0.06, 0.14, 'triangle', 0.05]],
    fail: [[330, 0, 0.15, 'sine', 0.05], [247, 0.12, 0.28, 'sine', 0.05]]
};
let audioCtx = null;

function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
}

function playSound(kind) {
    if (!settings.sound || !SOUNDS[kind]) return;
    try {
        getAudioCtx();
        const t = audioCtx.currentTime;
        SOUNDS[kind].forEach(([freq, offset, dur, type, vol]) => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t + offset);
            gain.gain.setValueAtTime(vol, t + offset);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + dur);
            osc.connect(gain).connect(audioCtx.destination);
            osc.start(t + offset);
            osc.stop(t + offset + dur + 0.02);
        });
    } catch (e) { /* audio not available: play silently */ }
}

// ===================================================================
// BGM: generated live from Japanese pentatonic scales, changing with the shop's growth stage
// ===================================================================
// One style per SHOP_STAGES entry. scale = semitones of a five-note scale (yo: 0 2 5 7 9, in: 0 1 5 7 8)
const BGM_STYLES = [
    { tempo: 76, root: 220, scale: [0, 2, 5, 7, 9], wave: 'triangle', vol: 0.03, rest: 0.35 },              // 小さなそば屋
    { tempo: 88, root: 220, scale: [0, 2, 5, 7, 9], wave: 'triangle', vol: 0.03, rest: 0.3 },               // 人気店
    { tempo: 100, root: 247, scale: [0, 2, 4, 7, 9], wave: 'square', vol: 0.014, rest: 0.25 },              // そばの街
    { tempo: 80, root: 196, scale: [0, 2, 4, 7, 9], wave: 'sine', vol: 0.035, rest: 0.4, pad: true },       // 世界
    { tempo: 62, root: 175, scale: [0, 2, 4, 6, 9], wave: 'sine', vol: 0.035, rest: 0.5, pad: true },       // 宇宙
    { tempo: 52, root: 165, scale: [0, 1, 5, 7, 8], wave: 'sine', vol: 0.035, rest: 0.55, pad: true }       // 概念
];
// Limited-time events get their own tune: festival drums, a Bon dance, quiet autumn, a temple bell at year's end
const EVENT_BGM_STYLES = {
    golden_week: { tempo: 112, root: 262, scale: [0, 2, 5, 7, 9], wave: 'square', vol: 0.012, rest: 0.25, drum: 'festival' },
    obon: { tempo: 96, root: 233, scale: [0, 2, 5, 7, 9], wave: 'triangle', vol: 0.03, rest: 0.3, drum: 'bon' },
    koyo: { tempo: 68, root: 220, scale: [0, 1, 5, 7, 8], wave: 'triangle', vol: 0.03, rest: 0.45 },
    shinsoba: { tempo: 108, root: 247, scale: [0, 2, 5, 7, 9], wave: 'triangle', vol: 0.03, rest: 0.25, drum: 'festival' },
    toshikoshi: { tempo: 58, root: 196, scale: [0, 2, 5, 7, 9], wave: 'sine', vol: 0.035, rest: 0.5, pad: true, bell: true }
};

function getBgmStyle() {
    const event = getActiveEvent();
    return (event && EVENT_BGM_STYLES[event.id]) || BGM_STYLES[Math.max(0, currentStageIdx)] || BGM_STYLES[0];
}

// A taiko-like thump: a sine that drops quickly in pitch
function bgmDrum(ctx, start, freq, vol) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, start + 0.15);
    gain.gain.setValueAtTime(vol, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
    osc.connect(gain).connect(bgm.gain);
    osc.start(start);
    osc.stop(start + 0.3);
}

const bgm = { timer: null, gain: null, nextTime: 0, step: 0, degree: 5, waitingForGesture: false };

function bgmNote(ctx, freq, start, dur, wave, vol) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(bgm.gain);
    osc.start(start);
    osc.stop(start + dur + 0.05);
}

function bgmPitch(style, degree, octaveShift) {
    const octave = Math.floor(degree / 5) + octaveShift;
    return style.root * Math.pow(2, (style.scale[((degree % 5) + 5) % 5] + 12 * octave) / 12);
}

function scheduleBgmStep(ctx, style, time, stepLen) {
    // Melody: a random walk over two octaves of the scale, with rests
    if (Math.random() > style.rest) {
        bgm.degree = Math.max(0, Math.min(9, bgm.degree + Math.floor(Math.random() * 5) - 2));
        bgmNote(ctx, bgmPitch(style, bgm.degree, 1), time, stepLen * 1.8, style.wave, style.vol);
    }
    // Bass on the first and fifth eighth of each bar: root, sometimes the fifth
    if (bgm.step % 8 === 0) bgmNote(ctx, style.root / 2, time, stepLen * 6, 'sine', style.vol * 1.3);
    if (bgm.step % 8 === 4) bgmNote(ctx, (style.root / 2) * (Math.random() < 0.5 ? 1.5 : 1), time, stepLen * 3, 'sine', style.vol);
    // Slow pads for the later, spacier stages
    if (style.pad && bgm.step % 16 === 0) {
        [1, 1.5, 2].forEach(m => bgmNote(ctx, style.root * m, time, stepLen * 15, 'sine', style.vol * 0.35));
    }
    // Drums: festival "don-don-doko" or a Bon dance "don, don-ka"
    if (style.drum === 'festival' && [0, 2, 3, 6].includes(bgm.step % 8)) bgmDrum(ctx, time, 110, 0.09);
    if (style.drum === 'bon' && [0, 3, 4].includes(bgm.step % 8)) bgmDrum(ctx, time, bgm.step % 8 === 4 ? 180 : 95, 0.08);
    // The year-end temple bell: a low tone with an inharmonic overtone, every two bars
    if (style.bell && bgm.step % 32 === 0) {
        bgmNote(ctx, style.root / 2, time, stepLen * 24, 'sine', style.vol * 1.6);
        bgmNote(ctx, style.root * 1.41, time, stepLen * 12, 'sine', style.vol * 0.5);
    }
    bgm.step++;
}

function bgmTick() {
    if (!audioCtx || document.hidden) return; // pause while the tab is hidden
    const ctx = audioCtx;
    const style = getBgmStyle();
    // Fever Time quickens the music
    const stepLen = 60 / style.tempo / 2 / (buffMult > 1 ? 1.25 : 1);
    if (bgm.nextTime < ctx.currentTime) bgm.nextTime = ctx.currentTime + 0.05;
    while (bgm.nextTime < ctx.currentTime + 0.25) {
        scheduleBgmStep(ctx, style, bgm.nextTime, stepLen);
        bgm.nextTime += stepLen;
    }
}

function startBgm() {
    if (bgm.timer) return;
    try {
        const ctx = getAudioCtx();
        bgm.gain = ctx.createGain();
        bgm.gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        bgm.gain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.5);
        bgm.gain.connect(ctx.destination);
        bgm.nextTime = 0;
        bgm.timer = setInterval(bgmTick, 50);
    } catch (e) { /* audio not available */ }
}

function stopBgm() {
    if (!bgm.timer) return;
    clearInterval(bgm.timer);
    bgm.timer = null;
    const gain = bgm.gain;
    try {
        gain.gain.cancelScheduledValues(audioCtx.currentTime);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.8);
        setTimeout(() => gain.disconnect(), 1000);
    } catch (e) { /* already gone */ }
}

// Browsers only allow audio after the player interacts, so a BGM left on starts at the first tap or key
function updateBgm() {
    if (!settings.bgm) { stopBgm(); return; }
    if (audioCtx && audioCtx.state !== 'suspended') { startBgm(); return; }
    if (bgm.waitingForGesture) return;
    bgm.waitingForGesture = true;
    const begin = () => {
        bgm.waitingForGesture = false;
        document.removeEventListener('pointerdown', begin, true);
        document.removeEventListener('keydown', begin, true);
        if (settings.bgm) startBgm();
    };
    document.addEventListener('pointerdown', begin, true);
    document.addEventListener('keydown', begin, true);
}

// ===================================================================
// Settings
// ===================================================================
const NUMBER_FORMATS = { jp: t('日本式 (1.2億)'), sci: t('指数 (1.2e8)') };

function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* storage unavailable */ }
    applySettings();
    renderSettings();
    render();
}

function applySettings() {
    document.body.classList.toggle('reduced', settings.reduceEffects);
    updateBgm();
}

function toggleSetting(key) {
    settings[key] = !settings[key];
    saveSettings();
}

// The language is read once at startup (js/i18n.js), so switching saves and reloads the page
function toggleLanguage() {
    settings.lang = LANG === 'ja' ? 'en' : 'ja';
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* storage unavailable */ }
    saveGame(true);
    location.reload();
}

function cycleNumberFormat() {
    settings.numberFormat = settings.numberFormat === 'jp' ? 'sci' : 'jp';
    saveSettings();
}

// --- Home screen install (PWA) ---
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // show our own button instead of the browser's banner
    installPrompt = e;
    renderSettings();
});
window.addEventListener('appinstalled', () => {
    installPrompt = null;
    notify(t('ホーム画面に追加しました！'), "📱");
    renderSettings();
});

function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function installApp() {
    if (!installPrompt) return;
    installPrompt.prompt();
    installPrompt.userChoice.finally(() => { installPrompt = null; renderSettings(); });
}

function renderSettings() {
    const installBtn = document.getElementById('install-btn');
    const installDesc = document.getElementById('install-desc');
    installBtn.style.display = installPrompt ? '' : 'none';
    if (isStandalone()) installDesc.textContent = t('ホーム画面から起動しています。');
    else if (!installPrompt) installDesc.textContent = t('ブラウザのメニュー(iPhoneは共有ボタン)から「ホーム画面に追加」を選ぶと、アプリのように全画面で起動でき、電波がなくても遊べます。');

    const setToggle = (id, on) => {
        const btn = document.getElementById(id);
        btn.classList.toggle('on', on);
        btn.textContent = on ? 'ON' : 'OFF';
    };
    setToggle('set-sound', settings.sound);
    setToggle('set-bgm', settings.bgm);
    setToggle('set-reduce', settings.reduceEffects);
    document.getElementById('set-numfmt').textContent = NUMBER_FORMATS[settings.numberFormat];
    document.getElementById('set-lang').textContent = LANG === 'ja' ? '日本語' : 'English';
}

// ===================================================================
// Save export / import
// ===================================================================
const MAIN_SAVE_KEY = 'echizenSobaSaveV2_2';

function encodeSave(json) {
    return btoa(unescape(encodeURIComponent(json)));
}

function decodeSave(code) {
    const text = code.trim();
    if (text.startsWith('{')) return JSON.parse(text);
    return JSON.parse(decodeURIComponent(escape(atob(text.replace(/\s+/g, '')))));
}

function getExportCode() {
    if (state.isChallengeRun) {
        notify(t('挑戦中は書き出しできません。先に挑戦をクリアか中断してください。'), "⚔️");
        return null;
    }
    saveGame(true);
    return encodeSave(localStorage.getItem(MAIN_SAVE_KEY));
}

function exportSave() {
    const code = getExportCode();
    if (!code) return;
    const area = document.getElementById('save-code');
    area.value = code;
    area.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code)
            .then(() => notify(t('セーブデータをコピーしました。メモ帳などに貼り付けて保管してください。'), "📋"))
            .catch(() => notify(t('セーブデータを書き出しました。表示された文字列をコピーしてください。'), "📋"));
    } else {
        notify(t('セーブデータを書き出しました。表示された文字列をコピーしてください。'), "📋");
    }
}

function downloadSave() {
    const code = getExportCode();
    if (!code) return;
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `echizen-soba-save-${stamp}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(t('セーブデータをファイルに保存しました。'), "💾");
}

function importSave(code) {
    if (!code || !code.trim()) {
        notify(t('読み込むセーブデータを貼り付けてください。'), "📥");
        return;
    }
    let data;
    try {
        data = decodeSave(code);
    } catch (e) {
        data = null;
    }
    if (!data || typeof data !== 'object' || typeof data.soba !== 'number' || typeof data.buildings !== 'object') {
        notify(t('セーブデータを読み取れませんでした。文字列が途中で切れていないか確認してください。'), "⚠️", true);
        return;
    }
    const summary = t('累計 {0} 杯 / 転生 {1} 回 / 実績 {2} 個', fmt(data.allTimeSoba || 0), data.prestigeCount || 0, (data.achievements || []).length);
    if (!confirm(t('このセーブデータを読み込みますか？\n{0}\n\n今の進行状況は上書きされます(挑戦中のデータも破棄されます)。', summary))) return;
    isResetting = true; // stop autosaves from overwriting the imported data before the reload
    delete data.isChallengeRun;
    localStorage.setItem(MAIN_SAVE_KEY, JSON.stringify(data));
    localStorage.removeItem('echizenSobaChallengeBackup');
    localStorage.removeItem('echizenSobaChallengeState');
    location.reload();
}

function importSaveFile(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => importSave(String(reader.result));
    reader.onerror = () => notify(t('ファイルを読み込めませんでした。'), "⚠️", true);
    reader.readAsText(file);
}

// ===================================================================
// Selling buildings
// ===================================================================
function setShopMode(mode) {
    shopMode = mode;
    render();
}

function getSellQuantity(b) {
    const owned = state.buildings[b.id] || 0;
    return buyAmount === 'max' ? owned : Math.min(buyAmount, owned);
}

function getSellRefund(b, quantity) {
    const params = getBuildingCostParams();
    const owned = state.buildings[b.id] || 0;
    let total = 0;
    for (let i = 0; i < quantity; i++) total += getBuildingCost(b, owned - 1 - i, params);
    return Math.floor(total * SELL_REFUND_RATE);
}

function sellBuilding(id) {
    const b = BUILDINGS.find(x => x.id === id);
    const quantity = getSellQuantity(b);
    if (quantity <= 0) return;
    const refund = getSellRefund(b, quantity);
    state.soba += refund;
    state.buildings[id] -= quantity;
    state.buildingsSold += quantity;
    playSound('buy');
    calculateCps();
    render();
}



// ===================================================================
// Customer orders: make N soba within a time limit for money and reputation
// ===================================================================
function getBaseCps() {
    // Production without a running fever, so orders and rewards don't scale off a temporary buff
    return buffMult > 0 ? cps / buffMult : cps;
}

// Soba made since the order arrived. Measured on this life's total, not the all-time total: after
// many prestiges the all-time total is so large that a new run's small gains vanish in floating
// point when added to it, and the order could never progress.
function getOrderProgress(order) {
    return Math.max(0, state.totalSoba - order.startTotal);
}

function orderTick(now) {
    if (state.pendingRebirth) return; // between lives, in the sky
    if (state.activeOrder) {
        const order = state.activeOrder;
        // Deadline first: production credited in one lump after it (time away, a background tab)
        // must not complete an order that had already expired
        if (now >= order.deadline) failOrder();
        else if (getOrderProgress(order) >= order.target) completeOrder();
        return;
    }
    if (!state.nextOrderTime) { state.nextOrderTime = now + ORDER_FIRST_DELAY; return; }
    if (now < state.nextOrderTime || getBaseCps() <= 0) return;
    startOrder(now);
}

function getReputationMax() {
    return state.heavenlyUpgrades.includes('heav_23') ? 150 : REPUTATION_MAX;
}

function scheduleNextOrder() {
    const gapMult = state.heavenlyUpgrades.includes('heav_24') ? 0.5 : 1;
    state.nextOrderTime = Date.now() + (ORDER_MIN_GAP + Math.random() * (ORDER_MAX_GAP - ORDER_MIN_GAP)) * gapMult;
}

function getOrderCustomer(order) {
    const event = order.event && EVENTS.find(e => e.id === order.event);
    return event ? event.customer : ORDER_CUSTOMERS[order.customer];
}

function startOrder(now) {
    const customerIdx = Math.floor(Math.random() * ORDER_CUSTOMERS.length);
    // During an event, about half the customers are the event's own, with double rewards
    const event = getActiveEvent();
    const eventOrder = !!event && Math.random() < 0.5;
    const customer = eventOrder ? event.customer : ORDER_CUSTOMERS[customerIdx];
    const baseCps = getBaseCps();
    const baseClick = clickPower / (clickBuffMult || 1);
    const duration = Math.round((60 + Math.random() * 60) * getRegionEffectMult('orderTime'));
    // Idle production alone falls a little short: steady clicking (about 3 per second), buying
    // buildings or a golden soba closes the gap. Tuned with a simulation to succeed most of the time.
    const target = Math.max(200, baseCps * duration * (1 + Math.random() * 0.15) + baseClick * duration * 1.5);
    // Was 2x the time limit's production with a floor of 500, worth far more than the shop at the start
    const reward = Math.max(50, baseCps * duration * ORDER_REWARD_MULT) * (state.heavenlyUpgrades.includes('heav_23') ? 2 : 1) * (eventOrder ? 2 : 1);
    state.activeOrder = { customer: customerIdx, target, reward, startTotal: state.totalSoba, deadline: now + duration * 1000 };
    if (eventOrder) state.activeOrder.event = event.id;
    notify(t('{0}から注文！{1}秒以内に{2}杯を作ろう。', customer.name, duration, fmt(target)), customer.icon, true);
    playSound('order');
}

function completeOrder() {
    const order = state.activeOrder;
    const customer = getOrderCustomer(order);
    if (order.event) state.eventOrders[order.event] = (state.eventOrders[order.event] || 0) + 1;
    state.soba += order.reward;
    state.totalSoba += order.reward;
    state.allTimeSoba += order.reward;
    state.ordersCompleted++;
    progressDaily('order');
    rollTopping('order');
    const repUp = state.reputation < getReputationMax();
    state.reputation = Math.min(getReputationMax(), state.reputation + 1);
    state.activeOrder = null;
    scheduleNextOrder();
    calculateCps();
    notify(t('{0}の注文を達成！報酬 {1} 杯', customer.name, fmt(order.reward)) + (repUp ? t('・評判+1') : ''), "🎉", true);
    playSound('order');
}

function failOrder() {
    const customer = getOrderCustomer(state.activeOrder);
    state.ordersFailed++;
    state.activeOrder = null;
    scheduleNextOrder();
    notify(t('{0}の注文は時間切れ…。次は頑張ろう。', customer.name), "⌛");
    playSound('fail');
}

function declineOrder() {
    if (!state.activeOrder) return;
    state.activeOrder = null;
    scheduleNextOrder();
    notify(t('注文を断りました。'), "🙇");
    render();
}

function renderOrderBanner() {
    const banner = document.getElementById('order-banner');
    const order = state.activeOrder;
    if (!order) { banner.style.display = 'none'; return; }
    const customer = getOrderCustomer(order);
    const made = getOrderProgress(order);
    const ratio = Math.min(1, made / order.target);
    const secLeft = Math.max(0, Math.ceil((order.deadline - Date.now()) / 1000));
    banner.style.display = 'block';
    document.getElementById('order-customer').textContent = `${customer.icon} ` + t('{0}の注文', customer.name) + (order.event ? t(' (限定・報酬2倍)') : '');
    document.getElementById('order-bar-fill').style.width = (ratio * 100).toFixed(1) + '%';
    // Will idle production alone make it in time?
    const onPace = getBaseCps() * secLeft >= order.target - made;
    document.getElementById('order-progress').textContent = t('{0} / {1} 杯', fmt(made), fmt(order.target))
        + ' ' + (onPace ? t('✅ このままで間に合う') : t('👆 クリックで追い込もう'));
    const timeEl = document.getElementById('order-time');
    timeEl.textContent = t('残り {0} 秒', secLeft);
    timeEl.className = secLeft <= 15 ? 'urgent' : '';
}

// ===================================================================
// Progress card: a 1200x630 image of the player's progress to save or share
// ===================================================================
const SHARE_BACKGROUNDS = [['#3d2206', '#120a02'], ['#4a2a08', '#140b02'], ['#243240', '#0b0f14'], ['#0f2b45', '#050c16'], ['#2a1450', '#07031a'], ['#4a0f3a', '#100310']];

function buildShareCanvas() {
    const W = 1200, H = 630;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    const [c1, c2] = SHARE_BACKGROUNDS[Math.max(0, currentStageIdx)] || SHARE_BACKGROUNDS[0];
    const bg = g.createRadialGradient(W * 0.3, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.75);
    bg.addColorStop(0, c1); bg.addColorStop(1, c2);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#f5c842'; g.lineWidth = 6; g.strokeRect(18, 18, W - 36, H - 36);

    const font = (size, weight = 700) => `${weight} ${size}px "Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif`;
    g.textBaseline = 'middle';
    g.fillStyle = '#f5c842'; g.font = font(44, 900);
    g.fillText(t('越前そばクリッカー'), 60, 80);
    g.fillStyle = '#c9a26b'; g.font = font(26);
    const stage = SHOP_STAGES[Math.max(0, currentStageIdx)];
    g.fillText(`${stage ? stripEmoji(stage.name) : ''}　` + t('転生 {0} 回目', state.prestigeCount), 60, 130);

    if (SHARE_BOWL_IMG && SHARE_BOWL_IMG.complete) g.drawImage(SHARE_BOWL_IMG, 90, 220, 240, 240);

    const playSec = Math.floor((Date.now() - state.startTime) / 1000);
    const rows = [
        [t('累計生産'), t('{0} 杯', fmt(state.allTimeSoba))],
        [t('毎秒'), t('{0} 杯', fmt(getBaseCps()))],
        [t('越前魂'), t('{0} 個', fmt(state.souls))],
        [t('実績'), `${state.achievements.length} / ${ACHIEVEMENTS.length}`],
        [t('在来種図鑑'), `${state.farm.discovered.length} / ${CROPS.length}`],
        [t('福井の支店'), `${state.regions.length} / ${REGIONS.length}`],
        [t('プレイ時間'), t('{0}時間{1}分', Math.floor(playSec / 3600), Math.floor((playSec % 3600) / 60))]
    ];
    rows.forEach(([label, value], i) => {
        const y = 200 + i * 52;
        g.fillStyle = '#c9a26b'; g.font = font(26);
        g.fillText(label, 420, y);
        g.fillStyle = '#f5e6c8'; g.font = font(34, 900);
        g.fillText(value, 640, y);
    });
    if (location.protocol.startsWith('http')) {
        g.fillStyle = 'rgba(245,230,200,0.55)'; g.font = font(20, 400);
        g.fillText(location.host + location.pathname, 60, H - 50);
    }
    return canvas;
}

function openShareDialog() {
    let url;
    try { url = buildShareCanvas().toDataURL('image/png'); } catch (e) { notify(t('画像を作れませんでした。'), "⚠️"); return; }
    const canShare = !!(navigator.canShare && navigator.share);
    showModal(`
        <div class="modal-title">📸 ${t('進み具合をシェア')}</div>
        <img src="${url}" alt="${t('進み具合の画像')}" style="width:100%; border-radius:8px; margin:12px 0; border:1px solid var(--border)">
        <div class="btn-row" style="justify-content:center">
            <button class="action-btn" onclick="downloadShareImage()">💾 ${t('画像を保存')}</button>
            ${canShare ? `<button class="action-btn" onclick="shareProgressImage()">📤 ${t('シェア')}</button>` : ''}
            <button class="action-btn" onclick="closeModal()">${t('閉じる')}</button>
        </div>
    `);
}

function downloadShareImage() {
    const a = document.createElement('a');
    a.href = buildShareCanvas().toDataURL('image/png');
    a.download = `echizen-soba-${localDateStr(new Date())}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
}

function shareProgressImage() {
    buildShareCanvas().toBlob(blob => {
        const file = new File([blob], 'echizen-soba.png', { type: 'image/png' });
        const data = { files: [file], text: t('越前そばクリッカーで累計{0}杯のそばを打ちました！', fmt(state.allTimeSoba)) };
        if (navigator.canShare && navigator.canShare(data)) {
            navigator.share(data).catch(() => { /* cancelled */ });
        } else {
            downloadShareImage();
        }
    }, 'image/png');
}

// ===================================================================
// Limited-time events: announcement once per run of each event, falling decorations
// ===================================================================
function checkEventAnnounce() {
    if (state.isChallengeRun || isResetting) return;
    const event = getActiveEvent();
    if (!event) return;
    const info = getEventInfo(event);
    if (state.eventsSeen.includes(info.key)) return;
    state.eventsSeen.push(info.key);
    showModal(`
        <div class="hint-icon">${event.icon}</div>
        <div class="modal-title">${t('{0} 開催中！', event.name)}</div>
        <div class="hint-text">${event.desc}<br>${t('期間中(あと{0}日)は全生産+10%。限定のお客さん「{1}」から報酬2倍の注文が届きます。<br>限定の注文を{2}回達成すると、イベントの実績がもらえます。', info.daysLeft, event.customer.icon + ' ' + event.customer.name, EVENT_ORDER_GOAL)}</div>
        <button class="action-btn" style="background:var(--accent); color:#1a0f00; border-color:var(--accent); min-width:140px" onclick="closeModal()">${t('楽しむ！')}</button>
    `);
    playSound('golden');
}

function spawnEventParticle() {
    const event = getActiveEvent();
    if (!event || settings.reduceEffects || document.hidden) return;
    const layer = document.getElementById('event-particles');
    const el = document.createElement('span');
    el.className = 'event-particle';
    el.textContent = event.particle;
    el.style.left = (Math.random() * 96) + '%';
    el.style.fontSize = (14 + Math.random() * 14) + 'px';
    const duration = 7 + Math.random() * 5;
    el.style.animationDuration = duration + 's';
    layer.appendChild(el);
    setTimeout(() => el.remove(), duration * 1000);
}
setInterval(spawnEventParticle, 1400);

// ===================================================================
// Soba farm
// ===================================================================
function getFarmSize() {
    return state.farm.discovered.includes('ono') ? 4 : 3;
}

function isPlotActive(i) {
    const size = getFarmSize();
    return Math.floor(i / FARM_MAX_SIZE) < size && i % FARM_MAX_SIZE < size;
}

function getCrop(id) {
    return CROPS.find(c => c.id === id);
}

function getCropGrowMs(crop) {
    const heavenly = state.heavenlyUpgrades.includes('heav_25') ? 1.5 : 1;
    return crop.growMin * 60000 / (getRegionEffectMult('farmSpeed') * heavenly);
}

function getPlotProgress(plot) {
    return Math.min(1, (Date.now() - plot.plantedAt) / getCropGrowMs(getCrop(plot.crop)));
}

function isPlotMature(plot) {
    return !!plot && getPlotProgress(plot) >= 1;
}

function getFarmEffectBonus(type) {
    let bonus = 0;
    state.farm.plots.forEach((plot, i) => {
        if (!plot || !isPlotActive(i) || !isPlotMature(plot)) return;
        const crop = getCrop(plot.crop);
        if (crop.effect.type === type) bonus += crop.effect.value;
    });
    return bonus;
}

function getFarmCpsMult() {
    // Mature crops' production bonus, plus a permanent +2% for every strain discovered beyond the first
    return (1 + getFarmEffectBonus('cps')) * (1 + (state.farm.discovered.length - 1) * 0.02);
}

function getSeedCost(crop) {
    return Math.max(crop.minCost, getBaseCps() * crop.costSec);
}

function selectSeed(id) {
    selectedSeed = id;
    renderFarm();
}

function plantSeed(i) {
    const crop = getCrop(selectedSeed);
    if (!crop || !state.farm.discovered.includes(crop.id)) return;
    const cost = getSeedCost(crop);
    if (state.soba < cost) {
        notify(t('{0}の種を買うには {1} 杯必要です。', crop.name, fmt(cost)), "🌱");
        return;
    }
    state.soba -= cost;
    state.farm.plots[i] = { crop: crop.id, plantedAt: Date.now() };
    playSound('buy');
    render();
}

function getHarvestAmount(crop) {
    const mult = state.heavenlyUpgrades.includes('heav_26') ? 2 : 1;
    return Math.max(crop.minCost * 2, getBaseCps() * crop.harvestSec) * mult;
}

function harvestPlot(i, silent) {
    const plot = state.farm.plots[i];
    if (!isPlotMature(plot)) return 0;
    const crop = getCrop(plot.crop);
    const gain = getHarvestAmount(crop);
    state.soba += gain;
    state.totalSoba += gain;
    state.allTimeSoba += gain;
    state.farm.plots[i] = null;
    state.farm.harvests++;
    progressDaily('harvest');
    if (Math.random() < TOPPING_HARVEST_CHANCE) rollTopping('harvest');
    if (!silent) {
        notify(t('{0}を収穫！{1} 杯を獲得。', crop.name, fmt(gain)), crop.icon);
        playSound('harvest');
        calculateCps();
        render();
    }
    return gain;
}

function harvestAll() {
    let total = 0, count = 0;
    state.farm.plots.forEach((plot, i) => {
        if (isPlotActive(i) && isPlotMature(plot)) { total += harvestPlot(i, true); count++; }
    });
    if (count === 0) { notify(t('実っている作物はまだありません。'), "🌱"); return; }
    notify(t('{0}株をまとめて収穫！{1} 杯を獲得。', count, fmt(total)), "🧺");
    playSound('harvest');
    calculateCps();
    render();
}

function onPlotTap(i) {
    const plot = state.farm.plots[i];
    if (!plot) plantSeed(i);
    else if (isPlotMature(plot)) harvestPlot(i);
}

function getMatureNeighbors(i) {
    const r = Math.floor(i / FARM_MAX_SIZE), c = i % FARM_MAX_SIZE;
    const found = [];
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (!dr && !dc) continue;
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nc < 0 || nr >= FARM_MAX_SIZE || nc >= FARM_MAX_SIZE) continue;
            const j = nr * FARM_MAX_SIZE + nc;
            if (isPlotActive(j) && isPlotMature(state.farm.plots[j])) found.push(state.farm.plots[j].crop);
        }
    }
    return found;
}

let lastFarmMutationCheck = 0;

function farmTick(now) {
    // Cross-breeding: an empty plot next to the right mature parents may sprout a new strain
    if (now - lastFarmMutationCheck < 3000) return;
    lastFarmMutationCheck = now;
    state.farm.plots.forEach((plot, i) => {
        if (plot || !isPlotActive(i)) return;
        const neighbors = getMatureNeighbors(i);
        if (neighbors.length < 2) return;
        for (const recipe of CROP_RECIPES) {
            const [a, b] = recipe.parents;
            const ok = a === b
                ? neighbors.filter(n => n === a).length >= 2
                : neighbors.includes(a) && neighbors.includes(b);
            if (!ok || Math.random() >= recipe.chance * (state.heavenlyUpgrades.includes('heav_26') ? 2 : 1)) continue;
            state.farm.plots[i] = { crop: recipe.child, plantedAt: now };
            const crop = getCrop(recipe.child);
            if (!state.farm.discovered.includes(crop.id)) {
                state.farm.discovered.push(crop.id);
                notify(t('新種発見！そば畑に「{0}」が芽吹いた！(全生産+2%)', crop.name), crop.icon, true);
                playSound('achieve');
                if (crop.id === 'ono') notify(t('そば畑が4×4に広がった！'), "🌾");
            } else {
                notify(t('そば畑に{0}が芽吹いた。', crop.name), crop.icon);
            }
            break;
        }
    });
}

function formatDuration(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return t('{0}時間{1}分', h, m);
    if (m > 0) return t('{0}分{1}秒', m, s);
    return t('{0}秒', s);
}

function renderFarm() {
    if (activeView !== 'farm') return;
    const size = getFarmSize();
    const farmSig = [
        selectedSeed, size, state.farm.discovered.join(),
        CROPS.filter(c => state.farm.discovered.includes(c.id)).map(c => fmt(getSeedCost(c)) + (state.soba >= getSeedCost(c))).join(),
        state.farm.plots.map(pl => pl ? pl.crop + Math.floor(getPlotProgress(pl) * 50) : '-').join()
    ].join('|');
    if (!hasChanged('farm', farmSig)) return;

    const seeds = document.getElementById('farm-seeds');
    seeds.innerHTML = '';
    CROPS.filter(c => state.farm.discovered.includes(c.id)).forEach(crop => {
        const cost = getSeedCost(crop);
        const div = document.createElement('div');
        div.className = `seed-btn ${selectedSeed === crop.id ? 'selected' : ''} ${state.soba < cost ? 'poor' : ''}`;
        div.innerHTML = `<span style="font-size:18px">${crop.icon}</span><span>${crop.name}<br><span class="seed-cost">🍜 ${fmt(cost)}</span></span>`;
        div.onpointerdown = (e) => { e.preventDefault(); selectSeed(crop.id); };
        div.onmouseenter = (e) => showTooltip(e, crop.name, `${crop.desc}<br>${t('成長: {0}', formatDuration(getCropGrowMs(crop)))}<br>${crop.effectDesc}`, cost);
        div.onmouseleave = hideTooltip;
        seeds.appendChild(div);
    });

    const grid = document.getElementById('farm-grid');
    grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    grid.innerHTML = '';
    state.farm.plots.forEach((plot, i) => {
        if (!isPlotActive(i)) return;
        const div = document.createElement('div');
        if (!plot) {
            div.className = 'farm-plot empty';
            div.textContent = '＋';
            div.onmouseenter = (e) => showTooltip(e, t('空き地'), t('選んだ種をタップで植えられます。<br>実った作物の隣では新種が芽吹くことも。'), 0);
        } else {
            const crop = getCrop(plot.crop);
            const progress = getPlotProgress(plot);
            const mature = progress >= 1;
            div.className = `farm-plot ${mature ? 'mature' : 'growing'}`;
            div.innerHTML = `<span class="plot-icon">${crop.icon}</span>` +
                (mature ? '' : `<div class="plot-bar"><div style="width:${(progress * 100).toFixed(1)}%"></div></div>`);
            // Computed on hover: the grid is only rebuilt every 2% of growth
            div.onmouseenter = (e) => showTooltip(e, crop.name, isPlotMature(plot)
                ? `${t('実りました！タップで収穫(約{0}杯)', fmt(getHarvestAmount(crop)))}<br>${crop.effectDesc}`
                : t('成長中… あと{0}', formatDuration(getCropGrowMs(crop) * (1 - getPlotProgress(plot)))), 0);
        }
        div.onpointerdown = (e) => { e.preventDefault(); onPlotTap(i); };
        div.onmouseleave = hideTooltip;
        grid.appendChild(div);
    });

    document.getElementById('farm-dex-count').textContent = `${state.farm.discovered.length}/${CROPS.length}`;
    const dex = document.getElementById('farm-dex');
    dex.innerHTML = '';
    CROPS.forEach(crop => {
        const found = state.farm.discovered.includes(crop.id);
        const recipe = CROP_RECIPES.find(r => r.child === crop.id);
        let desc;
        if (found) desc = `${crop.desc}<br><span style="color:#9ccc65">${crop.effectDesc}</span>`;
        else if (recipe && recipe.parents.every(p => state.farm.discovered.includes(p))) {
            const [a, b] = recipe.parents.map(p => getCrop(p).name);
            desc = a === b ? t('ヒント: 実った{0}を2株の隣の空き地に芽吹くらしい…', a) : t('ヒント: 実った{0}と{1}の隣の空き地に芽吹くらしい…', a, b);
        } else desc = t('まだ誰も知らない在来種。');
        const div = document.createElement('div');
        div.className = 'dex-item';
        div.innerHTML = `
            <div class="dex-icon" style="${found ? '' : 'filter:grayscale(1) brightness(0.4)'}">${found ? crop.icon : '❓'}</div>
            <div><div class="dex-name">${found ? crop.name : t('？？？')}</div><div class="dex-desc">${desc}</div></div>
        `;
        dex.appendChild(div);
    });
}

// ===================================================================
// Daily login bonus
// ===================================================================
function localDateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function checkLoginBonus() {
    if (state.isChallengeRun || isResetting) return;
    const now = new Date();
    const today = localDateStr(now);
    if (state.lastLoginDay === today) return;
    if (!state.lastLoginDay && state.allTimeSoba === 0) {
        // Very first launch: the welcome hint is enough; the streak starts today and pays out tomorrow
        state.lastLoginDay = today;
        state.loginStreak = state.bestLoginStreak = 1;
        return;
    }
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    state.loginStreak = state.lastLoginDay === localDateStr(yesterday) ? state.loginStreak + 1 : 1;
    state.lastLoginDay = today;
    state.bestLoginStreak = Math.max(state.bestLoginStreak, state.loginStreak);

    const day = ((state.loginStreak - 1) % 7) + 1;
    const reward = Math.max(100 * day, getBaseCps() * 600 * day);
    state.soba += reward;
    state.totalSoba += reward;
    state.allTimeSoba += reward;
    const lumpBonus = day === 7;
    if (lumpBonus) { state.lumps++; state.totalLumps++; }
    saveGame(true);
    showLoginBonusModal(day, reward, lumpBonus);
}

function showLoginBonusModal(day, reward, lumpBonus) {
    let cells = '';
    for (let d = 1; d <= 7; d++) {
        const cls = d < day ? 'done' : (d === day ? 'today' : '');
        cells += `<div class="login-day ${cls}"><span class="ld-icon">${d === 7 ? '🎁' : (d <= day ? '🍜' : '·')}</span>${t('{0}日目', d)}</div>`;
    }
    showModal(`
        <div class="modal-title">🎁 ${t('ログインボーナス')}</div>
        <div style="font-size:13px; color:var(--muted)">${t('連続 {0} 日目のご来店、ありがとうございます！', state.loginStreak)}</div>
        <div class="login-days">${cells}</div>
        <div style="font-size:18px; font-weight:900; color:var(--accent); margin-bottom:4px">+${t('{0} 杯', fmt(reward))}</div>
        ${lumpBonus ? `<div style="font-size:13px; margin-bottom:4px">${t('＋ 🍡 そば粉の塊 1個')}</div>` : ''}
        <div style="font-size:11px; color:var(--muted); margin-bottom:16px">${t('毎日遊ぶと報酬が増え、7日目には特別なおまけがもらえます。')}</div>
        <button class="prestige-btn" style="margin:0; padding:12px; background:linear-gradient(135deg,#6b4a00,#2a1800); border-color:var(--accent)" onclick="closeModal()">${t('受け取る')}</button>
    `);
    playSound('golden');
}

const modalQueue = [];

function isModalOpen() {
    return document.getElementById('modal-overlay').style.display === 'flex';
}

function showModal(html) {
    // One dialog at a time: later ones (e.g. a hint right after the login bonus) wait their turn
    if (isModalOpen()) { modalQueue.push(html); return; }
    document.getElementById('modal-box').innerHTML = html;
    document.getElementById('modal-overlay').style.display = 'flex';
}

function closeModal() {
    document.getElementById('modal-overlay').style.display = 'none';
    if (modalQueue.length) showModal(modalQueue.shift());
}

// ===================================================================
// Visual growth: scenery stages, buff display, purchase pops
// ===================================================================
// Each stage has its own backdrop, a glow behind the bowl and a row of scenery along the bottom
const SHOP_STAGES = [
    { min: 0, name: '🏮 小さなそば屋', bg: 'radial-gradient(circle at center, #2a1800 0%, #1a0f00 100%)', halo: 'rgba(245,200,66,0.18)', scenery: ['ine', 'house', 'shop', 'house', 'ine'] },
    { min: 1e6, name: '🏘️ 越前の人気店', bg: 'radial-gradient(circle at 50% 40%, #3d2206 0%, #1a0f00 100%)', halo: 'rgba(255,170,60,0.24)', scenery: ['koinobori', 'house', 'shop', 'castle', 'house', 'shop', 'koinobori'] },
    { min: 1e9, name: '🏙️ そばの街', bg: 'radial-gradient(circle at 50% 40%, #243240 0%, #120d08 100%)', halo: 'rgba(120,200,255,0.2)', scenery: ['house', 'building', 'shop', 'castle', 'building', 'factory', 'house'] },
    { min: 1e15, name: '🌍 世界に広がるそば', bg: 'radial-gradient(circle at 50% 40%, #0f2b45 0%, #07121f 100%)', stars: true, halo: 'rgba(80,200,255,0.24)', scenery: ['tower', 'building', 'castle', 'shrine', 'bridge', 'building'] },
    { min: 1e21, name: '🌌 宇宙そば時代', bg: 'radial-gradient(circle at 50% 40%, #2a1450 0%, #0a0518 100%)', stars: true, halo: 'rgba(190,120,255,0.26)', scenery: ['satellite', 'planet', 'moon', 'rocket', 'galaxy'] },
    { min: 1e27, name: '♾️ 概念のそば', bg: 'radial-gradient(circle at 50% 40%, #4a0f3a 0%, #12030e 100%)', stars: true, halo: 'rgba(255,110,200,0.28)', scenery: ['dimension', 'infinity', 'owarinaki', 'infinity', 'dimension'] }
];
SHOP_STAGES.forEach(st => { st.name = t(st.name); });
let currentStageIdx = -1;

function renderStage() {
    let idx = 0;
    SHOP_STAGES.forEach((st, i) => { if (state.totalSoba >= st.min) idx = i; });
    if (idx === currentStageIdx) return;
    const grew = currentStageIdx >= 0 && idx > currentStageIdx;
    currentStageIdx = idx;
    const stage = SHOP_STAGES[idx];
    const panel = document.getElementById('left-panel');
    panel.style.setProperty('--stage-bg', stage.bg);
    panel.style.setProperty('--stage-halo', stage.halo);
    panel.classList.toggle('starry', !!stage.stars);
    document.getElementById('stage-label').textContent = stage.name;
    document.getElementById('stage-scenery').innerHTML = stage.scenery
        .map((s, i) => `<span style="animation-delay:${(i * 0.37).toFixed(2)}s">${iconHTML(s)}</span>`).join('');
    if (grew) {
        notify(t('お店が成長した！「{0}」', stage.name), "🎊", true);
        showCelebration('🎊', t('お店が成長した！'), stage.name, 'stage');
        playSound('achieve');
    }
}

// A short full-screen moment for big milestones (shop stage, prestige, divinity); skipped with reduced effects
function showCelebration(icon, title, sub, kind) {
    if (settings.reduceEffects) return;
    const el = document.createElement('div');
    el.className = `celebration ${kind}`;
    el.innerHTML = `<div class="celebration-icon">${icon}</div><div class="celebration-title">${title}</div><div class="celebration-sub">${sub}</div>`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2800);
    const rect = document.getElementById('left-panel').getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, kind === 'divine' ? ['✨', '🌟', '💫'] : ['🎊', '✨', '🍜'], 18);
}

// Emoji bursting outward from a point (golden soba catches, celebrations)
function spawnBurst(x, y, emojis, count = 10) {
    if (settings.reduceEffects) return;
    for (let i = 0; i < count; i++) {
        const p = document.createElement('div');
        p.className = 'burst-particle';
        p.textContent = emojis[i % emojis.length];
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 60 + Math.random() * 70;
        p.style.left = x + 'px';
        p.style.top = y + 'px';
        p.style.setProperty('--dx', (Math.cos(angle) * dist).toFixed(0) + 'px');
        p.style.setProperty('--dy', (Math.sin(angle) * dist).toFixed(0) + 'px');
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 900);
    }
}

function renderBuffBar() {
    let html = '';
    if (buffMult > 1 && buffTimer > 0) html += `<span class="buff-chip">🔥 FEVER ×${buffMult} ${t('残り{0}秒', Math.ceil(buffTimer))}</span>`;
    if (clickBuffMult > 1 && clickBuffTimer > 0) html += `<span class="buff-chip click">👆 ${t('クリック')}×${clickBuffMult} ${t('残り{0}秒', Math.ceil(clickBuffTimer))}</span>`;
    if (buffMult < 1 && buffTimer > 0) html += `<span class="buff-chip curse">😈 ${t('呪い')} ×${buffMult} ${t('残り{0}秒', Math.ceil(buffTimer))}</span>`;
    if (danExam) html += `<span class="buff-chip dan">🥋 ${t('昇段試験')} ${Math.min(100, Math.floor(getDanExamMade() / danExam.goal * 100))}% ${t('残り{0}秒', Math.max(0, Math.ceil((danExam.endsAt - Date.now()) / 1000)))}</span>`;
    if (clickBuffMult < 1 && clickBuffTimer > 0) html += `<span class="buff-chip curse">🫨 ${t('しびれ')} ×${clickBuffMult} ${t('残り{0}秒', Math.ceil(clickBuffTimer))}</span>`;
    setHTMLIfChanged(document.getElementById('buff-bar'), html);
    document.getElementById('fever-overlay').classList.toggle('on', buffMult > 1);
}

function spawnBuyPop(buildingId, text) {
    if (settings.reduceEffects) return;
    const el = shopItemEls[buildingId];
    if (!el || !el.offsetParent) return;
    const rect = el.getBoundingClientRect();
    const pop = document.createElement('div');
    pop.className = 'buy-pop';
    pop.innerHTML = text; // our own markup: a number and an icon
    pop.style.left = (rect.right - 90) + 'px';
    pop.style.top = (rect.top + rect.height / 2 - 14) + 'px';
    document.body.appendChild(pop);
    setTimeout(() => pop.remove(), 800);
}

// ===================================================================
// First-time hints: a short explanation the first time each feature appears
// ===================================================================
function getViewDef(viewId) {
    for (const g of TAB_GROUPS) {
        const v = g.views.find(x => x.id === viewId);
        if (v) return v;
    }
    return null;
}

function viewUnlocked(viewId) {
    const v = getViewDef(viewId);
    return !!v && isViewUnlocked(v);
}

const HINTS = [
    { id: 'welcome', icon: '🍜', title: '越前そばクリッカーへようこそ！', text: '真ん中のそばをクリック(スペースキーでもOK)して、そばを打とう。<br>たまったそばでショップの「施設」を買うと、自動でそばが増えていきます。', when: () => state.allTimeSoba === 0 && state.clicks === 0 },
    { id: 'upgrade', icon: '⭐', title: 'アップグレードが登場', text: 'ショップの上段に並ぶアイコンは「アップグレード」。一度買えば、クリックや施設の効率がずっと上がります。<br>カーソルを合わせる(スマホは長押し)と効果が見られます。', when: () => state.allTimeSoba >= 50 },
    { id: 'order', icon: '📋', title: 'お客さんから注文が来た！', text: '左に出ている注文を制限時間内に達成すると、報酬と「評判」(全生産アップ)がもらえます。<br>クリックや施設の購入で追い込もう。失敗しても罰はありません。', when: () => !!state.activeOrder },
    { id: 'lump', view: 'lump', icon: '🍡', title: 'そば粉の塊が手に入った', text: '「育成 → 熟成」で、持っている施設を塊1個につき永続+1%強化できます。<br>塊は20分に1個、遊んでいない間もたまります。', when: () => state.totalLumps > 0 },
    { id: 'farm', view: 'farm', icon: '🌾', title: 'そば畑が解放された', text: '「育成 → そば畑」で種をまくと、現実の時間で育ちます。実っている間は効果が続き、収穫するとそばが手に入ります。<br>実った作物の隣の空き地には、福井の在来種が芽吹くことも…。', when: () => viewUnlocked('farm') },
    { id: 'shrine', view: 'shrine', icon: '⛩️', title: 'そばの祭壇が解放された', text: '「育成 → 祭壇」で、そばの精霊を2柱まで祀れます。<br>精霊は強い恩恵と引き換えにデメリットも持つので、組み合わせを考えよう。', when: () => viewUnlocked('shrine') },
    { id: 'map', view: 'map', icon: '🗾', title: '福井ご当地MAPが解放された', text: '「育成 → 地図」で、福井県内の各地に支店を出せます。<br>支店ごとに、その土地ならではの永続ボーナスがもらえます。', when: () => viewUnlocked('map') },
    { id: 'prestige', view: 'prestige', icon: '☁️', title: '転生できるようになった', text: '累計1兆杯に到達しました。転生すると施設やそばはリセットされますが、「越前魂」を得て全生産がずっと強化されます。<br>越前魂は多く貯めてから転生するほど多くもらえるので、急がなくても大丈夫です。', when: () => viewUnlocked('prestige') },
    { id: 'challenge', view: 'challenge', icon: '⚔️', title: '挑戦モードが解放された', text: '「転生 → 挑戦」で、特殊なルールのもとで目標を目指せます。今の進行状況は安全に退避されます。<br>クリアするごとに恒久ボーナス+3%。', when: () => viewUnlocked('challenge') },
    { id: 'daily', view: 'daily', icon: '📅', title: '今日のお題が登場', text: '「ショップ → 今日のお題」に、毎日3つのお題が出ます。<br>達成するとそばがもらえ、3つ全て達成するとそば粉の塊もおまけでもらえます。', when: () => viewUnlocked('daily') && !!state.daily },
    { id: 'story', view: 'story', icon: '📜', title: '物語が読めるようになった', text: 'お店の成長に合わせて、少しずつお話が進みます。<br>「記録 → 物語」で、これまでのお話をいつでも読み返せます。', when: () => state.storySeen.length >= 2 },
    { id: 'divinity', view: 'prestige', icon: '✨', title: '神格の儀が行えるようになった', text: '越前魂が1000個に達しました。「転生」タブの「神格の儀」では、越前魂と天界の力も含めて全てを捧げる代わりに「神徳」を得られます。<br>神徳1つにつき全生産+100%(1000個なら神徳10)。急ぐ必要はありません。', when: () => state.souls >= DIVINITY_MIN_SOULS }
];

function checkHints() {
    if (state.isChallengeRun || isResetting || isModalOpen()) return;
    if (!state.seenHints) state.seenHints = [];
    const hint = HINTS.find(h => !state.seenHints.includes(h.id) && h.when());
    if (!hint) return;
    state.seenHints.push(hint.id);
    const buttons = hint.view
        ? `<div class="btn-row" style="justify-content:center">
               <button class="action-btn" onclick="closeModal()">${t('あとで')}</button>
               <button class="action-btn" style="background:var(--accent); color:#1a0f00; border-color:var(--accent)" onclick="closeModal(); goToView('${hint.view}')">${t('見に行く')}</button>
           </div>`
        : `<button class="action-btn" style="background:var(--accent); color:#1a0f00; border-color:var(--accent); min-width:140px" onclick="closeModal()">${t('わかった')}</button>`;
    showModal(`
        <div class="hint-icon">${hint.icon}</div>
        <div class="modal-title">${t(hint.title)}</div>
        <div class="hint-text">${t(hint.text)}</div>
        ${buttons}
    `);
}

function goToView(viewId) {
    switchTab(viewId);
    // On phones the panels are stacked, so bring the tab into view
    if (window.innerWidth <= 900) document.getElementById('right-panel').scrollIntoView({ behavior: 'smooth' });
}

// ===================================================================
// Toppings and the menu (お品書き)
// ===================================================================

function getTopping(id) {
    return TOPPINGS.find(x => x.id === id);
}

function getToppingRarity(topping) {
    return TOPPING_RARITIES.find(r => r.id === topping.rarity);
}

function getDishLevel(id) {
    return state.pantry.dishes[id] || 0;
}

// Sum of every cooked dish's effect of one type (value per level x level)
function getDishEffectBonus(type) {
    const power = state.heavenlyUpgrades.includes('heav_37') ? 1.5 : 1;
    return DISHES.reduce((sum, d) => sum + (d.effect.type === type ? d.effect.value * getDishLevel(d.id) : 0), 0) * power;
}

function getPantryCpsMult() {
    return (1 + state.pantry.found.length * TOPPING_FIND_BONUS) * (1 + getDishEffectBonus('cps'));
}

// Ingredients needed to cook a dish up to its next level
function getDishCost(dish) {
    const next = getDishLevel(dish.id) + 1;
    const cost = {};
    Object.entries(dish.needs).forEach(([id, n]) => { cost[id] = n * next; });
    return cost;
}

function isDishVisible(dish) {
    // The secret dish shows once every other dish has been cooked at least once
    return !dish.secret || DISHES.every(d => d.secret || getDishLevel(d.id) > 0);
}

function canCookDish(dish) {
    if (!isDishVisible(dish) || getDishLevel(dish.id) >= DISH_MAX_LEVEL) return false;
    return Object.entries(getDishCost(dish)).every(([id, n]) => (state.pantry.items[id] || 0) >= n);
}

function getPantryBadge() {
    return DISHES.some(canCookDish) ? '🔥' : '';
}

function pickTopping(lucky) {
    const weights = TOPPING_RARITIES.map(r => lucky ? r.luckyWeight : r.weight);
    let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
    let rarity = TOPPING_RARITIES[TOPPING_RARITIES.length - 1];
    for (let i = 0; i < weights.length; i++) {
        if (roll < weights[i]) { rarity = TOPPING_RARITIES[i]; break; }
        roll -= weights[i];
    }
    const pool = TOPPINGS.filter(x => x.rarity === rarity.id);
    return pool[Math.floor(Math.random() * pool.length)];
}

// source: 'click' (small chance), or 'golden' / 'order' / 'harvest' (always one, with better odds except harvest)
function getToppingFindMult() {
    return (1 + getDishEffectBonus('find')) * (state.heavenlyUpgrades.includes('heav_36') ? 1.5 : 1);
}

function rollTopping(source, e) {
    if (source === 'click' && Math.random() >= TOPPING_CLICK_CHANCE * getToppingFindMult()) return null;
    const topping = pickTopping(source === 'golden' || source === 'order');
    giveTopping(topping.id, 1);
    const isNew = !state.pantry.found.includes(topping.id);
    if (isNew) {
        state.pantry.found.push(topping.id);
        calculateCps();
    }
    const rarity = getToppingRarity(topping);
    if (isNew) notify(t('新しい具材「{0}」を見つけた！({1})', topping.name, rarity.name), topping.icon, true);
    else notify(t('具材「{0}」を見つけた！(所持 {1})', topping.name, state.pantry.items[topping.id]), topping.icon);
    if (e && !settings.reduceEffects) {
        const pop = document.createElement('div');
        pop.className = 'topping-pop';
        pop.textContent = topping.icon;
        pop.style.left = (e.clientX + 10) + 'px';
        pop.style.top = (e.clientY - 50) + 'px';
        document.body.appendChild(pop);
        setTimeout(() => pop.remove(), 1200);
    }
    if (activeView === 'pantry') renderPantry();
    return topping;
}

function giveTopping(id, n) {
    state.pantry.items[id] = (state.pantry.items[id] || 0) + n;
    state.pantry.finds += n;
}

function cookDish(id) {
    const dish = DISHES.find(d => d.id === id);
    if (!dish || !canCookDish(dish)) return false;
    Object.entries(getDishCost(dish)).forEach(([tid, n]) => { state.pantry.items[tid] -= n; });
    state.pantry.dishes[id] = getDishLevel(id) + 1;
    calculateCps();
    playSound('order');
    const lv = getDishLevel(id);
    notify(t('「{0}」を作った！Lv.{1}になりました。', dish.name, lv), dish.icon, true);
    if (lv === 1 && !settings.reduceEffects) showCelebration(dish.icon, t('新しいお品書き'), dish.name);
    checkAchievements();
    render();
    renderPantry();
    return true;
}

function getDishEffectText(dish, level) {
    const pct = Math.round(dish.effect.value * level * 100 * (state.heavenlyUpgrades.includes('heav_37') ? 1.5 : 1));
    const label = {
        cps: t('全生産 +{0}%', pct),
        click: t('クリックパワー +{0}%', pct),
        golden: t('ゴールデンそば等の報酬 +{0}%', pct),
        find: t('具材の見つかりやすさ +{0}%', pct)
    }[dish.effect.type];
    return label;
}

// After a challenge run: toppings found and dishes cooked there join the main save
function mergePantryInto(target, run) {
    if (!run) return;
    Object.entries(run.items).forEach(([id, n]) => { target.items[id] = (target.items[id] || 0) + n; });
    run.found.forEach(id => { if (!target.found.includes(id)) target.found.push(id); });
    Object.entries(run.dishes).forEach(([id, lv]) => { target.dishes[id] = Math.min(DISH_MAX_LEVEL, (target.dishes[id] || 0) + lv); });
    target.finds += run.finds;
}

function renderPantry() {
    if (activeView !== 'pantry') return;
    const p = state.pantry;
    const sig = JSON.stringify([p.items, p.found, p.dishes]);
    if (!hasChanged('pantry', sig)) return;

    document.getElementById('pantry-dex-count').textContent = `${p.found.length}/${TOPPINGS.length}`;
    document.getElementById('pantry-bonus').textContent = t('見つけた具材の種類ボーナス: 全生産 +{0}%', Math.round(p.found.length * TOPPING_FIND_BONUS * 100));
    const dex = document.getElementById('pantry-dex');
    dex.innerHTML = '';
    TOPPINGS.forEach(tp => {
        const found = p.found.includes(tp.id);
        const rarity = getToppingRarity(tp);
        const div = document.createElement('div');
        div.className = 'topping-card' + (found ? '' : ' unknown');
        div.style.borderColor = found ? rarity.color : '';
        div.innerHTML = `<div class="topping-icon">${found ? tp.icon : '❓'}</div>
            <div class="topping-name">${found ? tp.name : t('？？？')}</div>
            <div class="topping-count" style="color:${rarity.color}">${found ? '×' + (p.items[tp.id] || 0) : rarity.name}</div>`;
        div.onmouseenter = (e) => showTooltip(e, found ? tp.name : t('？？？'), found ? `${tp.desc}<br><span style="color:${rarity.color}">${rarity.name}</span>` : t('まだ見つけていない具材。({0})', rarity.name), 0);
        div.onmouseleave = hideTooltip;
        dex.appendChild(div);
    });

    const cooked = DISHES.filter(d => getDishLevel(d.id) > 0).length;
    document.getElementById('pantry-menu-count').textContent = `${cooked}/${DISHES.length}`;
    const menu = document.getElementById('pantry-menu');
    menu.innerHTML = '';
    DISHES.forEach(dish => {
        const visible = isDishVisible(dish);
        const lv = getDishLevel(dish.id);
        const maxed = lv >= DISH_MAX_LEVEL;
        const div = document.createElement('div');
        div.className = 'dish-item' + (lv > 0 ? ' cooked' : '');
        if (!visible) {
            div.innerHTML = `<div class="dish-icon">❓</div><div class="dish-body"><div class="dish-name">${t('？？？')}</div>
                <div class="dish-desc">${t('他の料理を全て作ると現れる、幻のお品書き。')}</div></div>`;
            menu.appendChild(div);
            return;
        }
        const cost = getDishCost(dish);
        const needs = maxed ? '' : Object.entries(cost).map(([id, n]) => {
            const tp = getTopping(id);
            const have = p.items[id] || 0;
            const known = p.found.includes(id);
            return `<span class="dish-need ${have >= n ? 'ok' : ''}">${known ? tp.icon : '❓'} ${have}/${n}</span>`;
        }).join('');
        const effectNow = lv > 0 ? getDishEffectText(dish, lv) : t('まだ作っていません');
        const effectNext = maxed ? t('これ以上は上げられません') : t('次のLv: {0}', getDishEffectText(dish, lv + 1));
        div.innerHTML = `<div class="dish-icon">${dish.icon}</div>
            <div class="dish-body">
                <div class="dish-name">${dish.name} <span class="dish-lv">Lv.${lv}/${DISH_MAX_LEVEL}</span></div>
                <div class="dish-desc">${dish.desc}</div>
                <div class="dish-effect">${effectNow}<span class="dish-next">${effectNext}</span></div>
                <div class="dish-needs">${needs}</div>
            </div>`;
        if (!maxed) {
            const btn = document.createElement('button');
            btn.className = 'action-btn dish-cook';
            btn.textContent = lv > 0 ? t('作り直す') : t('作る');
            btn.disabled = !canCookDish(dish);
            btn.onclick = () => cookDish(dish.id);
            div.appendChild(btn);
        }
        menu.appendChild(div);
    });
}

// ===================================================================
// Dan exams (そば打ち段位): make the goal within the time limit for a lasting bonus; no upper limit
// ===================================================================
let danExam = null; // { dan, goal, startTotal, endsAt } while an exam runs (not saved: a reload cancels it)

const KANJI_DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function toKanjiNumber(n) {
    if (n >= 100) return String(n);
    const tens = Math.floor(n / 10), ones = n % 10;
    return (tens ? (tens > 1 ? KANJI_DIGITS[tens] : '') + '十' : '') + KANJI_DIGITS[ones];
}

function getDanName(dan) {
    if (dan <= 0) return t('無段');
    if (LANG !== 'ja') return t('{0}段', dan);
    return dan === 1 ? '初段' : toKanjiNumber(dan) + '段';
}

function getDanBonusPerDan() {
    return DAN_BONUS * (state.heavenlyUpgrades.includes('heav_38') ? 1.5 : 1);
}

function getDanMult() {
    return 1 + state.dan * getDanBonusPerDan();
}

function getDanExamSec() {
    return state.heavenlyUpgrades.includes('heav_39') ? 45 : DAN_EXAM_SEC;
}

function getDanRetryLeft() {
    return Math.max(0, DAN_RETRY_MS - (Date.now() - (state.lastDanFail || 0)));
}

function getDanExamMade() {
    return danExam ? Math.max(0, state.allTimeSoba - danExam.startTotal) : 0;
}

function startDanExam() {
    if (danExam) return false;
    if (state.isChallengeRun) { notify(t('挑戦モード中は昇段試験を受けられません。'), "🥋"); return false; }
    const wait = getDanRetryLeft();
    if (wait > 0) { notify(t('次の試験まであと{0}です。', formatDuration(wait)), "🥋"); return false; }
    const dan = state.dan + 1;
    danExam = { dan, goal: getDanGoal(dan), startTotal: state.allTimeSoba, endsAt: Date.now() + getDanExamSec() * 1000 };
    state.danExams++;
    notify(t('{0}の昇段試験、はじめ！{1}秒で{2}杯を打とう。', getDanName(dan), getDanExamSec(), fmt(danExam.goal)), "🥋", true);
    renderDan(true);
    return true;
}

function danTick(now) {
    if (!danExam) return;
    if (getDanExamMade() >= danExam.goal) {
        state.dan = Math.max(state.dan, danExam.dan);
        const name = getDanName(state.dan);
        danExam = null;
        calculateCps();
        playSound('order');
        showCelebration('🥋', t('昇段'), name);
        notify(t('合格！{0}になりました。全生産+{1}%', name, Math.round((getDanMult() - 1) * 1000) / 10), "🎖️", true);
        renderDan(true);
    } else if (now >= danExam.endsAt) {
        danExam = null;
        state.lastDanFail = now;
        playSound('fail');
        notify(t('不合格…。{0}後にまた挑戦できます。', formatDuration(DAN_RETRY_MS)), "🥋");
        renderDan(true);
    }
}

function renderDan(force) {
    if (activeView !== 'dan') return;
    const next = state.dan + 1;
    const wait = getDanRetryLeft();
    const made = getDanExamMade();
    const sig = [state.dan, !!danExam, danExam ? Math.floor(made / danExam.goal * 100) + ':' + Math.ceil((danExam.endsAt - Date.now()) / 1000) : '', Math.ceil(wait / 1000), state.heavenlyUpgrades.length, LANG].join('|');
    if (!force && !hasChanged('dan', sig)) return;
    document.getElementById('dan-current').textContent = getDanName(state.dan);
    document.getElementById('dan-bonus').textContent = t('全生産 +{0}%', Math.round((getDanMult() - 1) * 1000) / 10);
    document.getElementById('dan-next').textContent = t('{0}の試験: {1}秒以内に{2}杯', getDanName(next), getDanExamSec(), fmt(getDanGoal(next)));
    const btn = document.getElementById('dan-btn');
    const bar = document.getElementById('dan-bar');
    const fill = document.getElementById('dan-bar-fill');
    const label = document.getElementById('dan-progress');
    if (danExam) {
        btn.disabled = true;
        btn.textContent = t('試験中…');
        bar.style.display = 'block';
        fill.style.width = Math.min(100, made / danExam.goal * 100) + '%';
        label.textContent = t('{0} / {1} 杯・残り{2}秒', fmt(made), fmt(danExam.goal), Math.max(0, Math.ceil((danExam.endsAt - Date.now()) / 1000)));
    } else {
        bar.style.display = 'none';
        label.textContent = '';
        btn.disabled = wait > 0 || !!state.isChallengeRun;
        btn.textContent = wait > 0 ? t('休憩中 ({0})', formatDuration(wait)) : t('🥋 受験する');
    }
}

// ===================================================================
// Titles (称号)
// ===================================================================
function getTitleMult() {
    return 1 + Math.max(0, state.titles.length - 1) * TITLE_BONUS;
}

function checkTitles() {
    let added = false;
    TITLES.forEach(tt => {
        if (state.titles.includes(tt.id) || !tt.when()) return;
        state.titles.push(tt.id);
        added = true;
        notify(t('称号「{0}」を手に入れた！', tt.name), tt.icon, true);
    });
    if (added) { calculateCps(); if (activeView === 'titles') renderTitles(); }
}

let titlesSeenCount = null;
function getTitleBadge() {
    if (titlesSeenCount === null) titlesSeenCount = state.titles.length;
    return state.titles.length > titlesSeenCount ? '🆕' : '';
}

function getCurrentTitle() {
    return TITLES.find(tt => tt.id === state.title && state.titles.includes(tt.id)) || TITLES[0];
}

function setTitle(id) {
    if (!state.titles.includes(id)) return;
    state.title = id;
    renderTitleDisplay();
    renderTitles();
}

function renderTitleDisplay() {
    const tt = getCurrentTitle();
    setHTMLIfChanged(document.getElementById('title-display'), `${tt.icon} ${t('【{0}】', tt.name)}`);
}

function renderTitles() {
    if (activeView !== 'titles') return;
    titlesSeenCount = state.titles.length;
    const sig = state.titles.join() + '|' + state.title;
    if (!hasChanged('titles', sig)) return;
    document.getElementById('titles-count').textContent = `${state.titles.length}/${TITLES.length}`;
    document.getElementById('titles-bonus').textContent = t('称号ボーナス: 全生産 +{0}%', Math.round((getTitleMult() - 1) * 100));
    const list = document.getElementById('titles-list');
    list.innerHTML = '';
    TITLES.forEach(tt => {
        const have = state.titles.includes(tt.id);
        const div = document.createElement('div');
        div.className = 'title-item' + (have ? ' have' : '') + (state.title === tt.id ? ' selected' : '');
        div.innerHTML = `<div class="title-icon">${have ? tt.icon : '🔒'}</div>
            <div class="title-body"><div class="title-name">${have ? tt.name : t('？？？')}</div><div class="title-desc">${tt.desc}</div></div>
            ${have ? `<div class="title-state">${state.title === tt.id ? t('使用中') : t('つける')}</div>` : ''}`;
        if (have) div.onclick = () => setTitle(tt.id);
        list.appendChild(div);
    });
}

// ===================================================================
// Shop decorations (お店の飾りつけ)
// ===================================================================
function getDecorCost(d) {
    return d.cost * (state.heavenlyUpgrades.includes('heav_41') ? 0.5 : 1);
}

function getDecorMult() {
    return 1 + state.decorations.length * DECOR_BONUS;
}

function buyDecoration(id) {
    const d = DECORATIONS.find(x => x.id === id);
    if (!d || state.decorations.includes(id)) return false;
    if (state.isChallengeRun) { notify(t('挑戦モード中は飾りを買えません。'), "🎏"); return false; }
    const cost = getDecorCost(d);
    if (state.soba < cost) return false;
    state.soba -= cost;
    state.decorations.push(id);
    calculateCps();
    playSound('buy');
    notify(t('「{0}」を飾った！全生産+{1}%', d.name, Math.round(DECOR_BONUS * 100)), d.icon, true);
    checkAchievements();
    render();
    renderDecor();
    return true;
}

function renderShopDecor() {
    const icons = DECORATIONS.filter(d => state.decorations.includes(d.id)).map(d => `<span title="${d.name}">${d.icon}</span>`).join('');
    setHTMLIfChanged(document.getElementById('shop-decor'), icons);
}

function renderDecor() {
    if (activeView !== 'decor') return;
    const sig = state.decorations.join() + '|' + DECORATIONS.map(d => state.soba >= getDecorCost(d) ? 1 : 0).join('') + state.heavenlyUpgrades.includes('heav_41');
    if (!hasChanged('decor', sig)) return;
    document.getElementById('decor-count').textContent = `${state.decorations.length}/${DECORATIONS.length}`;
    document.getElementById('decor-bonus').textContent = t('飾りのボーナス: 全生産 +{0}%', Math.round((getDecorMult() - 1) * 100));
    const list = document.getElementById('decor-list');
    list.innerHTML = '';
    DECORATIONS.forEach(d => {
        const have = state.decorations.includes(d.id);
        const cost = getDecorCost(d);
        const div = document.createElement('div');
        div.className = 'decor-item' + (have ? ' have' : '');
        div.innerHTML = `<div class="decor-icon">${d.icon}</div>
            <div class="decor-body"><div class="decor-name">${d.name}</div><div class="decor-desc">${d.desc}</div></div>`;
        if (have) {
            const tag = document.createElement('div');
            tag.className = 'decor-state';
            tag.textContent = t('飾り済み');
            div.appendChild(tag);
        } else {
            const btn = document.createElement('button');
            btn.className = 'action-btn decor-buy';
            btn.textContent = `🍜 ${fmt(cost)}`;
            btn.disabled = state.soba < cost;
            btn.onclick = () => buyDecoration(d.id);
            div.appendChild(btn);
        }
        list.appendChild(div);
    });
}
