const initial = [
  ["resistant", "adj. 抵制的；有抵抗力的", "", ""],
  ["grounds", "n. 理由；根据", "", ""],
  ["withstand", "v. 经受住；承受", "", ""],
  ["ego", "n. 自我；自尊心", "", ""],
  ["justifications", "n. 正当理由；辩解", "", ""],
  ["bolster", "v. 支持；增强；巩固", "", ""],
  ["fallacies", "n. 谬论；谬误", "", ""],
  ["knee-jerk", "adj. 下意识的；未经思考的", "", ""],
  ["nuanced", "adj. 微妙的；细致入微的", "", ""]
];

const KEY = "wordmate_v2";
const THEME_KEY = "wordmate_theme";
const SETTINGS_KEY = "wordmate_settings";

let data = JSON.parse(localStorage.getItem(KEY) || "null") || {
  words: initial.map((x, i) => ({
    id: i + 1,
    word: x[0],
    meaning: x[1],
    example: x[2] || "",
    image: x[3] || "",
    audio: "",
    phonetic: "",
    level: 0,
    due: 0,
    seen: 0,
    known: 0
  })),
  daily: { date: "", done: [] },
  streak: 1,
  lastDay: ""
};

// migrate old data if needed
if (data.words && data.words.length && !("image" in data.words[0])) {
  data.words.forEach(w => {
    w.image = w.image || "";
    w.audio = w.audio || "";
    w.phonetic = w.phonetic || "";
  });
  localStorage.setItem(KEY, JSON.stringify(data));
}

const $ = id => document.getElementById(id);

// ---------- Theme ----------
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const dark = theme === "dark";
  const meta = document.getElementById("themeColorMeta");
  if (meta) meta.setAttribute("content", dark ? "#101114" : "#f5f5f7");
  const btn = $("themeToggle");
  if (btn) {
    btn.textContent = dark ? "☀ 浅色" : "☾ 深色";
    btn.setAttribute("aria-pressed", String(dark));
  }
}
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "light";
  applyTheme(saved);
  $("themeToggle").onclick = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  };
}

// ---------- Settings ----------
let settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null") || {
  autoPlay: true,
  sfx: true
};
function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
function initSettings() {
  const autoToggle = $("autoPlayToggle");
  const sfxToggle = $("sfxToggle");
  if (autoToggle) {
    autoToggle.classList.toggle("on", settings.autoPlay);
    autoToggle.setAttribute("aria-checked", String(settings.autoPlay));
    autoToggle.onclick = () => {
      settings.autoPlay = !settings.autoPlay;
      autoToggle.classList.toggle("on", settings.autoPlay);
      autoToggle.setAttribute("aria-checked", String(settings.autoPlay));
      saveSettings();
      playSfx("click");
    };
  }
  if (sfxToggle) {
    sfxToggle.classList.toggle("on", settings.sfx);
    sfxToggle.setAttribute("aria-checked", String(settings.sfx));
    sfxToggle.onclick = () => {
      settings.sfx = !settings.sfx;
      sfxToggle.classList.toggle("on", settings.sfx);
      sfxToggle.setAttribute("aria-checked", String(settings.sfx));
      saveSettings();
      if (settings.sfx) playSfx("click");
    };
  }
}

// ---------- Sound Effects (Web Audio) ----------
let audioCtx = null;
function getCtx() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {}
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

// ---------- Audio Playback ----------
let currentAudio = null;
function stopAudio() {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch (e) {}
    currentAudio = null;
  }
  if (window.speechSynthesis) speechSynthesis.cancel();
  const btn = $("playAudioBtn");
  if (btn) btn.classList.remove("playing");
}

function playWithTTS(word) {
  if (!window.speechSynthesis) return false;
  stopAudio();
  const u = new SpeechSynthesisUtterance(word);
  u.lang = "en-US";
  u.rate = 0.9;
  const btn = $("playAudioBtn");
  if (btn) btn.classList.add("playing");
  u.onend = u.onerror = () => {
    if (btn) btn.classList.remove("playing");
  };
  speechSynthesis.speak(u);
  return true;
}

function playPronunciation(wordObj) {
  if (!wordObj) return;
  stopAudio();
  const btn = $("playAudioBtn");
  if (btn) btn.classList.add("playing");

  // Prefer cached or fetched audio URL
  if (wordObj.audio) {
    const a = new Audio(wordObj.audio);
    currentAudio = a;
    a.onended = a.onerror = () => {
      if (btn) btn.classList.remove("playing");
      currentAudio = null;
      // fallback on error
      if (a.error) playWithTTS(wordObj.word);
    };
    a.play().catch(() => {
      playWithTTS(wordObj.word);
    });
    return;
  }
  // fallback TTS
  if (!playWithTTS(wordObj.word) && btn) {
    btn.classList.remove("playing");
  }
}

// Fetch pronunciation + phonetic from Free Dictionary API
async function enrichWord(w) {
  if (!w || (w.audio && w.phonetic)) return w;
  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(w.word.toLowerCase())}`, {
      signal: AbortSignal.timeout(4000)
    });
    if (!res.ok) return w;
    const json = await res.json();
    if (!Array.isArray(json) || !json[0]) return w;
    const entry = json[0];
    // phonetic
    if (!w.phonetic) {
      w.phonetic = entry.phonetic || (entry.phonetics && entry.phonetics.find(p => p.text)?.text) || "";
    }
    // audio
    if (!w.audio) {
      const withAudio = (entry.phonetics || []).find(p => p.audio && p.audio.length > 5);
      if (withAudio) {
        let url = withAudio.audio;
        if (url.startsWith("//")) url = "https:" + url;
        w.audio = url;
      }
    }
    // soft save
    save();
  } catch (e) {
    // offline or fail — ignore
  }
  return w;
}

// ---------- Core Logic ----------
const today = () => new Date().toISOString().slice(0, 10);
function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
}
function dueWords() {
  const t = Date.now();
  return data.words.filter(w => !w.due || w.due <= t);
}
function dailyQueue() {
  const due = dueWords();
  const done = new Set(data.daily.date === today() ? data.daily.done : []);
  return due.filter(w => !done.has(w.id)).slice(0, 10);
}

let queue = [], current = null, revealed = false;

function setImage(w) {
  const img = $("wordImg");
  const ph = $("imgPlaceholder");
  if (!img || !ph) return;
  if (w && w.image) {
    img.src = w.image;
    img.onload = () => {
      img.classList.remove("hidden");
      ph.classList.add("hidden");
    };
    img.onerror = () => {
      img.classList.add("hidden");
      ph.classList.remove("hidden");
      ph.textContent = (w.word || "?").charAt(0).toUpperCase();
    };
  } else {
    img.classList.add("hidden");
    img.removeAttribute("src");
    ph.classList.remove("hidden");
    ph.textContent = (w && w.word ? w.word.charAt(0) : "?").toUpperCase();
  }
}

function showFeedback(emoji) {
  const el = $("cardFeedback");
  if (!el) return;
  el.textContent = emoji;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 450);
}

function nextCard() {
  stopAudio();
  queue = dailyQueue();
  current = queue[0] || null;
  revealed = false;
  $("backMeaning").classList.add("hidden");
  $("backExample").classList.add("hidden");
  $("tapHint").classList.remove("hidden");
  $("revealBtn").classList.remove("hidden");
  $("againBtn").disabled = !current;
  $("knowBtn").disabled = !current;
  $("playAudioBtn").disabled = !current;

  if (!current) {
    $("frontWord").textContent = "今日任务完成";
    $("cardMode").textContent = "做得不错";
    $("phoneticText").textContent = "";
    $("tapHint").textContent = "可以去词库添加新词，或稍后回来复习";
    $("revealBtn").classList.add("hidden");
    $("queueLabel").textContent = "已完成";
    setImage(null);
    $("imgPlaceholder").textContent = "✓";
    playSfx("done");
    return;
  }

  $("frontWord").textContent = current.word;
  $("cardMode").textContent = current.seen ? "复习单词" : "新单词";
  $("backMeaning").textContent = current.meaning;
  $("backExample").textContent = current.example || "";
  $("phoneticText").textContent = current.phonetic || "";
  $("queueLabel").textContent = "剩余 " + queue.length + " 个";
  setImage(current);

  // enrich in background then update UI + optional autoplay
  enrichWord(current).then(w => {
    if (current && current.id === w.id) {
      $("phoneticText").textContent = w.phonetic || "";
      if (settings.autoPlay) {
        setTimeout(() => playPronunciation(w), 280);
      }
    }
  });
}

function reveal() {
  if (!current || revealed) return;
  revealed = true;
  $("backMeaning").classList.remove("hidden");
  if (current.example) $("backExample").classList.remove("hidden");
  $("tapHint").classList.add("hidden");
  $("revealBtn").classList.add("hidden");
  playSfx("reveal");
}

function rate(known) {
  if (!current) return;
  if (!revealed) reveal();
  const w = current;
  w.seen++;
  if (known) {
    w.known++;
    w.level = Math.min(5, w.level + 1);
    const days = [1, 2, 4, 7, 15, 30];
    w.due = Date.now() + days[w.level] * 86400000;
    playSfx("correct");
    showFeedback("✓");
  } else {
    w.level = 0;
    w.due = Date.now() + 10 * 60 * 1000;
    playSfx("wrong");
    showFeedback("×");
  }
  if (!data.daily.done.includes(w.id)) data.daily.done.push(w.id);
  const d = today();
  if (data.lastDay !== d) {
    if (data.lastDay) {
      const diff = (new Date(d) - new Date(data.lastDay)) / 86400000;
      data.streak = diff === 1 ? data.streak + 1 : 1;
    } else data.streak = 1;
    data.lastDay = d;
  }
  save();
  setTimeout(() => refresh(), 380);
  toast(known ? "已记录为掌握" : "已加入稍后复习");
}

function refresh() {
  if (data.daily.date !== today()) data.daily = { date: today(), done: [] };
  queue = dailyQueue();
  $("todayDone").textContent = data.daily.done.length;
  $("dueCount").textContent = dueWords().length;
  $("totalCount").textContent = data.words.length;
  $("progressBar").style.width = Math.min(100, (data.daily.done.length / 10) * 100) + "%";
  $("progressText").textContent =
    data.daily.done.length >= 10 ? "今日目标已完成" : `今日完成 ${data.daily.done.length} / 10`;
  $("datePill").textContent = new Date().toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
  $("libCount").textContent = data.words.length + " 个单词";
  $("sTotal").textContent = data.words.length;
  $("sKnown").textContent = data.words.filter(w => w.level >= 2).length;
  $("sStreak").textContent = data.streak;
  renderList();
  renderStats();
  nextCard();
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

function renderList() {
  $("wordList").innerHTML =
    data.words
      .map(
        w => `<div class="list-row">
      <div style="display:flex;align-items:center;gap:10px">
        ${w.image ? `<img src="${esc(w.image)}" alt="" style="width:36px;height:36px;border-radius:8px;object-fit:cover" onerror="this.style.display='none'">` : `<div style="width:36px;height:36px;border-radius:8px;background:var(--soft);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:var(--muted)">${esc((w.word || "?").charAt(0).toUpperCase())}</div>`}
        <div><b>${esc(w.word)}</b><div class="tag">${esc(w.meaning)}</div></div>
      </div>
      <div class="tag">${w.level >= 2 ? "已掌握" : w.seen ? "学习中" : "未学习"}</div>
    </div>`
      )
      .join("") || '<div class="empty">词库还是空的</div>';
}

function renderStats() {
  $("masteryList").innerHTML = data.words
    .map(
      w => `<div class="list-row">
      <div><b>${esc(w.word)}</b><div class="tag">${esc(w.meaning)}</div></div>
      <div class="tag">${w.level >= 2 ? "● 已掌握" : w.seen ? "◐ 学习中" : "○ 未学习"}</div>
    </div>`
    )
    .join("");
}

function toast(s) {
  const t = $("toast");
  t.textContent = s;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 1700);
}

// ---------- Events ----------
$("wordCard").onclick = e => {
  // don't trigger reveal when clicking the audio button
  if (e.target.closest("#playAudioBtn")) return;
  reveal();
};
$("revealBtn").onclick = reveal;
$("knowBtn").onclick = () => rate(true);
$("againBtn").onclick = () => rate(false);
$("playAudioBtn").onclick = e => {
  e.stopPropagation();
  if (current) playPronunciation(current);
};

$("addBtn").onclick = () => {
  const word = $("newWord").value.trim();
  const meaning = $("newMeaning").value.trim();
  if (!word || !meaning) {
    toast("请填写英文和中文释义");
    return;
  }
  data.words.push({
    id: Date.now(),
    word,
    meaning,
    example: $("newExample").value.trim(),
    image: $("newImage").value.trim(),
    audio: "",
    phonetic: "",
    level: 0,
    due: 0,
    seen: 0,
    known: 0
  });
  ["newWord", "newMeaning", "newExample", "newImage"].forEach(x => ($(x).value = ""));
  save();
  refresh();
  toast("已添加单词");
  playSfx("correct");
};

$("importBtn").onclick = () => {
  const lines = $("bulkText").value
    .split(/\n/)
    .map(x => x.trim())
    .filter(Boolean);
  let n = 0;
  for (const line of lines) {
    const p = line.split(",");
    if (p.length >= 2 && p[0].trim() && p[1].trim()) {
      data.words.push({
        id: Date.now() + n,
        word: p[0].trim(),
        meaning: p[1].trim(),
        example: (p[2] || "").trim(),
        image: (p[3] || "").trim(),
        audio: "",
        phonetic: "",
        level: 0,
        due: 0,
        seen: 0,
        known: 0
      });
      n++;
    }
  }
  save();
  $("bulkText").value = "";
  refresh();
  toast("导入 " + n + " 个单词");
  if (n) playSfx("correct");
};

$("exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "wordmate-backup.json";
  a.click();
  URL.revokeObjectURL(a.href);
};

$("resetBtn").onclick = () => {
  if (confirm("恢复初始词库会清除当前设备上的学习记录和自定义单词，确定继续吗？")) {
    localStorage.removeItem(KEY);
    location.reload();
  }
};

document.querySelectorAll("nav button").forEach(b => {
  b.onclick = () => {
    document.querySelectorAll("nav button").forEach(x => x.classList.toggle("active", x === b));
    ["home", "library", "stats"].forEach(x => $(x).classList.toggle("hidden", x !== b.dataset.tab));
    refresh();
    playSfx("click");
  };
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

initTheme();
initSettings();
refresh();
