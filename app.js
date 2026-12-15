const initial=[
["resistant","adj. 抵制的；有抵抗力的",""],
["grounds","n. 理由；根据",""],
["withstand","v. 经受住；承受",""],
["ego","n. 自我；自尊心",""],
["justifications","n. 正当理由；辩解",""],
["bolster","v. 支持；增强；巩固",""],
["fallacies","n. 谬论；谬误",""],
["knee-jerk","adj. 下意识的；未经思考的",""],
["nuanced","adj. 微妙的；细致入微的",""]
];
const KEY="wordmate_v1";
let data=JSON.parse(localStorage.getItem(KEY)||"null")||{words:initial.map((x,i)=>({id:i+1,word:x[0],meaning:x[1],example:x[2],level:0,due:0,seen:0,known:0})),daily:{date:"",done:[]},streak:1,lastDay:""};
const $=id=>document.getElementById(id);
// Theme preference: saved locally and kept when the app is reopened.
const THEME_KEY="wordmate_theme";
function applyTheme(theme){
  document.documentElement.dataset.theme=theme;
  const dark=theme==="dark";
  const meta=document.getElementById("themeColorMeta");
  if(meta)meta.setAttribute("content",dark?"#101114":"#f5f5f7");
  const btn=$("themeToggle");
  if(btn){btn.textContent=dark?"☀ 浅色":"☾ 深色";btn.setAttribute("aria-pressed",String(dark));}
}
function initTheme(){
  const saved=localStorage.getItem(THEME_KEY)||"light";
  applyTheme(saved);
  $("themeToggle").onclick=()=>{const next=document.documentElement.dataset.theme==="dark"?"light":"dark";localStorage.setItem(THEME_KEY,next);applyTheme(next);};
}

const today=()=>new Date().toISOString().slice(0,10);
function save(){localStorage.setItem(KEY,JSON.stringify(data))}
function dueWords(){let t=Date.now();return data.words.filter(w=>!w.due||w.due<=t)}
function dailyQueue(){let due=dueWords();let done=new Set(data.daily.date===today()?data.daily.done:[]);return due.filter(w=>!done.has(w.id)).slice(0,10)}
let queue=[],current=null,revealed=false;
function refresh(){if(data.daily.date!==today())data.daily={date:today(),done:[]};queue=dailyQueue();$("todayDone").textContent=data.daily.done.length;$("dueCount").textContent=dueWords().length;$("totalCount").textContent=data.words.length;$("progressBar").style.width=Math.min(100,data.daily.done.length/10*100)+"%";$("progressText").textContent=data.daily.done.length>=10?"今日目标已完成":`今日完成 ${data.daily.done.length} / 10`; $("datePill").textContent=new Date().toLocaleDateString("zh-CN",{month:"numeric",day:"numeric"});$("libCount").textContent=data.words.length+" 个单词";$("sTotal").textContent=data.words.length;$("sKnown").textContent=data.words.filter(w=>w.level>=2).length;$("sStreak").textContent=data.streak;renderList();renderStats();nextCard()}
function nextCard(){queue=dailyQueue();current=queue[0]||null;revealed=false;$("backMeaning").classList.add("hidden");$("backExample").classList.add("hidden");$("tapHint").classList.remove("hidden");$("revealBtn").classList.remove("hidden");$("againBtn").disabled=!current;$("knowBtn").disabled=!current;
if(!current){$("frontWord").textContent="今日任务完成";$("cardMode").textContent="做得不错";$("tapHint").textContent="可以去词库添加新词，或稍后回来复习";$("revealBtn").classList.add("hidden");$("queueLabel").textContent="已完成";return}
$("frontWord").textContent=current.word;$("cardMode").textContent=current.seen?"复习单词":"新单词";$("backMeaning").textContent=current.meaning;$("backExample").textContent=current.example||"";$("queueLabel").textContent="剩余 "+queue.length+" 个"}
function reveal(){if(!current)return;revealed=true;$("backMeaning").classList.remove("hidden");if(current.example){$("backExample").classList.remove("hidden")}$("tapHint").classList.add("hidden");$("revealBtn").classList.add("hidden")}
$("wordCard").onclick=reveal;$("revealBtn").onclick=reveal;
function rate(known){if(!current)return;if(!revealed)reveal();let w=current;w.seen++;if(known){w.known++;w.level=Math.min(5,w.level+1);let days=[1,2,4,7,15,30];w.due=Date.now()+days[w.level]*86400000}else{w.level=0;w.due=Date.now()+10*60*1000}
if(!data.daily.done.includes(w.id))data.daily.done.push(w.id);let d=today();if(data.lastDay!==d){if(data.lastDay){let diff=(new Date(d)-new Date(data.lastDay))/86400000;data.streak=diff===1?data.streak+1:1}else data.streak=1;data.lastDay=d}save();initTheme();
refresh();toast(known?"已记录为掌握":"已加入稍后复习")}
$("knowBtn").onclick=()=>rate(true);$("againBtn").onclick=()=>rate(false);
function renderList(){$("wordList").innerHTML=data.words.map(w=>`<div class="list-row"><div><b>${esc(w.word)}</b><div class="tag">${esc(w.meaning)}</div></div><div class="tag">${w.level>=2?"已掌握":w.seen?"学习中":"未学习"}</div></div>`).join("")||'<div class="empty">词库还是空的</div>'}
function renderStats(){$("masteryList").innerHTML=data.words.map(w=>`<div class="list-row"><div><b>${esc(w.word)}</b><div class="tag">${esc(w.meaning)}</div></div><div class="tag">${w.level>=2?"● 已掌握":w.seen?"◐ 学习中":"○ 未学习"}</div></div>`).join("")}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function toast(s){let t=$("toast");t.textContent=s;t.classList.remove("hidden");setTimeout(()=>t.classList.add("hidden"),1700)}
$("addBtn").onclick=()=>{let word=$("newWord").value.trim(),meaning=$("newMeaning").value.trim();if(!word||!meaning){toast("请填写英文和中文释义");return}data.words.push({id:Date.now(),word,meaning,example:$("newExample").value.trim(),level:0,due:0,seen:0,known:0});["newWord","newMeaning","newExample"].forEach(x=>$(x).value="");save();initTheme();
refresh();toast("已添加单词")};
$("importBtn").onclick=()=>{let lines=$("bulkText").value.split(/\n/).map(x=>x.trim()).filter(Boolean),n=0;for(let line of lines){let p=line.split(",");if(p.length>=2&&p[0].trim()&&p[1].trim()){data.words.push({id:Date.now()+n,word:p[0].trim(),meaning:p[1].trim(),example:(p[2]||"").trim(),level:0,due:0,seen:0,known:0});n++}}save();$("bulkText").value="";initTheme();
refresh();toast("导入 "+n+" 个单词")};
$("exportBtn").onclick=()=>{let blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="wordmate-backup.json";a.click();URL.revokeObjectURL(a.href)};
$("resetBtn").onclick=()=>{if(confirm("恢复初始词库会清除当前设备上的学习记录和自定义单词，确定继续吗？")){localStorage.removeItem(KEY);location.reload()}};
document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>{document.querySelectorAll("nav button").forEach(x=>x.classList.toggle("active",x===b));["home","library","stats"].forEach(x=>$(x).classList.toggle("hidden",x!==b.dataset.tab));refresh()});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
initTheme();
refresh();