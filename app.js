const initial = [
  ["resistant", "adj. 抵制的；有抵抗力的", "Some bacteria are resistant to antibiotics.", ""],
  ["grounds", "n. 理由；根据", "There are strong grounds for optimism.", ""],
  ["withstand", "v. 经受住；承受", "The bridge can withstand strong winds.", ""],
  ["ego", "n. 自我；自尊心", "Success can sometimes inflate a person's ego.", ""],
  ["justifications", "n. 正当理由；辩解", "He offered several justifications for the delay.", ""],
  ["bolster", "v. 支持；增强；巩固", "New measures will bolster the local economy.", ""],
  ["fallacies", "n. 谬论；谬误", "The essay exposes several common logical fallacies.", ""],
  ["knee-jerk", "adj. 下意识的；未经思考的", "Try to avoid a knee-jerk reaction to criticism.", ""],
  ["nuanced", "adj. 微妙的；细致入微的", "She gave a nuanced analysis of the problem.", ""]
];

const FALLBACK_MEANINGS = [
  "adj. 模糊的；不清楚的",
  "v. 忽略；忽视",
  "n. 障碍；阻碍",
  "adj. 暂时的；临时的",
  "v. 妥协；折中",
  "n. 趋势；倾向"
];

const KEY = "wordmate_v3";
const THEME_KEY = "wordmate_theme";
const SETTINGS_KEY = "wordmate_settings_v3";

const $ = id => document.getElementById(id);

function today() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function fmtDate(d) {
  if (!d) return "";
  try {
    const dt = new Date(d + "T12:00:00");
    return dt.toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
  } catch (e) {
    return d;
  }
}

function makeWord(x, id) {
  return {
    id: id || Date.now() + Math.floor(Math.random() * 1000),
    word: String(x[0] || "").trim(),
    meaning: String(x[1] || "").trim(),
    example: String(x[2] || "").trim(),
    image: String(x[3] || "").trim(),
    autoImage: "",
    audio: "",
    phonetic: "",
    level: 0,
    due: 0,
    seen: 0,
    known: 0,
    firstSeen: "",
    lastReviewed: ""
  };
}

let data = JSON.parse(localStorage.getItem(KEY) || "null");
if (!data) {
  const old = JSON.parse(localStorage.getItem("wordmate_v2") || localStorage.getItem("wordmate_v1") || "null");
  if (old && old.words) {
    data = old;
    data.words.forEach(w => {
      w.image = w.image || "";
      w.autoImage = w.autoImage || "";
      w.audio = w.audio || "";
      w.phonetic = w.phonetic || "";
      w.firstSeen = w.firstSeen || (w.seen ? today() : "");
      w.lastReviewed = w.lastReviewed || "";
    });
  } else {
    data = {
      words: initial.map((x, i) => makeWord(x, i + 1)),
      daily: { date: "", done: [] },
      streak: 1,
      lastDay: ""
    };
  }
  localStorage.setItem(KEY, JSON.stringify(data));
} else if (Array.isArray(data.words)) {
  let migrated = false;
  data.words.forEach(w => {
    if (w.image && w.image.includes("loremflickr.com")) {
      w.image = "";
      migrated = true;
    }
    if (typeof w.autoImage !== "string") {
      w.autoImage = "";
      migrated = true;
    }
  });
  if (migrated) localStorage.setItem(KEY, JSON.stringify(data));
}

// ---------- Theme ----------
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === "dark";
  const meta = $("themeColorMeta");
  if (meta) meta.setAttribute("content", dark ? "#101114" : "#f5f5f7");
  const toggle = $("darkModeToggle");
  if (toggle) {
    toggle.classList.toggle("on", dark);
    toggle.setAttribute("aria-checked", String(dark));
  }
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(saved);
  const toggle = $("darkModeToggle");
  if (toggle) {
    toggle.onclick = () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
      playSfx("click");
    };
  }
}

// ---------- Settings ----------
const rawSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
let settings = Object.assign(
  {
    autoPlay: true,
    sfx: true,
    dailyTarget: 10,
    autoImg: true,
    accent: "2",
    studyMode: "flashcard",
    autoImgMigrated: true
  },
  rawSettings || {}
);
if (rawSettings && !rawSettings.autoImgMigrated) {
  settings.autoImg = true;
  settings.autoImgMigrated = true;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function syncModeUI() {
  const mode = settings.studyMode === "quiz" ? "quiz" : "flashcard";
  document.querySelectorAll("#modeSeg button").forEach(b => {
    b.classList.toggle("active", b.dataset.mode === mode);
  });
  const modeSel = $("studyModeSelect");
  if (modeSel) modeSel.value = mode;
  const tip = $("kbdTip");
  if (tip) {
    tip.textContent =
      mode === "quiz"
        ? "快捷键：1-4 选择释义 · R 朗读"
        : "快捷键：空格 翻面 · ←/1 还不熟 · →/2 已掌握 · R 朗读";
  }
}

function setStudyMode(mode) {
  settings.studyMode = mode === "quiz" ? "quiz" : "flashcard";
  saveSettings();
  syncModeUI();
  nextCard();
}

function initSettings() {
  const autoToggle = $("autoPlayToggle");
  const sfxToggle = $("sfxToggle");
  const autoImgToggle = $("autoImgToggle");
  const dailySelect = $("dailyTargetSelect");
  const accentSelect = $("accentSelect");
  const studyModeSelect = $("studyModeSelect");

  syncModeUI();

  if (studyModeSelect) {
    studyModeSelect.onchange = () => {
      setStudyMode(studyModeSelect.value);
      playSfx("click");
      toast(settings.studyMode === "quiz" ? "已切换为选义测验" : "已切换为翻卡记忆");
    };
  }

  document.querySelectorAll("#modeSeg button").forEach(b => {
    b.onclick = () => {
      if (settings.studyMode === b.dataset.mode) return;
      setStudyMode(b.dataset.mode);
      playSfx("click");
    };
  });

  if (dailySelect) {
    dailySelect.value = String(settings.dailyTarget || 10);
    dailySelect.onchange = () => {
      settings.dailyTarget = parseInt(dailySelect.value, 10) || 10;
      saveSettings();
      refresh();
      playSfx("click");
      toast("每日目标已设为 " + settings.dailyTarget + " 个");
    };
  }

  if (accentSelect) {
    accentSelect.value = String(settings.accent || "2");
    accentSelect.onchange = () => {
      settings.accent = accentSelect.value === "1" ? "1" : "2";
      saveSettings();
      playSfx("click");
      if (current) playPronunciation(current, true);
      toast(settings.accent === "1" ? "已切换为英式发音" : "已切换为美式发音");
    };
  }

  function wireToggle(el, key, onChange) {
    if (!el) return;
    el.classList.toggle("on", !!settings[key]);
    el.setAttribute("aria-checked", String(!!settings[key]));
    el.onclick = () => {
      settings[key] = !settings[key];
      el.classList.toggle("on", settings[key]);
      el.setAttribute("aria-checked", String(settings[key]));
      saveSettings();
      if (key === "sfx" && settings.sfx) playSfx("click");
      else if (key !== "sfx") playSfx("click");
      if (onChange) onChange(settings[key]);
    };
  }

  wireToggle(autoToggle, "autoPlay");
  wireToggle(sfxToggle, "sfx");
  wireToggle(autoImgToggle, "autoImg", enabled => {
    if (current) loadWordImage(current, 0);
    toast(enabled ? "已开启词义自动配图" : "已关闭自动配图");
  });
}

// ---------- Sound Effects ----------
let audioCtx = null;
function getCtx() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  }
  return audioCtx;
}

function playTone(freq, duration, type = "sine", gain = 0.12, delay = 0) {
  const ctx = getCtx();
  if (!ctx || !settings.sfx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function playSfx(name) {
  if (!settings.sfx) return;
  const ctx = getCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  if (name === "correct") {
    playTone(523.25, 0.12, "sine", 0.14);
    playTone(659.25, 0.14, "sine", 0.12, 0.1);
    playTone(783.99, 0.22, "sine", 0.1, 0.2);
  } else if (name === "wrong") {
    playTone(220, 0.18, "triangle", 0.1);
    playTone(185, 0.22, "triangle", 0.08, 0.12);
  } else if (name === "reveal") {
    playTone(440, 0.08, "sine", 0.06);
  } else if (name === "click") {
    playTone(660, 0.04, "sine", 0.05);
  } else if (name === "done") {
    playTone(523, 0.1, "sine", 0.1);
    playTone(659, 0.12, "sine", 0.1, 0.1);
    playTone(784, 0.14, "sine", 0.1, 0.2);
    playTone(1046, 0.28, "sine", 0.12, 0.32);
  }
}

// ---------- Audio (Youdao China-direct + DictionaryAPI + Web Speech fallback) ----------
let currentAudio = null;
let pendingAutoPlay = false;

function stopAudio() {
  if (currentAudio) {
    try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (e) {}
    currentAudio = null;
  }
  if (window.speechSynthesis) {
    try { speechSynthesis.cancel(); } catch (e) {}
  }
  const btn = $("playAudioBtn");
  if (btn) btn.classList.remove("playing");
}

function playWithTTS(word) {
  if (!window.speechSynthesis) return false;
  try {
    const u = new SpeechSynthesisUtterance(word);
    u.lang = settings.accent === "1" ? "en-GB" : "en-US";
    u.rate = 0.92;
    const btn = $("playAudioBtn");
    if (btn) btn.classList.add("playing");
    u.onend = u.onerror = () => { if (btn) btn.classList.remove("playing"); };
    speechSynthesis.speak(u);
    return true;
  } catch (e) {
    return false;
  }
}

function playAudioUrl(url, onFail) {
  const btn = $("playAudioBtn");
  const a = new Audio(url);
  currentAudio = a;
  let settled = false;
  const fail = () => {
    if (settled) return;
    settled = true;
    if (currentAudio === a) currentAudio = null;
    onFail();
  };
  a.onended = () => {
    settled = true;
    if (btn) btn.classList.remove("playing");
    if (currentAudio === a) currentAudio = null;
  };
  a.onerror = fail;
  a.play().catch(err => {
    if (err && err.name === "NotAllowedError") {
      pendingAutoPlay = true;
      if (btn) btn.classList.remove("playing");
      if (currentAudio === a) currentAudio = null;
      return;
    }
    fail();
  });
}

function playPronunciation(wordObj, force) {
  if (!wordObj || !wordObj.word) return;
  if (!force && !settings.autoPlay) return;
  stopAudio();
  const btn = $("playAudioBtn");
  if (btn) btn.classList.add("playing");

  const accent = settings.accent === "1" ? "1" : "2";
  const youdaoUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(wordObj.word)}&type=${accent}`;

  playAudioUrl(youdaoUrl, () => {
    if (wordObj.audio) {
      playAudioUrl(wordObj.audio, () => {
        if (!playWithTTS(wordObj.word) && btn) btn.classList.remove("playing");
      });
    } else {
      if (!playWithTTS(wordObj.word) && btn) btn.classList.remove("playing");
    }
  });
}

function fetchWithTimeout(url, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

async function enrichWord(w) {
  if (!w || (w.phonetic && w.audio)) return w;
  try {
    const res = await fetchWithTimeout(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(w.word.toLowerCase())}`,
      3800
    );
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json) && json[0]) {
        const entry = json[0];
        let changed = false;
        if (!w.phonetic) {
          w.phonetic = entry.phonetic || (entry.phonetics && entry.phonetics.find(p => p.text)?.text) || "";
          if (w.phonetic) changed = true;
        }
        if (!w.audio) {
          const withAudio = (entry.phonetics || []).find(p => p.audio && p.audio.length > 5);
          if (withAudio) {
            let url = withAudio.audio;
            if (url.startsWith("//")) url = "https:" + url;
            w.audio = url;
            changed = true;
          }
        }
        if (changed) save();
      }
    }
  } catch (e) {}
  return w;
}

// ---------- Meaning-based Image Matching Engine (China-accessible, no VPN) ----------
function cleanMeaningForQuery(meaning) {
  if (!meaning) return "";
  return String(meaning)
    .replace(/\b(adj|adv|n|v|vt|vi|prep|conj|pron|int|num|art)\.\s*/gi, "")
    .split(/[；;，,\/]/)[0]
    .replace(/[的了着]$/, "")
    .trim()
    .slice(0, 14);
}

function buildImageCandidates(w, variantOffset = 0) {
  if (!w || !w.word) return [];
  const candidates = [];
  if (w.image && variantOffset === 0) {
    candidates.push({ url: w.image, isCustom: true });
  }
  if (!settings.autoImg && variantOffset === 0) {
    return candidates;
  }
  if (w.autoImage && variantOffset === 0) {
    candidates.push({ url: w.autoImage, isCustom: false });
  }

  const word = w.word.trim();
  const cn = cleanMeaningForQuery(w.meaning);
  // Prioritize Chinese meaning + visual scene/illustration queries so images depict the meaning instead of English text cards
  const queries = cn
    ? [
        `${cn} 场景`,
        `${cn} 插画`,
        `${cn} 摄影`,
        `${word} visual concept illustration`
      ]
    : [
        `${word} visual concept illustration`,
        `${word} scene photo`,
        `${word} metaphor drawing`
      ];

  const hosts = [
    q => `https://tse1-mm.cn.bing.net/th?q=${encodeURIComponent(q)}&w=640&h=360&c=7&rs=1&p=0&dpr=2`,
    q => `https://tse2-mm.cn.bing.net/th?q=${encodeURIComponent(q)}&w=640&h=360&c=7&rs=1&p=0`,
    q => `https://cn.bing.com/th?q=${encodeURIComponent(q)}&w=640&h=360&c=7&rs=1&p=0`
  ];

  for (let i = 0; i < queries.length; i++) {
    const q = queries[(i + variantOffset) % queries.length];
    const h = hosts[(i + variantOffset) % hosts.length];
    const url = h(q);
    if (!candidates.some(c => c.url === url)) {
      candidates.push({ url, isCustom: false });
    }
  }
  return candidates;
}

let imgLoadToken = 0;
let imgVariantMap = {};

function showImgPlaceholder(w, subText = "") {
  const img = $("wordImg");
  const ph = $("imgPlaceholder");
  const letter = $("imgPlaceholderLetter");
  const sub = $("imgPlaceholderSub");
  const loading = $("imgLoading");
  if (loading) loading.classList.add("hidden");
  if (img) {
    img.classList.add("hidden");
    img.removeAttribute("src");
  }
  if (ph) ph.classList.remove("hidden");
  if (letter) letter.textContent = (w && w.word ? w.word.charAt(0) : "?").toUpperCase();
  if (sub) sub.textContent = subText;
}

function loadWordImage(w, variantOffset = 0) {
  const img = $("wordImg");
  const ph = $("imgPlaceholder");
  const loading = $("imgLoading");
  const tools = $("imgTools");
  const token = ++imgLoadToken;

  if (!w) {
    if (tools) tools.classList.add("hidden");
    showImgPlaceholder(null, "");
    $("imgPlaceholderLetter").textContent = "✓";
    return;
  }

  if (tools) tools.classList.remove("hidden");
  const candidates = buildImageCandidates(w, variantOffset);
  if (!candidates.length) {
    showImgPlaceholder(w, settings.autoImg ? "暂无配图" : "自动配图已关闭");
    return;
  }

  let idx = 0;
  let attemptTimer = null;
  if (loading) loading.classList.remove("hidden");
  if (ph) ph.classList.remove("hidden");
  $("imgPlaceholderLetter").textContent = w.word.charAt(0).toUpperCase();
  $("imgPlaceholderSub").textContent = "";

  function tryNext() {
    if (token !== imgLoadToken) return;
    if (idx >= candidates.length) {
      if (loading) loading.classList.add("hidden");
      showImgPlaceholder(w, navigator.onLine === false ? "离线模式" : "点击右下角重试配图");
      return;
    }
    const cand = candidates[idx++];
    clearTimeout(attemptTimer);
    attemptTimer = setTimeout(() => {
      if (token === imgLoadToken) tryNext();
    }, 5500);

    img.onload = () => {
      clearTimeout(attemptTimer);
      if (token !== imgLoadToken) return;
      if (img.naturalWidth < 10) {
        tryNext();
        return;
      }
      if (loading) loading.classList.add("hidden");
      if (ph) ph.classList.add("hidden");
      img.classList.remove("hidden");
      if (!cand.isCustom && w.autoImage !== cand.url) {
        w.autoImage = cand.url;
        save();
      }
    };
    img.onerror = () => {
      clearTimeout(attemptTimer);
      if (token !== imgLoadToken) return;
      tryNext();
    };
    img.src = cand.url;
  }

  tryNext();
}

// ---------- Core scheduling ----------
function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function isNew(w) {
  return !w.seen || w.seen === 0;
}
function isMastered(w) {
  return w.level >= 2;
}
function isLearning(w) {
  return !isNew(w) && !isMastered(w);
}
function isDue(w) {
  return !w.due || w.due <= Date.now();
}

function statusLabel(w) {
  if (isMastered(w)) return "已掌握";
  if (isLearning(w)) return "学习中";
  return "未学习";
}
function statusBadge(w) {
  if (isMastered(w)) return '<span class="badge mastered">已掌握</span>';
  if (isLearning(w)) return '<span class="badge learning">学习中</span>';
  return '<span class="badge new">未学习</span>';
}

let sessionMissedOrder = [];

function dailyQueue() {
  const target = settings.dailyTarget || 10;
  const doneSet = new Set(data.daily.date === today() ? data.daily.done : []);
  const remainingQuota = Math.max(0, target - doneSet.size);
  if (remainingQuota === 0) return [];

  const pool = data.words.filter(w => !doneSet.has(w.id));
  const unseen = pool.filter(isNew);
  const dueReview = pool.filter(w => !isNew(w) && isDue(w));
  const extra = pool.filter(w => !isNew(w) && !isDue(w));

  const ordered = [...unseen, ...dueReview, ...extra].slice(0, remainingQuota);
  const missedSet = new Set(sessionMissedOrder);
  const front = ordered.filter(w => !missedSet.has(w.id));
  const back = sessionMissedOrder
    .map(id => ordered.find(w => w.id === id))
    .filter(Boolean);
  return [...front, ...back];
}

function planSummary(q) {
  const target = settings.dailyTarget || 10;
  const doneCount = data.daily.date === today() ? data.daily.done.length : 0;
  const newN = q.filter(isNew).length;
  const revN = q.length - newN;
  if (!q.length) return `今日已完成 ${doneCount} / ${target} 词，继续保持！`;
  return `今日剩余 ${q.length} 词（新词 ${newN} · 复习 ${revN}），已完成 ${doneCount} / ${target} 词。`;
}

let queue = [], current = null, revealed = false, isTransitioning = false;
let quizAnswered = false;
let libFilter = "all";
let libSearchQuery = "";

function showFeedback(emoji) {
  const el = $("cardFeedback");
  if (!el) return;
  el.textContent = emoji;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 420);
}

function buildQuizOptions(targetWord) {
  const container = $("quizOptions");
  if (!container || !targetWord) return;

  const others = data.words
    .filter(w => w.id !== targetWord.id && w.meaning && w.meaning !== targetWord.meaning)
    .map(w => w.meaning);

  // Shuffle helper
  const shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  let distractors = shuffle([...new Set(others)]).slice(0, 3);
  if (distractors.length < 3) {
    const extraPool = shuffle(FALLBACK_MEANINGS.filter(m => m !== targetWord.meaning && !distractors.includes(m)));
    distractors = distractors.concat(extraPool.slice(0, 3 - distractors.length));
  }

  const options = shuffle([
    { text: targetWord.meaning, isCorrect: true },
    ...distractors.map(text => ({ text, isCorrect: false }))
  ]);

  container.innerHTML = options
    .map(
      (opt, idx) => `<button type="button" class="quiz-opt" data-correct="${opt.isCorrect}" data-idx="${idx}">
        <span class="opt-key">${idx + 1}</span>
        <span>${esc(opt.text)}</span>
      </button>`
    )
    .join("");
}

function handleQuizPick(btn) {
  if (!current || quizAnswered || isTransitioning) return;
  quizAnswered = true;
  const isCorrect = btn.dataset.correct === "true";
  const allBtns = Array.from(document.querySelectorAll("#quizOptions .quiz-opt"));
  allBtns.forEach(b => {
    b.disabled = true;
    if (b.dataset.correct === "true") b.classList.add("correct");
  });
  if (!isCorrect) btn.classList.add("wrong");

  if (current.example) {
    $("backExample").classList.remove("hidden");
  }
  $("tapHint").classList.add("hidden");

  rate(isCorrect, 750);
}

function nextCard() {
  stopAudio();
  queue = dailyQueue();
  current = queue[0] || null;
  revealed = false;
  quizAnswered = false;
  $("backMeaning").classList.add("hidden");
  $("backExample").classList.add("hidden");
  $("tapHint").classList.remove("hidden");
  $("revealBtn").classList.remove("hidden");
  $("againBtn").disabled = !current;
  $("knowBtn").disabled = !current;
  $("playAudioBtn").disabled = !current;

  const isQuiz = settings.studyMode === "quiz";
  $("flashcardControls").classList.toggle("hidden", isQuiz || !current);
  $("quizControls").classList.toggle("hidden", !isQuiz || !current);

  const planEl = $("planBox");
  if (planEl) planEl.textContent = planSummary(queue);

  if (!current) {
    $("frontWord").textContent = "今日任务完成";
    $("cardMode").textContent = "做得不错";
    $("phoneticText").textContent = "";
    $("tapHint").textContent = "可以去词库添加新词，或在设置中调高每日数量";
    $("revealBtn").classList.add("hidden");
    $("flashcardControls").classList.add("hidden");
    $("quizControls").classList.add("hidden");
    $("queueLabel").textContent = "已完成";
    loadWordImage(null);
    playSfx("done");
    return;
  }

  $("frontWord").textContent = current.word;
  $("cardMode").textContent = isNew(current) ? "新单词 · 未学习" : (isMastered(current) ? "复习 · 已掌握" : "复习单词");
  $("backMeaning").textContent = current.meaning;
  $("backExample").textContent = current.example || "";
  $("phoneticText").textContent = current.phonetic || "";
  $("queueLabel").textContent = "剩余 " + queue.length + " 个";
  $("tapHint").textContent = isQuiz ? "请从下方选出正确的中文释义" : "轻点卡片查看释义 · 点喇叭听发音";

  if (isQuiz) {
    buildQuizOptions(current);
  }

  const vOffset = imgVariantMap[current.id] || 0;
  loadWordImage(current, vOffset);

  if (settings.autoPlay) {
    playPronunciation(current, false);
  }
  enrichWord(current).then(w => {
    if (!current || current.id !== w.id) return;
    $("phoneticText").textContent = w.phonetic || "";
  });
}

function toggleReveal() {
  if (!current || settings.studyMode === "quiz") return;
  revealed = !revealed;
  $("backMeaning").classList.toggle("hidden", !revealed);
  $("backExample").classList.toggle("hidden", !(revealed && current.example));
  $("tapHint").classList.toggle("hidden", revealed);
  $("revealBtn").classList.toggle("hidden", revealed);
  if (revealed) playSfx("reveal");
}

function reveal() {
  if (!current || revealed || settings.studyMode === "quiz") return;
  toggleReveal();
}

function rate(known, delayMs = 380) {
  if (!current || isTransitioning) return;
  isTransitioning = true;
  if (settings.studyMode !== "quiz" && !revealed) reveal();
  const w = current;
  const d = today();
  if (!w.firstSeen) w.firstSeen = d;
  w.lastReviewed = d;
  w.seen = (w.seen || 0) + 1;

  if (known) {
    w.known = (w.known || 0) + 1;
    w.level = Math.min(5, (w.level || 0) + 1);
    const days = [1, 2, 4, 7, 15, 30];
    w.due = Date.now() + days[w.level] * 86400000;
    sessionMissedOrder = sessionMissedOrder.filter(id => id !== w.id);
    if (!data.daily.done.includes(w.id)) data.daily.done.push(w.id);
    playSfx("correct");
    showFeedback("✓");
  } else {
    w.level = 0;
    w.due = Date.now() + 2 * 60 * 1000;
    sessionMissedOrder = sessionMissedOrder.filter(id => id !== w.id);
    sessionMissedOrder.push(w.id);
    playSfx("wrong");
    showFeedback("×");
  }

  if (data.lastDay !== d) {
    if (data.lastDay) {
      const diff = Math.round((new Date(d + "T00:00:00") - new Date(data.lastDay + "T00:00:00")) / 86400000);
      data.streak = diff === 1 ? data.streak + 1 : 1;
    } else {
      data.streak = 1;
    }
    data.lastDay = d;
  }

  save();
  toast(known ? "已记录为掌握" : "已延后，本轮稍后再次复习");
  setTimeout(() => {
    isTransitioning = false;
    refresh();
  }, delayMs);
}

function refresh() {
  if (data.daily.date !== today()) {
    data.daily = { date: today(), done: [] };
    sessionMissedOrder = [];
  }
  const target = settings.dailyTarget || 10;
  queue = dailyQueue();

  $("todayDone").textContent = data.daily.done.length;
  $("dueCount").textContent = data.words.filter(w => !isNew(w) && isDue(w)).length;
  $("newCount").textContent = data.words.filter(isNew).length;
  $("progressBar").style.width = Math.min(100, (data.daily.done.length / target) * 100) + "%";
  $("progressText").textContent =
    data.daily.done.length >= target
      ? "今日目标已完成"
      : `今日完成 ${data.daily.done.length} / ${target}`;
  $("dailyLabel").textContent = "目标 " + target + " 词";
  $("datePill").textContent = new Date().toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
  $("libCount").textContent = data.words.length + " 个单词";

  $("sTotal").textContent = data.words.length;
  $("sKnown").textContent = data.words.filter(isMastered).length;
  $("sStreak").textContent = data.streak;
  $("sNew").textContent = data.words.filter(isNew).length;
  $("sLearning").textContent = data.words.filter(isLearning).length;
  $("sToday").textContent = data.daily.done.length;

  renderList();
  renderStats();
  nextCard();
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

function filteredWords() {
  let list = data.words;
  if (libFilter === "new") list = list.filter(isNew);
  else if (libFilter === "learning") list = list.filter(isLearning);
  else if (libFilter === "mastered") list = list.filter(isMastered);

  if (libSearchQuery) {
    const q = libSearchQuery.toLowerCase();
    list = list.filter(w =>
      (w.word || "").toLowerCase().includes(q) || (w.meaning || "").toLowerCase().includes(q)
    );
  }
  return list;
}

function renderList() {
  const list = filteredWords();
  $("wordList").innerHTML =
    list
      .map(w => {
        const thumb = w.image || w.autoImage;
        const dateStr = w.lastReviewed
          ? `最近 ${fmtDate(w.lastReviewed)}`
          : w.firstSeen
          ? `首次 ${fmtDate(w.firstSeen)}`
          : "尚未学习";
        return `<div class="list-row" data-id="${w.id}">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1">
        ${
          thumb
            ? `<img src="${esc(thumb)}" alt="" referrerpolicy="no-referrer" style="width:38px;height:38px;border-radius:8px;object-fit:cover;flex-shrink:0" onerror="this.style.display='none'">`
            : `<div style="width:38px;height:38px;border-radius:8px;background:var(--soft);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:var(--muted);flex-shrink:0">${esc((w.word || "?").charAt(0).toUpperCase())}</div>`
        }
        <div style="min-width:0">
          <b>${esc(w.word)}</b> ${statusBadge(w)}
          <div class="tag">${esc(w.meaning)}</div>
          <div class="tag">${dateStr}</div>
        </div>
      </div>
      <div class="row-actions">
        <button type="button" class="mini-btn" data-action="speak" data-id="${w.id}" title="朗读">🔊</button>
        <button type="button" class="mini-btn" data-action="edit" data-id="${w.id}">编辑</button>
        <button type="button" class="mini-btn danger" data-action="del" data-id="${w.id}">删</button>
      </div>
    </div>`;
      })
      .join("") || '<div class="empty">当前分类下没有匹配的单词</div>';
}

function renderStats() {
  $("masteryList").innerHTML = data.words
    .map(w => {
      const dateStr = w.lastReviewed ? `最近复习 ${fmtDate(w.lastReviewed)}` : isNew(w) ? "未学习" : "暂无日期";
      return `<div class="list-row">
      <div><b>${esc(w.word)}</b> ${statusBadge(w)}<div class="tag">${esc(w.meaning)}</div></div>
      <div class="tag">${dateStr}</div>
    </div>`;
    })
    .join("");
}

let toastTimer = null;
function toast(s) {
  const t = $("toast");
  t.textContent = s;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 1800);
}

// ---------- Bulk Parse Helper ----------
function parseBulkLine(line) {
  if (line.includes("\t")) {
    return line.split("\t").map(s => s.trim());
  }
  const cols = [];
  let cur = "", inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if ((ch === "," || ch === "，") && !inQuotes && cols.length < 3) {
      cols.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

// ---------- Events ----------
$("wordCard").onclick = e => {
  if (e.target.closest("#playAudioBtn") || e.target.closest("#imgTools")) return;
  toggleReveal();
};
$("revealBtn").onclick = reveal;
$("knowBtn").onclick = () => rate(true);
$("againBtn").onclick = () => rate(false);
$("playAudioBtn").onclick = e => {
  e.stopPropagation();
  if (current) playPronunciation(current, true);
};

$("quizOptions").onclick = e => {
  const btn = e.target.closest(".quiz-opt");
  if (btn) handleQuizPick(btn);
};

$("refreshImgBtn").onclick = e => {
  e.stopPropagation();
  if (!current) return;
  const nextVar = (imgVariantMap[current.id] || 0) + 1;
  imgVariantMap[current.id] = nextVar;
  current.autoImage = "";
  current.image = "";
  save();
  loadWordImage(current, nextVar);
  toast("正在切换词义配图…");
};

$("editImgBtn").onclick = e => {
  e.stopPropagation();
  if (!current) return;
  openEditModal(current);
};

$("wordList").onclick = e => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const w = data.words.find(x => x.id === id);
  if (!w) return;
  const action = btn.dataset.action;
  if (action === "speak") {
    playPronunciation(w, true);
  } else if (action === "edit") {
    openEditModal(w);
  } else if (action === "del") {
    if (confirm(`确定删除单词「${w.word}」吗？`)) {
      data.words = data.words.filter(x => x.id !== id);
      data.daily.done = data.daily.done.filter(x => x !== id);
      sessionMissedOrder = sessionMissedOrder.filter(x => x !== id);
      save();
      refresh();
      toast("已删除单词");
    }
  }
};

function openEditModal(w) {
  $("editId").value = String(w.id);
  $("editWord").value = w.word;
  $("editMeaning").value = w.meaning;
  $("editExample").value = w.example || "";
  $("editImage").value = w.image || "";
  $("editModal").classList.remove("hidden");
}

$("cancelEditBtn").onclick = () => $("editModal").classList.add("hidden");
$("editModal").onclick = e => {
  if (e.target === $("editModal")) $("editModal").classList.add("hidden");
};
$("saveEditBtn").onclick = () => {
  const id = Number($("editId").value);
  const w = data.words.find(x => x.id === id);
  if (!w) return;
  const nw = $("editWord").value.trim();
  const nm = $("editMeaning").value.trim();
  if (!nw || !nm) {
    toast("英文和中文释义不能为空");
    return;
  }
  const wordChanged = nw.toLowerCase() !== w.word.toLowerCase();
  const meaningChanged = nm !== w.meaning;
  w.word = nw;
  w.meaning = nm;
  w.example = $("editExample").value.trim();
  w.image = $("editImage").value.trim();
  if (wordChanged || meaningChanged) {
    w.autoImage = "";
  }
  if (wordChanged) {
    w.audio = "";
    w.phonetic = "";
  }
  save();
  $("editModal").classList.add("hidden");
  refresh();
  toast("已保存修改");
};

$("libSearch").oninput = e => {
  libSearchQuery = e.target.value.trim();
  renderList();
};

document.querySelectorAll("#filterBar .filter-chip").forEach(chip => {
  chip.onclick = () => {
    document.querySelectorAll("#filterBar .filter-chip").forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    libFilter = chip.dataset.filter;
    renderList();
    playSfx("click");
  };
});

$("addBtn").onclick = () => {
  const word = $("newWord").value.trim();
  const meaning = $("newMeaning").value.trim();
  if (!word || !meaning) {
    toast("请填写英文和中文释义");
    return;
  }
  const exists = data.words.find(x => x.word.toLowerCase() === word.toLowerCase());
  if (exists) {
    toast(`词库中已存在「${exists.word}」`);
    return;
  }
  data.words.push(
    makeWord([word, meaning, $("newExample").value.trim(), $("newImage").value.trim()], Date.now())
  );
  ["newWord", "newMeaning", "newExample", "newImage"].forEach(x => ($(x).value = ""));
  save();
  refresh();
  toast("已添加单词");
  playSfx("correct");
};

$("importBtn").onclick = () => {
  const lines = $("bulkText").value.split(/\n/).map(x => x.trim()).filter(Boolean);
  let n = 0, skipped = 0;
  const existingSet = new Set(data.words.map(x => x.word.toLowerCase()));
  const baseId = Date.now();
  for (const line of lines) {
    const p = parseBulkLine(line);
    if (p.length >= 2 && p[0] && p[1]) {
      const key = p[0].toLowerCase();
      if (existingSet.has(key)) {
        skipped++;
        continue;
      }
      existingSet.add(key);
      data.words.push(makeWord([p[0], p[1], p[2] || "", p[3] || ""], baseId + n));
      n++;
    }
  }
  save();
  $("bulkText").value = "";
  refresh();
  toast(skipped ? `导入 ${n} 个，跳过重复 ${skipped} 个` : `成功导入 ${n} 个单词`);
  if (n) playSfx("correct");
};

$("exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `wordmate-backup-${today()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast("已导出词库备份");
};

$("importJsonBtn").onclick = () => $("importJsonFile").click();
$("importJsonFile").onchange = e => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ""));
      if (!parsed || !Array.isArray(parsed.words)) {
        toast("备份文件格式无效");
        return;
      }
      data = parsed;
      save();
      refresh();
      toast(`已恢复 ${data.words.length} 个单词`);
      playSfx("done");
    } catch (err) {
      toast("解析 JSON 失败");
    }
    e.target.value = "";
  };
  reader.readAsText(file);
};

$("resetBtn").onclick = () => {
  if (confirm("恢复初始词库会清除当前设备上的学习记录和自定义单词，确定继续吗？")) {
    localStorage.removeItem(KEY);
    localStorage.removeItem("wordmate_v2");
    localStorage.removeItem("wordmate_v1");
    location.reload();
  }
};

document.querySelectorAll("nav button").forEach(b => {
  b.onclick = () => {
    document.querySelectorAll("nav button").forEach(x => x.classList.toggle("active", x === b));
    ["home", "library", "stats", "settings"].forEach(x => $(x).classList.toggle("hidden", x !== b.dataset.tab));
    if (b.dataset.tab !== "home") stopAudio();
    if (b.dataset.tab === "home" || b.dataset.tab === "library" || b.dataset.tab === "stats") {
      refresh();
    }
    playSfx("click");
  };
});

// Keyboard shortcuts for desktop
document.addEventListener("keydown", e => {
  if (!$("editModal").classList.contains("hidden")) {
    if (e.key === "Escape") $("editModal").classList.add("hidden");
    return;
  }
  if ($("home").classList.contains("hidden")) return;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
  if (e.key.toLowerCase() === "r" || e.key.toLowerCase() === "p") {
    if (current) playPronunciation(current, true);
    return;
  }
  if (settings.studyMode === "quiz") {
    if (["1", "2", "3", "4"].includes(e.key)) {
      const btn = document.querySelector(`#quizOptions .quiz-opt[data-idx="${Number(e.key) - 1}"]`);
      if (btn) handleQuizPick(btn);
    }
    return;
  }
  if (e.code === "Space" || e.key === "Enter") {
    e.preventDefault();
    toggleReveal();
  } else if (e.key === "1" || e.key === "ArrowLeft") {
    rate(false);
  } else if (e.key === "2" || e.key === "ArrowRight") {
    rate(true);
  }
});

// Unlock audio on first user gesture (iOS/Safari)
function unlockAudio() {
  const ctx = getCtx();
  if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  if (pendingAutoPlay && current && settings.autoPlay) {
    pendingAutoPlay = false;
    playPronunciation(current, false);
  }
}
document.addEventListener("touchstart", unlockAudio, { once: true });
document.addEventListener("click", unlockAudio, { once: true });

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

initTheme();
initSettings();
refresh();
