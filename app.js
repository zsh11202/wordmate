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

const KEY = "wordmate_v3";
const THEME_KEY = "wordmate_theme";
const SETTINGS_KEY = "wordmate_settings_v3";

function makeWord(x, id) {
  return {
    id: id || Date.now(),
    word: x[0],
    meaning: x[1],
    example: x[2] || "",
    image: x[3] || "",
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
  // try migrate from v2
  const old = JSON.parse(localStorage.getItem("wordmate_v2") || localStorage.getItem("wordmate_v1") || "null");
  if (old && old.words) {
    data = old;
    data.words.forEach(w => {
      w.image = w.image || "";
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
}

const $ = id => document.getElementById(id);
const today = () => new Date().toISOString().slice(0, 10);

function fmtDate(d) {
  if (!d) return "";
  try {
    const dt = new Date(d + "T12:00:00");
    return dt.toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
  } catch (e) {
    return d;
  }
}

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
  sfx: true,
  dailyTarget: 10,
  autoImg: false
};
function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
function initSettings() {
  const autoToggle = $("autoPlayToggle");
  const sfxToggle = $("sfxToggle");
  const autoImgToggle = $("autoImgToggle");
  const dailySelect = $("dailyTargetSelect");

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

  function wireToggle(el, key) {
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
      if (key === "dailyTarget") refresh();
    };
  }
  wireToggle(autoToggle, "autoPlay");
  wireToggle(sfxToggle, "sfx");
  wireToggle(autoImgToggle, "autoImg");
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

// ---------- Audio (must play when card appears) ----------
let currentAudio = null;
function stopAudio() {
  if (currentAudio) {
    try { currentAudio.pause(); currentAudio.currentTime = 0; } catch (e) {}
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
  u.rate = 0.92;
  const btn = $("playAudioBtn");
  if (btn) btn.classList.add("playing");
  u.onend = u.onerror = () => { if (btn) btn.classList.remove("playing"); };
  speechSynthesis.speak(u);
  return true;
}

function playPronunciation(wordObj, force) {
  if (!wordObj) return;
  // always try to play when force or autoPlay
  if (!force && !settings.autoPlay) return;
  stopAudio();
  const btn = $("playAudioBtn");
  if (btn) btn.classList.add("playing");

  if (wordObj.audio) {
    const a = new Audio(wordObj.audio);
    currentAudio = a;
    a.onended = () => {
      if (btn) btn.classList.remove("playing");
      currentAudio = null;
    };
    a.onerror = () => {
      currentAudio = null;
      playWithTTS(wordObj.word);
    };
    a.play().catch(() => playWithTTS(wordObj.word));
    return;
  }
  if (!playWithTTS(wordObj.word) && btn) btn.classList.remove("playing");
}

async function enrichWord(w) {
  if (!w) return w;
  let changed = false;
  // dictionary audio + phonetic
  if (!w.audio || !w.phonetic) {
    try {
      const res = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(w.word.toLowerCase())}`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json) && json[0]) {
          const entry = json[0];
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
        }
      }
    } catch (e) {}
  }

  // optional auto image (keyword based, best-effort)
  if (settings.autoImg && !w.image) {
    // loremflickr is keyword-based and free; may fail or be unrelated
    w.image = `https://loremflickr.com/400/250/${encodeURIComponent(w.word.split(/\s+/)[0])},english?lock=${hashCode(w.word)}`;
    changed = true;
  }

  if (changed) save();
  return w;
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

// ---------- Core scheduling (date-aware, prioritize unseen) ----------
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

/**
 * Daily queue:
 * 1. Unseen words first
 * 2. Then due review words (not yet done today)
 * 3. Cap at settings.dailyTarget
 * Already done today are excluded.
 */
function dailyQueue() {
  const target = settings.dailyTarget || 10;
  const doneSet = new Set(data.daily.date === today() ? data.daily.done : []);
  const pool = data.words.filter(w => !doneSet.has(w.id));

  const unseen = pool.filter(isNew);
  const dueReview = pool.filter(w => !isNew(w) && isDue(w));
  // optional: some not-due but previously seen for interleaving (lower priority)
  const extra = pool.filter(w => !isNew(w) && !isDue(w));

  const ordered = [...unseen, ...dueReview, ...extra];
  return ordered.slice(0, target);
}

function planSummary(q) {
  const newN = q.filter(isNew).length;
  const revN = q.length - newN;
  const target = settings.dailyTarget || 10;
  return `今日计划 ${q.length} / ${target} 词：新词 ${newN} 个，复习 ${revN} 个。优先未学习与到期词。`;
}

let queue = [], current = null, revealed = false;
let libFilter = "all";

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

  const planEl = $("planBox");
  if (planEl) planEl.textContent = planSummary(queue);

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
  $("cardMode").textContent = isNew(current) ? "新单词 · 未学习" : (isMastered(current) ? "复习 · 已掌握" : "复习单词");
  $("backMeaning").textContent = current.meaning;
  $("backExample").textContent = current.example || "";
  $("phoneticText").textContent = current.phonetic || "";
  $("queueLabel").textContent = "剩余 " + queue.length + " 个";
  setImage(current);

  // always try to ensure audio, then MUST play
  enrichWord(current).then(w => {
    if (!current || current.id !== w.id) return;
    $("phoneticText").textContent = w.phonetic || "";
    if (w.image) setImage(w);
    // 强制：每个词出现时一定尝试读音
    playPronunciation(w, true);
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
  const d = today();
  if (!w.firstSeen) w.firstSeen = d;
  w.lastReviewed = d;
  w.seen = (w.seen || 0) + 1;

  if (known) {
    w.known = (w.known || 0) + 1;
    w.level = Math.min(5, (w.level || 0) + 1);
    const days = [1, 2, 4, 7, 15, 30];
    w.due = Date.now() + days[w.level] * 86400000;
    playSfx("correct");
    showFeedback("✓");
  } else {
    w.level = 0;
    w.due = Date.now() + 10 * 60 * 1000; // 10 min later
    playSfx("wrong");
    showFeedback("×");
  }

  if (!data.daily.done.includes(w.id)) data.daily.done.push(w.id);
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
  if (libFilter === "new") return data.words.filter(isNew);
  if (libFilter === "learning") return data.words.filter(isLearning);
  if (libFilter === "mastered") return data.words.filter(isMastered);
  return data.words;
}

function renderList() {
  const list = filteredWords();
  $("wordList").innerHTML =
    list
      .map(w => {
        const dateStr = w.lastReviewed
          ? `最近 ${fmtDate(w.lastReviewed)}`
          : w.firstSeen
          ? `首次 ${fmtDate(w.firstSeen)}`
          : "尚未学习";
        return `<div class="list-row">
      <div style="display:flex;align-items:center;gap:10px;min-width:0">
        ${
          w.image
            ? `<img src="${esc(w.image)}" alt="" style="width:36px;height:36px;border-radius:8px;object-fit:cover;flex-shrink:0" onerror="this.style.display='none'">`
            : `<div style="width:36px;height:36px;border-radius:8px;background:var(--soft);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;color:var(--muted);flex-shrink:0">${esc((w.word || "?").charAt(0).toUpperCase())}</div>`
        }
        <div style="min-width:0">
          <b>${esc(w.word)}</b> ${statusBadge(w)}
          <div class="tag">${esc(w.meaning)}</div>
          <div class="tag">${dateStr}</div>
        </div>
      </div>
      <div class="tag" style="flex-shrink:0">${statusLabel(w)}</div>
    </div>`;
      })
      .join("") || '<div class="empty">当前分类下没有单词</div>';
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

function toast(s) {
  const t = $("toast");
  t.textContent = s;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 1700);
}

// ---------- Events ----------
$("wordCard").onclick = e => {
  if (e.target.closest("#playAudioBtn")) return;
  reveal();
};
$("revealBtn").onclick = reveal;
$("knowBtn").onclick = () => rate(true);
$("againBtn").onclick = () => rate(false);
$("playAudioBtn").onclick = e => {
  e.stopPropagation();
  if (current) playPronunciation(current, true);
};

// library filters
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
  let n = 0;
  for (const line of lines) {
    const p = line.split(",");
    if (p.length >= 2 && p[0].trim() && p[1].trim()) {
      data.words.push(
        makeWord(
          [p[0].trim(), p[1].trim(), (p[2] || "").trim(), (p[3] || "").trim()],
          Date.now() + n
        )
      );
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
    localStorage.removeItem("wordmate_v2");
    localStorage.removeItem("wordmate_v1");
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

// unlock audio on first user gesture (iOS/Safari)
function unlockAudio() {
  const ctx = getCtx();
  if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
  document.removeEventListener("touchstart", unlockAudio);
  document.removeEventListener("click", unlockAudio);
}
document.addEventListener("touchstart", unlockAudio, { once: true });
document.addEventListener("click", unlockAudio, { once: true });

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

initTheme();
initSettings();
refresh();
