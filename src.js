import "./style.css";

const STORE = "project-reclaim-v4";
const defaults = {
  tasks: [], goals: [], routines: [], transactions: [], moods: [], weights: [],
  memories: [], chat: [], notes: "", profile: { name: "" }, settings: { voice: true, voiceURI: "", rate: 0.92, pitch: 0.90 },
  focus: { sessions: 0 }
};
let data = load();
data.settings = { ...defaults.settings, ...(data.settings || {}) };
let current = "home";
let listening = false;
let activeRecognition = null;
let lastSpokenText = "";
let timer = null;
let secondsLeft = 25 * 60;

function load() {
  try { return { ...structuredClone(defaults), ...JSON.parse(localStorage.getItem(STORE) || "{}") }; }
  catch { return structuredClone(defaults); }
}
function save() { localStorage.setItem(STORE, JSON.stringify(data)); }
function esc(v="") { return String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function id() { return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random()); }
function today() { return new Date().toISOString().slice(0,10); }
function money(n) { return new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP"}).format(Number(n)||0); }
function dateLabel(d) { if(!d) return "No date"; return new Date(d+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"}); }
function completed() { return data.tasks.filter(t=>t.done).length; }
function openTasks() { return data.tasks.filter(t=>!t.done); }

const nav = [
  ["home","⌂","Home"],["jimmy","✦","Jimmy"],["day","☀","My Day"],["tasks","✓","Tasks"],
  ["routines","↻","Routines"],["focus","◷","Mind & Focus"],["goals","◎","Goals"],
  ["health","♡","Health"],["budget","£","Budget"],["rewards","♛","Rewards"],["settings","⚙","Settings"]
];

function shell() {
  document.querySelector("#app").innerHTML = `
    <aside class="sidebar">
      <div class="brand"><div class="brand-mark">♛</div><div><b>PROJECT RECLAIM</b><small>YOUR LIFE, YOUR PACE</small></div></div>
      <div class="nav-label">YOUR SPACE</div>
      <nav>${nav.map(([key,ico,label])=>`<button class="nav-btn ${current===key?"active":""}" data-page="${key}"><span>${ico}</span>${label}</button>`).join("")}</nav>
      <div class="side-bottom"><div class="mini-jimmy">J</div><div><b>Jimmy's here</b><small>One step at a time.</small></div></div>
    </aside>
    <main class="main">
      <header class="topbar"><div><span class="eyebrow">PROJECT RECLAIM / V4</span><h1>${nav.find(x=>x[0]===current)?.[2]||"Home"}</h1></div><button class="top-talk" data-page="jimmy">✦ Talk to Jimmy</button></header>
      <section id="view">${pageContent()}</section>
      <footer>Project Reclaim V4 <span>Small steps still count.</span></footer>
    </main>`;
  document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>{current=b.dataset.page;shell();}));
  wirePage();
}
function pageContent() {
  const name = data.profile.name ? `, ${esc(data.profile.name)}` : "";
  const due = openTasks().filter(t=>!t.due || t.due<=today()).length;
  if(current==="home") return `
    <div class="hero">
      <div class="hero-copy"><span class="pill">YOUR PERSONAL COMPANION</span><h2>Good to see you${name}.</h2><p>Let's make today feel a little more manageable. You don't have to do everything at once.</p><button class="primary" data-page="jimmy">Talk to Jimmy <span>→</span></button></div>
      <div class="jimmy-stage"><div class="spark s1">✦</div><div class="jimmy" aria-label="Jimmy the orange and white robot"><div class="crown">♛</div><div class="antenna"></div><div class="robot-head"><div class="eye"></div><div class="eye"></div><div class="smile"></div></div><div class="robot-body"><div class="chest">J</div></div><div class="robot-foot"></div></div><div class="spark s2">✧</div><div class="jimmy-caption">JIMMY <span>• READY WHEN YOU ARE</span></div></div>
    </div>
    <div class="section-heading"><div><span class="eyebrow">A LITTLE CLARITY</span><h2>Your day at a glance</h2></div><button class="text-btn" data-page="day">View my day →</button></div>
    <div class="stat-grid">
      <div class="stat-card"><span class="stat-icon violet">✓</span><small>OPEN TASKS</small><strong>${openTasks().length}</strong><span>Things still on your list</span></div>
      <div class="stat-card"><span class="stat-icon cyan">◎</span><small>GOALS IN MOTION</small><strong>${data.goals.length}</strong><span>Your progress, your pace</span></div>
      <div class="stat-card"><span class="stat-icon orange">♡</span><small>WELLBEING CHECK-INS</small><strong>${data.moods.length}</strong><span>Moments you've logged</span></div>
      <div class="stat-card"><span class="stat-icon green">✦</span><small>TASKS COMPLETED</small><strong>${completed()}</strong><span>Every bit of progress counts</span></div>
    </div>
    <div class="two-col">
      <div class="panel"><div class="panel-head"><div><span class="eyebrow">YOUR NEXT STEPS</span><h3>Today's priorities</h3></div><button class="text-btn" data-page="tasks">All tasks →</button></div>
      ${data.tasks.filter(t=>!t.done).slice(0,4).map(taskRow).join("") || `<div class="empty">Nothing on the list yet. That's a clean slate.</div>`}
      <button class="secondary full" data-page="tasks">＋ Add a task</button></div>
      <div class="panel jimmy-note"><span class="eyebrow">A NOTE FROM JIMMY</span><div class="quote-mark">“</div><h3>Progress doesn't have to be perfect.</h3><p>Pick one thing that would make today feel easier. We'll take it from there.</p><button class="text-btn" data-page="jimmy">Let's talk →</button></div>
    </div>`;
  if(current==="jimmy") return `
    <div class="chat-layout"><div class="chat-main panel"><div class="chat-head"><div class="mini-jimmy large">J</div><div><b>Jimmy</b><small><span class="online"></span> Your companion</small></div><button class="text-btn right" id="clear-chat">Clear chat</button></div>
    <div id="messages" class="messages">${data.chat.length?data.chat.map(messageHTML).join(""):`<div class="welcome-chat"><div class="mini-jimmy jumbo">J</div><h2>Hi${name}!</h2><p>I'm Jimmy. What's on your mind? We can figure it out together.</p><div class="suggestions"><button class="suggestion" data-prompt="Help me plan my day">Help me plan my day</button><button class="suggestion" data-prompt="I'm feeling overwhelmed">I'm feeling overwhelmed</button><button class="suggestion" data-prompt="Help me get started on something">Help me get started</button></div></div>`}</div>
    <div class="chat-compose"><textarea id="chat-input" rows="1" placeholder="Message Jimmy…"></textarea><button class="mic" id="mic-btn" title="Talk to Jimmy" aria-label="Talk to Jimmy">🎙</button><button class="voice-action" id="replay-btn" title="Hear Jimmy again" aria-label="Hear Jimmy again">🔊</button><button class="voice-action" id="stop-voice-btn" title="Stop Jimmy speaking" aria-label="Stop speaking">■</button><button class="send" id="send-btn" aria-label="Send message">↑</button></div><div class="chat-foot"><span id="voice-status" aria-live="polite">Tap the microphone to talk. Jimmy can speak his replies.</span><span>Your chat is saved on this device.</span></div></div>
    <aside class="panel jimmy-side"><div class="jimmy-stage compact"><div class="jimmy"><div class="crown">♛</div><div class="antenna"></div><div class="robot-head"><div class="eye"></div><div class="eye"></div><div class="smile"></div></div><div class="robot-body"><div class="chest">J</div></div><div class="robot-foot"></div></div></div><h3>Here for the big stuff and the little stuff.</h3><p>Talk things through, untangle a busy mind or work out your next step.</p><div class="tip"><b>Jimmy's approach</b><span>Kind, practical and one step at a time.</span></div></aside></div>`;
  if(current==="day") return `<div class="section-heading"><div><span class="eyebrow">${new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})}</span><h2>Let's keep today realistic.</h2></div><button class="primary" data-page="jimmy">Plan with Jimmy →</button></div><div class="panel"><h3>Today's tasks</h3>${data.tasks.filter(t=>!t.done && (!t.due||t.due<=today())).map(taskRow).join("")||`<div class="empty">You're clear for today. You can add something if you need to.</div>`}</div><div class="panel"><h3>Quick reflection</h3><textarea id="daily-notes" class="field" rows="4" placeholder="What's on your mind today?">${esc(data.notes)}</textarea><button class="primary" id="save-notes">Save reflection</button></div>`;
  if(current==="tasks") return `<div class="section-heading"><div><span class="eyebrow">MAKE IT MANAGEABLE</span><h2>Your task list</h2></div></div><div class="panel"><form id="task-form" class="inline-form"><input class="field" name="title" required placeholder="What needs doing?" /><input class="field" name="due" type="date" /><select class="field" name="priority"><option value="normal">Normal priority</option><option value="high">High priority</option><option value="low">Low priority</option></select><button class="primary">＋ Add task</button></form><div class="task-list">${data.tasks.length?data.tasks.map(taskRow).join(""):`<div class="empty">No tasks yet. Add one small thing to get started.</div>`}</div></div>`;
  if(current==="routines") return `<div class="section-heading"><div><span class="eyebrow">GENTLE STRUCTURE</span><h2>Routines that work for you</h2></div></div><div class="panel"><form id="routine-form" class="inline-form"><input class="field" name="title" required placeholder="e.g. Take a few minutes to reset" /><select class="field" name="when"><option>Morning</option><option>Afternoon</option><option>Evening</option><option>Anytime</option></select><button class="primary">＋ Add routine</button></form><div class="task-list">${data.routines.map(r=>`<div class="task-row"><label><input type="checkbox" data-routine="${r.id}" ${r.done===today()?"checked":""}> <span><b>${esc(r.title)}</b><small>${esc(r.when)} · ${r.done===today()?"Done today":"No pressure — whenever you're ready"}</small></span></label><button class="icon-btn" data-delete-routine="${r.id}">×</button></div>`).join("")||`<div class="empty">Create routines that make life a little easier.</div>`}</div></div>`;
  if(current==="focus") return `<div class="focus-grid"><div class="panel focus-panel"><span class="eyebrow">MIND & FOCUS</span><h2>One thing at a time.</h2><p>Choose a small focus window. You can stop whenever you need to.</p><div class="timer" id="timer">${fmt(secondsLeft)}</div><div class="timer-controls"><button class="primary" id="timer-start">Start focus</button><button class="secondary" id="timer-reset">Reset</button></div><div class="timer-presets"><button data-min="5">5 min</button><button data-min="15">15 min</button><button data-min="25">25 min</button></div><p class="muted">Completed focus sessions: ${data.focus.sessions||0}</p></div><div class="panel"><span class="eyebrow">BRAIN DUMP</span><h3>Get it out of your head.</h3><p>Write down anything that's taking up mental space.</p><textarea id="brain-dump" class="field" rows="8" placeholder="Everything on your mind…">${esc(data.brainDump||"")}</textarea><button class="primary" id="save-dump">Save brain dump</button><button class="text-btn" data-page="jimmy">Break it down with Jimmy →</button></div></div>`;
  if(current==="goals") return `<div class="section-heading"><div><span class="eyebrow">YOUR DIRECTION</span><h2>Goals and progress</h2></div></div><div class="panel"><form id="goal-form" class="inline-form"><input class="field" name="title" required placeholder="What would you like to work towards?" /><input class="field" name="target" type="date" /><button class="primary">＋ Add goal</button></form><div class="goal-list">${data.goals.map(g=>`<div class="goal"><div class="goal-top"><b>${esc(g.title)}</b><small>${g.target?`Target ${dateLabel(g.target)}`:"No target date"}</small></div><div class="progress"><span style="width:${g.progress||0}%"></span></div><div class="goal-bottom"><input type="range" min="0" max="100" value="${g.progress||0}" data-goal="${g.id}"><b>${g.progress||0}%</b><button class="icon-btn" data-delete-goal="${g.id}">×</button></div></div>`).join("")||`<div class="empty">Your goals can start small. What matters to you?</div>`}</div></div>`;
  if(current==="health") return `<div class="section-heading"><div><span class="eyebrow">LOOKING AFTER YOU</span><h2>Health and wellbeing</h2></div></div><div class="two-col"><div class="panel"><h3>Daily check-in</h3><form id="mood-form"><label class="field-label">How are you feeling?</label><select class="field" name="mood"><option>Good</option><option>Okay</option><option>Low</option><option>Anxious</option><option>Overwhelmed</option><option>Not sure</option></select><textarea class="field" name="note" rows="3" placeholder="Anything you'd like to note?"></textarea><button class="primary">Save check-in</button></form><h3 class="subhead">Recent check-ins</h3>${data.moods.slice(-5).reverse().map(m=>`<div class="simple-row"><b>${esc(m.mood)}</b><small>${dateLabel(m.date)} ${esc(m.note||"")}</small></div>`).join("")||`<div class="empty">Your check-ins will appear here.</div>`}</div><div class="panel"><h3>Weight tracking</h3><p class="muted">Optional personal tracking. This is not a medical assessment.</p><form id="weight-form" class="inline-form"><input class="field" name="weight" type="number" step="0.1" min="0" required placeholder="Weight (kg)" /><button class="primary">Log weight</button></form>${data.weights.slice(-8).reverse().map(w=>`<div class="simple-row"><b>${esc(w.weight)} kg</b><small>${dateLabel(w.date)}</small></div>`).join("")||`<div class="empty">No weight entries recorded.</div>`}</div></div>`;
  if(current==="budget") {
    const income=data.transactions.filter(t=>t.type==="income").reduce((a,t)=>a+t.amount,0);
    const spend=data.transactions.filter(t=>t.type==="expense").reduce((a,t)=>a+t.amount,0);
    return `<div class="stat-grid"><div class="stat-card"><small>RECORDED INCOME</small><strong>${money(income)}</strong></div><div class="stat-card"><small>RECORDED SPENDING</small><strong>${money(spend)}</strong></div><div class="stat-card"><small>DIFFERENCE</small><strong>${money(income-spend)}</strong></div></div><div class="panel"><h3>Add a transaction</h3><form id="money-form" class="inline-form"><input class="field" name="title" required placeholder="Description" /><input class="field" name="amount" type="number" min="0.01" step="0.01" required placeholder="Amount (£)" /><select class="field" name="type"><option value="expense">Expense</option><option value="income">Income</option></select><input class="field" name="date" type="date" value="${today()}" /><button class="primary">＋ Add</button></form><h3 class="subhead">Transactions</h3>${data.transactions.slice().reverse().map(t=>`<div class="task-row"><span><b>${esc(t.title)}</b><small>${dateLabel(t.date)} · ${t.type}</small></span><b class="${t.type==="income"?"positive":"negative"}">${t.type==="income"?"+":"−"}${money(t.amount)}</b><button class="icon-btn" data-delete-transaction="${t.id}">×</button></div>`).join("")||`<div class="empty">Your transactions will appear here.</div>`}</div>`;
  }
  if(current==="rewards") return `<div class="hero small-hero"><div><span class="pill">YOUR PROGRESS MATTERS</span><h2>Look how far you've come.</h2><p>There is no perfect streak. Every completed step counts.</p></div><div class="reward-crown">♛</div></div><div class="stat-grid"><div class="stat-card"><small>TASKS COMPLETED</small><strong>${completed()}</strong></div><div class="stat-card"><small>FOCUS SESSIONS</small><strong>${data.focus.sessions||0}</strong></div><div class="stat-card"><small>GOALS CREATED</small><strong>${data.goals.length}</strong></div></div><div class="panel"><h3>Little wins</h3>${completed()>=1?`<div class="achievement">🏅 First steps — you've completed a task.</div>`:`<div class="empty">Your first achievement is waiting. No rush.</div>`}${(data.focus.sessions||0)>=1?`<div class="achievement">✨ Focus starter — you've completed a focus session.</div>`:""}</div>`;
  if(current==="settings") return `<div class="two-col"><div class="panel"><h3>Your profile</h3><form id="profile-form"><label class="field-label">What should Jimmy call you?</label><input class="field" name="name" value="${esc(data.profile.name)}" placeholder="Your preferred name" /><button class="primary">Save profile</button></form><h3 class="subhead">Jimmy's voice</h3><label class="check-line"><input type="checkbox" id="voice-setting" ${data.settings.voice?"checked":""}> Enable spoken replies where supported</label><label class="field-label" for="voice-choice">Accent and voice</label><select class="field voice-control" id="voice-choice"><option value="">Loading available voices…</option></select><p class="muted">The voices listed come from your device and browser. Choose an English (United Kingdom) voice for a British accent. A male-sounding option depends on what's installed.</p><label class="field-label" for="voice-rate">Speaking speed: <strong id="rate-value">${Number(data.settings.rate).toFixed(2)}×</strong></label><input class="voice-slider" id="voice-rate" type="range" min="0.75" max="1.15" step="0.01" value="${Number(data.settings.rate)}"><label class="field-label" for="voice-pitch">Voice pitch: <strong id="pitch-value">${Number(data.settings.pitch).toFixed(2)}</strong></label><input class="voice-slider" id="voice-pitch" type="range" min="0.75" max="1.15" step="0.01" value="${Number(data.settings.pitch)}"><button class="secondary full" id="test-voice">▶ Test Jimmy's voice</button></div><div class="panel"><h3>Your data</h3><p class="muted">This starter build stores app data in this browser on this device. It is not cloud-synchronised or suitable for sensitive records on a shared device.</p><button class="secondary full" id="export-data">Export my data (JSON)</button><label class="secondary full import-label">Import backup<input id="import-data" type="file" accept="application/json" hidden></label><button class="danger full" id="delete-data">Delete all local app data</button><div class="tip"><b>Live AI setup</b><span>Add AI_API_KEY and AI_MODEL in Netlify environment variables. See README for details.</span></div></div></div>`;
  return `<div class="empty">This section is not available.</div>`;
}

function taskRow(t) {
  return `<div class="task-row ${t.done?"is-done":""}"><label><input type="checkbox" data-task="${t.id}" ${t.done?"checked":""}><span><b>${esc(t.title)}</b><small>${t.due?`Due ${dateLabel(t.due)}`:"No due date"} · ${esc(t.priority||"normal")} priority</small></span></label><button class="icon-btn" data-delete-task="${t.id}" title="Delete task">×</button></div>`;
}
function messageHTML(m) { return `<div class="message ${m.role}"><div>${esc(m.content)}</div></div>`; }
function fmt(s) { return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`; }
function addMessage(role,content) { data.chat.push({role,content}); data.chat=data.chat.slice(-60); save(); const box=document.querySelector("#messages"); if(box){box.insertAdjacentHTML("beforeend",messageHTML({role,content}));box.scrollTop=box.scrollHeight;} }
async function sendChat(text) {
  const input=document.querySelector("#chat-input");
  const content=(text ?? input?.value ?? "").trim(); if(!content) return;
  if(input) input.value="";
  document.querySelector(".welcome-chat")?.remove();
  addMessage("user",content);
  const send=document.querySelector("#send-btn"); if(send) send.disabled=true;
  const loading=document.querySelector("#messages"); loading?.insertAdjacentHTML("beforeend",`<div class="message assistant typing" id="typing">Jimmy's thinking…</div>`);
  try {
    const response=await fetch("/api/jimmy",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:data.chat.map(m=>({role:m.role,content:m.content}))})});
    const result=await response.json();
    document.querySelector("#typing")?.remove();
    if(!response.ok) throw new Error(result.error||"Jimmy couldn't connect.");
    addMessage("assistant",result.reply);
    speak(result.reply);
  } catch(e) {
    document.querySelector("#typing")?.remove();
    addMessage("assistant",`I couldn't reach my live AI just now. ${e.message} You can still use the planning tools here, and we can try again once the connection is set up.`);
  } finally { if(send) send.disabled=false; }
}
function setVoiceStatus(message) {
  const el=document.querySelector("#voice-status");
  if(el) el.textContent=message;
}
function stopSpeaking() {
  if("speechSynthesis" in window) speechSynthesis.cancel();
  setVoiceStatus("Voice playback stopped.");
}
function cleanForSpeech(value) {
  let text=String(value ?? "");
  // Convert common Markdown constructs into clean spoken prose without changing the on-screen reply.
  text=text.replace(/```[\s\S]*?```/g, " code omitted ");
  text=text.replace(/`([^`]+)`/g, "$1");
  text=text.replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1");
  text=text.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, "$1");
  text=text.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  text=text.replace(/^\s*>\s?/gm, "");
  text=text.replace(/^\s*[-+]\s+/gm, "");
  text=text.replace(/^\s*\d+[.)]\s+/gm, "");
  text=text.replace(/\*\*([^*]+)\*\*/g, "$1");
  text=text.replace(/__([^_]+)__/g, "$1");
  text=text.replace(/\*([^*\n]+)\*/g, "$1");
  text=text.replace(/_([^_\n]+)_/g, "$1");
  text=text.replace(/~~([^~]+)~~/g, "$1");
  text=text.replace(/\|/g, ", ");
  text=text.replace(/\s+([,.;:!?])/g, "$1");
  text=text.replace(/([,.;:!?])(?=\S)/g, "$1 ");
  text=text.replace(/[ \t]{2,}/g, " ");
  text=text.replace(/\n{3,}/g, "\n\n");
  return text.trim();
}
function speak(text) {
  if(!data.settings.voice || !("speechSynthesis" in window)) {
    setVoiceStatus("Spoken replies are unavailable or switched off in Settings.");
    return;
  }
  const clean=cleanForSpeech(text);
  if(!clean) return;
  lastSpokenText=clean;
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(clean);
  u.lang="en-GB";
  u.rate=Math.min(1.15,Math.max(0.75,Number(data.settings.rate)||0.92));
  u.pitch=Math.min(1.15,Math.max(0.75,Number(data.settings.pitch)||0.90));
  const chooseVoice=()=>{
    const voices=speechSynthesis.getVoices();
    const selected=voices.find(v=>v.voiceURI===data.settings.voiceURI);
    const british=voices.find(v=>/^en-GB/i.test(v.lang) && /male|daniel|george|ryan|oliver|alfie/i.test(v.name)) || voices.find(v=>/^en-GB/i.test(v.lang));
    const chosen=selected || british;
    if(chosen){u.voice=chosen;u.lang=chosen.lang;}
    setVoiceStatus("Jimmy is speaking…");
    u.onend=()=>setVoiceStatus("Jimmy's finished. Your turn.");
    u.onerror=()=>setVoiceStatus("I couldn't play the voice. Try the Listen button again.");
    speechSynthesis.speak(u);
  };
  chooseVoice();
}
function populateVoiceChoices() {
  const select=document.querySelector("#voice-choice");
  if(!select || !("speechSynthesis" in window)) return;
  const voices=speechSynthesis.getVoices();
  if(!voices.length){select.innerHTML='<option value="">No device voices found</option>';return;}
  const sorted=voices.slice().sort((a,b)=>{
    const ag=/^en-GB/i.test(a.lang)?0:/^en/i.test(a.lang)?1:2;
    const bg=/^en-GB/i.test(b.lang)?0:/^en/i.test(b.lang)?1:2;
    return ag-bg || a.name.localeCompare(b.name);
  });
  select.innerHTML=sorted.map(v=>`<option value="${esc(v.voiceURI)}">${esc(v.name)} — ${esc(v.lang)}${v.default?" (device default)":""}</option>`).join("");
  if(data.settings.voiceURI && sorted.some(v=>v.voiceURI===data.settings.voiceURI)) select.value=data.settings.voiceURI;
  else {
    const preferred=sorted.find(v=>/^en-GB/i.test(v.lang)&&/male|daniel|george|ryan|oliver|alfie/i.test(v.name)) || sorted.find(v=>/^en-GB/i.test(v.lang));
    if(preferred){select.value=preferred.voiceURI;data.settings.voiceURI=preferred.voiceURI;save();}
  }
}

function wirePage() {
  document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>{current=b.dataset.page;shell();}));
  document.querySelectorAll("[data-task]").forEach(el=>el.addEventListener("change",()=>{const t=data.tasks.find(x=>x.id===el.dataset.task);if(t)t.done=el.checked;save();shell();}));
  document.querySelectorAll("[data-delete-task]").forEach(el=>el.addEventListener("click",()=>{data.tasks=data.tasks.filter(t=>t.id!==el.dataset.deleteTask);save();shell();}));
  document.querySelector("#task-form")?.addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);data.tasks.push({id:id(),title:f.get("title"),due:f.get("due"),priority:f.get("priority"),done:false});save();shell();});
  document.querySelector("#routine-form")?.addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);data.routines.push({id:id(),title:f.get("title"),when:f.get("when")});save();shell();});
  document.querySelectorAll("[data-routine]").forEach(el=>el.addEventListener("change",()=>{const r=data.routines.find(x=>x.id===el.dataset.routine);if(r)r.done=el.checked?today():"";save();shell();}));
  document.querySelectorAll("[data-delete-routine]").forEach(el=>el.addEventListener("click",()=>{data.routines=data.routines.filter(x=>x.id!==el.dataset.deleteRoutine);save();shell();}));
  document.querySelector("#goal-form")?.addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);data.goals.push({id:id(),title:f.get("title"),target:f.get("target"),progress:0});save();shell();});
  document.querySelectorAll("[data-goal]").forEach(el=>el.addEventListener("input",()=>{const g=data.goals.find(x=>x.id===el.dataset.goal);if(g){g.progress=Number(el.value);save();}}));
  document.querySelectorAll("[data-delete-goal]").forEach(el=>el.addEventListener("click",()=>{data.goals=data.goals.filter(x=>x.id!==el.dataset.deleteGoal);save();shell();}));
  document.querySelector("#mood-form")?.addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);data.moods.push({id:id(),mood:f.get("mood"),note:f.get("note"),date:today()});save();shell();});
  document.querySelector("#weight-form")?.addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);data.weights.push({id:id(),weight:Number(f.get("weight")),date:today()});save();shell();});
  document.querySelector("#money-form")?.addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);data.transactions.push({id:id(),title:f.get("title"),amount:Number(f.get("amount")),type:f.get("type"),date:f.get("date")});save();shell();});
  document.querySelectorAll("[data-delete-transaction]").forEach(el=>el.addEventListener("click",()=>{data.transactions=data.transactions.filter(x=>x.id!==el.dataset.deleteTransaction);save();shell();}));
  document.querySelector("#save-notes")?.addEventListener("click",()=>{data.notes=document.querySelector("#daily-notes").value;save();alert("Reflection saved.");});
  document.querySelector("#save-dump")?.addEventListener("click",()=>{data.brainDump=document.querySelector("#brain-dump").value;save();alert("Brain dump saved.");});
  document.querySelector("#timer-start")?.addEventListener("click",()=>{if(timer){clearInterval(timer);timer=null;document.querySelector("#timer-start").textContent="Resume focus";return;}document.querySelector("#timer-start").textContent="Pause";timer=setInterval(()=>{secondsLeft--;const t=document.querySelector("#timer");if(t)t.textContent=fmt(secondsLeft);if(secondsLeft<=0){clearInterval(timer);timer=null;data.focus.sessions=(data.focus.sessions||0)+1;save();alert("Focus session complete. Nice work.");shell();}},1000);});
  document.querySelector("#timer-reset")?.addEventListener("click",()=>{clearInterval(timer);timer=null;secondsLeft=25*60;shell();});
  document.querySelectorAll("[data-min]").forEach(b=>b.addEventListener("click",()=>{clearInterval(timer);timer=null;secondsLeft=Number(b.dataset.min)*60;shell();}));
  document.querySelector("#chat-input")?.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendChat();}});
  document.querySelector("#send-btn")?.addEventListener("click",()=>sendChat());
  document.querySelectorAll("[data-prompt]").forEach(b=>b.addEventListener("click",()=>sendChat(b.dataset.prompt)));
  document.querySelector("#clear-chat")?.addEventListener("click",()=>{if(confirm("Clear Jimmy conversation history on this device?")){data.chat=[];save();shell();}});
  document.querySelector("#mic-btn")?.addEventListener("click",startListening);
  document.querySelector("#replay-btn")?.addEventListener("click",()=>{
    const latest=[...data.chat].reverse().find(m=>m.role==="assistant");
    if(latest) speak(latest.content); else setVoiceStatus("Jimmy hasn't replied yet.");
  });
  document.querySelector("#stop-voice-btn")?.addEventListener("click",stopSpeaking);
  document.querySelector("#profile-form")?.addEventListener("submit",e=>{e.preventDefault();data.profile.name=new FormData(e.target).get("name");save();shell();});
  document.querySelector("#voice-setting")?.addEventListener("change",e=>{data.settings.voice=e.target.checked;save();});
  populateVoiceChoices();
  if("speechSynthesis" in window) speechSynthesis.onvoiceschanged=populateVoiceChoices;
  document.querySelector("#voice-choice")?.addEventListener("change",e=>{data.settings.voiceURI=e.target.value;save();});
  document.querySelector("#voice-rate")?.addEventListener("input",e=>{data.settings.rate=Number(e.target.value);document.querySelector("#rate-value").textContent=data.settings.rate.toFixed(2)+"×";save();});
  document.querySelector("#voice-pitch")?.addEventListener("input",e=>{data.settings.pitch=Number(e.target.value);document.querySelector("#pitch-value").textContent=data.settings.pitch.toFixed(2);save();});
  document.querySelector("#test-voice")?.addEventListener("click",()=>speak("Hello. I'm Jimmy. Right then, let's get on with it."));
  document.querySelector("#export-data")?.addEventListener("click",()=>download("project-reclaim-backup.json",JSON.stringify(data,null,2),"application/json"));
  document.querySelector("#import-data")?.addEventListener("change",async e=>{try{const f=e.target.files[0];if(!f)return;const parsed=JSON.parse(await f.text());data={...structuredClone(defaults),...parsed};save();shell();alert("Backup imported.");}catch{alert("That file could not be imported.");}});
  document.querySelector("#delete-data")?.addEventListener("click",()=>{if(confirm("Permanently delete all Project Reclaim data stored in this browser? Export a backup first if needed.")){localStorage.removeItem(STORE);data=structuredClone(defaults);save();shell();}});
}
function startListening() {
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){setVoiceStatus("Voice input isn't supported in this browser. You can still type to Jimmy.");return;}
  if(listening) { activeRecognition?.stop(); return; }
  if("speechSynthesis" in window) speechSynthesis.cancel();
  const rec=new SR();
  activeRecognition=rec;
  rec.lang="en-GB";rec.interimResults=false;rec.maxAlternatives=1;listening=true;
  const btn=document.querySelector("#mic-btn");if(btn)btn.classList.add("recording");
  setVoiceStatus("Jimmy is listening… speak naturally, then pause.");
  rec.onresult=e=>{
    const spoken=e.results?.[0]?.[0]?.transcript||"";
    if(spoken){setVoiceStatus(`I heard: “${spoken}”`);sendChat(spoken);}
  };
  rec.onerror=e=>{
    const messages={"not-allowed":"Microphone permission is blocked. Allow it in your browser settings.","no-speech":"I didn't catch that. Tap the microphone and try again.","audio-capture":"I can't find a microphone on this device."};
    setVoiceStatus(messages[e.error]||"I couldn't hear that. Try again or type your message.");
  };
  rec.onend=()=>{listening=false;activeRecognition=null;document.querySelector("#mic-btn")?.classList.remove("recording");};
  try { rec.start(); } catch { listening=false;activeRecognition=null;btn?.classList.remove("recording");setVoiceStatus("The microphone couldn't start. Please try again."); }
}
function download(name,content,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href);}
shell();
if("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
