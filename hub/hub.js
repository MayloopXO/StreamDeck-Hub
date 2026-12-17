// Stream Deck Hub - small local launcher. Node only, no dependencies.
// Lists your Stream Deck plugins/tools, shows what they do, and installs/updates them from your GitHub repo (or a local folder).
"use strict";
const http = require("http");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn, exec } = require("child_process");

const HUB_VERSION = "1.0.1";
const PORT = 47653;
const IS_WIN = process.platform === "win32";
const HOME = process.env.HUB_HOME || path.join(process.env.APPDATA || path.join(os.homedir(), ".config"), "StreamDeckHub");
const PLUGINS_DIR = process.env.HUB_PLUGINS_DIR || path.join(process.env.APPDATA || path.join(os.homedir(), ".config"), "Elgato", "StreamDeck", "Plugins");
const CONFIG_FILE = path.join(HOME, "config.json");
const STATE_FILE = path.join(HOME, "state.json");
const CACHE_FILE = path.join(HOME, "manifest.cache.json");
const SUGG_FILE = path.join(HOME, "suggestions.json");
const UI_HTML = "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><title>Stream Deck Hub</title>\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<style>\n:root{--bg:#0f0b17;--panel:#181224;--panel2:#201833;--line:#2c2342;--text:#ece8f5;--mut:#9a90b3;--purple:#7c38c9;--purple2:#351c54;--green:#13bf53;--red:#ff5d6c;--amber:#ffb84d;--blue:#4da6ff}\n*{box-sizing:border-box}html,body{margin:0;height:100%}\nbody{background:radial-gradient(1200px 600px at 10% -10%,#2a1748 0%,transparent 60%),radial-gradient(900px 500px at 110% 10%,#0e2a1c 0%,transparent 55%),var(--bg);color:var(--text);font:14px/1.45 \"Segoe UI\",system-ui,sans-serif;display:flex;flex-direction:column}\nheader{display:flex;align-items:center;gap:14px;padding:18px 26px 10px}\n.logo{width:42px;height:42px;border-radius:12px;background:linear-gradient(135deg,var(--purple),var(--purple2));display:grid;place-items:center;box-shadow:0 6px 20px #7c38c955;font-size:22px}\nh1{font-size:20px;margin:0;font-weight:700;letter-spacing:.2px}.sub{color:var(--mut);font-size:12px}\n.sp{flex:1}\nbutton{font:inherit;color:var(--text);background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:8px 14px;cursor:pointer;transition:.15s}\nbutton:hover{border-color:var(--purple);background:#2a2044}button:disabled{opacity:.5;cursor:default}\nbutton.pri{background:linear-gradient(135deg,var(--purple),#5b2a99);border-color:transparent;font-weight:600}\nbutton.pri:hover{filter:brightness(1.15)}button.go{background:linear-gradient(135deg,#17d15d,#0f9c44);border-color:transparent;color:#04210f;font-weight:700}\nbutton.ghost{background:transparent}button.sm{padding:5px 10px;font-size:12px;border-radius:8px}\n.pill{font-size:11px;padding:3px 9px;border-radius:99px;border:1px solid var(--line);color:var(--mut)}\n.pill.ok{color:var(--green);border-color:#13bf5355;background:#13bf5314}.pill.up{color:var(--amber);border-color:#ffb84d55;background:#ffb84d14}.pill.miss{color:var(--mut)}.pill.bad{color:var(--red);border-color:#ff5d6c55}\nmain{flex:1;overflow:auto;padding:6px 26px 18px;display:flex;flex-direction:column;gap:14px}\n.banner{display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:14px;background:linear-gradient(90deg,#3a2300,#241636);border:1px solid #ffb84d44}\n.banner.err{background:#2a0f16;border-color:#ff5d6c55}\n.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(440px,1fr));gap:16px}\n.card{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line);border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:12px;position:relative;overflow:hidden}\n.card:before{content:\"\";position:absolute;inset:0 0 auto 0;height:3px;background:linear-gradient(90deg,var(--purple),var(--green));opacity:.7}\n.top{display:flex;gap:14px;align-items:center}\n.ico{width:52px;height:52px;border-radius:14px;background:var(--purple2);display:grid;place-items:center;font-size:26px;border:1px solid #7c38c966}\n.name{font-weight:700;font-size:16px}.ver{color:var(--mut);font-size:12px}\n.desc{color:#cfc7e2}\n.feats{display:flex;flex-wrap:wrap;gap:6px}.feat{font-size:11.5px;padding:3px 9px;border-radius:8px;background:#ffffff0d;border:1px solid #ffffff12;color:#d8d0ea}\n.actions{display:flex;gap:8px;align-items:center;margin-top:2px;flex-wrap:wrap}\n.log{color:var(--mut);font-size:12px;min-height:16px}.log.err{color:var(--red)}.log.ok{color:var(--green)}\n.panel{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px}\n.panel h2{margin:0;font-size:15px}\ntextarea,input{width:100%;background:#0f0b17;color:var(--text);border:1px solid var(--line);border-radius:10px;padding:10px;font:inherit;resize:vertical}\ntextarea:focus,input:focus{outline:none;border-color:var(--purple)}\n.sugg{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;background:#ffffff08;border-radius:10px}.sugg span{flex:1;white-space:pre-wrap}\n.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}\n.spin{display:inline-block;width:12px;height:12px;border:2px solid #fff4;border-top-color:#fff;border-radius:50%;animation:s .7s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes s{to{transform:rotate(360deg)}}\nfooter{padding:8px 26px 14px;color:var(--mut);font-size:11.5px;display:flex;gap:14px}\n.toast{position:fixed;right:20px;bottom:20px;background:#241a3a;border:1px solid var(--purple);padding:10px 16px;border-radius:12px;opacity:0;transform:translateY(10px);transition:.25s;pointer-events:none}.toast.show{opacity:1;transform:none}\n</style></head><body>\n<header>\n  <div class=\"logo\">🎛️</div>\n  <div><h1>Stream Deck Hub</h1><div class=\"sub\" id=\"sub\">loading…</div></div>\n  <div class=\"sp\"></div>\n  <span class=\"pill\" id=\"conn\"></span>\n  <button id=\"refresh\" title=\"Check for updates\">⟳ Check updates</button>\n  <button id=\"restartApp\" class=\"ghost\" title=\"Restart the Stream Deck app\">Restart Stream Deck</button>\n  <button id=\"cfg\" class=\"ghost\" title=\"Settings\">⚙</button>\n</header>\n<main id=\"main\"></main>\n<footer><span id=\"foot\"></span><span class=\"sp\"></span><span>Suggestions are saved on this PC; paste them to Claude with “Copy for Claude”.</span></footer>\n<div class=\"toast\" id=\"toast\"></div>\n<script>\nconst $=s=>document.querySelector(s);\nconst api=(p,b)=>fetch('/api/'+p,b===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());\nlet S=null,sugg=[],notes={},showCfg=false;\nconst esc=s=>String(s).replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));\nfunction toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('show'),2600)}\nfunction pill(p){if(p.status==='ok')return '<span class=\"pill ok\">Up to date</span>';if(p.status==='update')return '<span class=\"pill up\">Update '+esc(p.installedVersion)+' → '+esc(p.version)+'</span>';if(p.status==='unknown')return '<span class=\"pill ok\">Installed</span>';return '<span class=\"pill miss\">Not installed</span>'}\nfunction card(p){\n  const n=notes[p.id]||{};\n  const label=p.status==='missing'?'Install':p.status==='update'?'Update':p.kind==='tool'?'Reinstall':'Reinstall / repair';\n  const cls=p.status==='update'||p.status==='missing'?'go':'';\n  return `<div class=\"card\"><div class=\"top\"><div class=\"ico\">${esc(p.icon)}</div><div style=\"flex:1\"><div class=\"name\">${esc(p.name)}</div><div class=\"ver\">${p.kind==='tool'?'Tool':'Plugin'} · v${esc(p.version)}${p.installedVersion&&p.installedVersion!=='?'?' · installed v'+esc(p.installedVersion):''}</div></div>${pill(p)}</div>\n  <div class=\"desc\">${esc(p.description)}</div>\n  ${p.features.length?'<div class=\"feats\">'+p.features.map(f=>'<span class=\"feat\">'+esc(f)+'</span>').join('')+'</div>':''}\n  ${p.changelog?'<div class=\"log\">What’s new: '+esc(p.changelog)+'</div>':''}\n  <div class=\"actions\"><button class=\"${cls}\" data-act=\"install\" data-id=\"${esc(p.id)}\" ${n.busy?'disabled':''}>${n.busy?'<span class=\"spin\"></span>Working…':label}</button>\n  ${p.kind!=='tool'&&p.installedVersion?`<button class=\"sm ghost\" data-act=\"restart\" data-id=\"${esc(p.id)}\">Restart plugin</button><button class=\"sm ghost\" data-act=\"logs\" data-id=\"${esc(p.id)}\">Logs</button>`:''}\n  <span class=\"log ${n.err?'err':n.ok?'ok':''}\">${esc(n.msg||'')}</span></div></div>`}\nfunction render(){\n  if(!S)return;\n  $('#sub').textContent=S.configured?('Source: '+S.source):'Not set up yet';\n  const c=$('#conn');c.className='pill '+(S.configured?(S.online?'ok':'bad'):'miss');c.textContent=S.configured?(S.online?'● Connected':'● Offline (showing last known list)'):'No source';\n  let h='';\n  if(!S.configured||showCfg)h+=`<div class=\"panel\"><h2>Where do updates come from?</h2><div class=\"sub\">Your GitHub repo as <b>username/repo</b> (for example <b>mayloopxo/streamdeck-hub</b>), or a folder on this PC.</div><div class=\"row\"><input id=\"src\" placeholder=\"username/repo\" value=\"${esc(S.source)}\" style=\"flex:1\"><button class=\"pri\" id=\"saveSrc\">Save</button></div></div>`;\n  if(S.error&&S.configured)h+=`<div class=\"banner err\">⚠ Couldn’t reach the update source: ${esc(S.error)}</div>`;\n  if(S.hubUpdate)h+=`<div class=\"banner\"><span>🚀 A new version of this launcher is available (v${esc(S.hubUpdate)}).</span><span class=\"sp\"></span><button class=\"go\" id=\"selfUp\">Update launcher</button></div>`;\n  const ups=S.plugins.filter(p=>p.status==='update');\n  if(ups.length)h+=`<div class=\"banner\"><span>⬆ ${ups.length} update${ups.length>1?'s':''} available</span><span class=\"sp\"></span><button class=\"go\" id=\"all\">Update all</button></div>`;\n  h+='<div class=\"grid\">'+S.plugins.map(card).join('')+'</div>';\n  if(S.configured&&!S.plugins.length)h+='<div class=\"sub\">Nothing published yet.</div>';\n  h+=`<div class=\"panel\"><h2>💬 Suggestions for Claude</h2><div class=\"sub\">Ideas, fixes, add-ons. They’re saved here; hit <b>Copy for Claude</b> and paste them into your chat and I’ll build and publish them, then this launcher shows the update.</div>\n  <textarea id=\"sg\" rows=\"2\" placeholder=\"e.g. make the pin keys remember 3 items, or fix …\"></textarea>\n  <div class=\"row\"><button class=\"pri\" id=\"addSg\">Add suggestion</button><button id=\"copySg\" ${sugg.length?'':'disabled'}>Copy for Claude</button><button class=\"ghost\" id=\"clrSg\" ${sugg.length?'':'disabled'}>Clear all</button></div>\n  ${sugg.map(s=>`<div class=\"sugg\"><span>${esc(s.text)}</span><button class=\"sm ghost\" data-del=\"${s.id}\">✕</button></div>`).join('')}</div>`;\n  const keep=document.activeElement&&document.activeElement.id==='sg'?$('#sg').value:null;\n  $('#main').innerHTML=h;if(keep!==null)$('#sg').value=keep;\n  $('#foot').textContent='Launcher v'+S.hubVersion;\n  bind();\n}\nfunction bind(){\n  document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>act(b.dataset.act,b.dataset.id));\n  const q=(i,f)=>{const e=$(i);if(e)e.onclick=f};\n  q('#saveSrc',async()=>{S=await api('config',{source:$('#src').value});showCfg=false;render()});\n  q('#selfUp',async()=>{toast('Updating launcher…');const r=await api('self-update',{});toast(r.message||r.error);setTimeout(()=>location.reload(),2500)});\n  q('#all',async()=>{for(const p of S.plugins.filter(p=>p.status==='update'))await act('install',p.id);});\n  q('#addSg',async()=>{const t=$('#sg').value.trim();if(!t)return;sugg=await api('suggestions',{add:t});$('#sg').value='';render();toast('Saved')});\n  q('#clrSg',async()=>{sugg=await api('suggestions',{clear:true});render()});\n  q('#copySg',async()=>{const t='Suggestions for my Stream Deck plugins:\\n'+sugg.map((s,i)=>(i+1)+'. '+s.text).join('\\n');try{await navigator.clipboard.writeText(t);toast('Copied — paste it into the chat')}catch{prompt('Copy this:',t)}});\n  document.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{sugg=await api('suggestions',{remove:b.dataset.del});render()});\n}\nasync function act(a,id){\n  if(a==='install'){notes[id]={busy:true};render();const r=await api('install',{id});notes[id]=r.error?{err:true,msg:r.error}:{ok:true,msg:r.message};await load(false);render()}\n  if(a==='restart'){const r=await api('restart-plugin',{id});toast(r.ok?'Plugin restarted':'Couldn’t restart it (is the Stream Deck CLI installed?) — use Restart Stream Deck')}\n  if(a==='logs')await api('open-logs',{id});\n}\nasync function load(fresh){S=await api('state'+(fresh?'?fresh=1':''))}\n$('#refresh').onclick=async()=>{$('#refresh').textContent='⟳ Checking…';await load(true);$('#refresh').textContent='⟳ Check updates';render();toast(S.online?'Checked':'Offline')};\n$('#restartApp').onclick=async()=>{toast('Restarting Stream Deck…');const r=await api('restart-app',{});toast(r.ok?'Stream Deck restarted':'Couldn’t find Stream Deck')};\n$('#cfg').onclick=()=>{showCfg=!showCfg;render()};\n(async()=>{sugg=await api('suggestions');await load(true);render();setInterval(()=>api('ping'),5000);api('ping')})();\n</script></body></html>\n";

fs.mkdirSync(HOME, { recursive: true });

// ---------- small helpers ----------
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const writeJson = (f, v) => { const t = f + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, f); };
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const expandEnv = (s) => s.replace(/%([^%]+)%/g, (_, n) => process.env[n] || "");
function cmpVer(a, b) {
  const x = String(a || "0").split(".").map(Number), y = String(b || "0").split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}
function sh(cmd, timeout = 20000) {
  return new Promise((res) => exec(cmd, { timeout, windowsHide: true }, (err, out, errOut) => res({ ok: !err, out: String(out || "") + String(errOut || "") })));
}

// ---------- config / source ----------
let config = readJson(CONFIG_FILE, { source: process.env.HUB_SOURCE || "MayloopXO/StreamDeck-Hub" });
function sourceBase() {
  const s = (config.source || "").trim();
  if (!s) return null;
  if (/^[\w.-]+\/[\w.-]+$/.test(s)) return { type: "http", base: `https://raw.githubusercontent.com/${s}/main/` };
  if (/^https?:\/\//i.test(s)) return { type: "http", base: s.endsWith("/") ? s : s + "/" };
  return { type: "file", base: s };
}
async function fetchBuf(rel, fresh) {
  const src = sourceBase();
  if (!src) throw new Error("No source set");
  if (src.type === "file") return fs.readFileSync(path.join(src.base, rel));
  const url = src.base + rel.split("/").map(encodeURIComponent).join("/") + (fresh ? "?t=" + Date.now() : "");
  const res = await fetch(url, { headers: { "Cache-Control": "no-cache" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${rel}`);
  return Buffer.from(await res.arrayBuffer());
}

// ---------- manifest ----------
let manifest = readJson(CACHE_FILE, null);
let online = false, lastError = "";
async function refreshManifest() {
  try {
    const buf = await fetchBuf("manifest.json", true);
    manifest = JSON.parse(buf.toString("utf8"));
    writeJson(CACHE_FILE, manifest);
    online = true; lastError = "";
  } catch (e) { online = false; lastError = String(e.message || e); }
}

// ---------- installed state ----------
const pluginDir = (uuid) => path.join(PLUGINS_DIR, uuid + ".sdPlugin");
function installedVersion(p) {
  if (p.kind === "tool") {
    const st = readJson(STATE_FILE, {});
    const present = p.detect ? fs.existsSync(expandEnv(p.detect)) : false;
    return present ? (st.tools && st.tools[p.id]) || "?" : null;
  }
  const m = readJson(path.join(pluginDir(p.id), "manifest.json"), null);
  return m ? String(m.Version || "?") : null;
}
function viewState() {
  const list = ((manifest && manifest.plugins) || []).map((p) => {
    const iv = installedVersion(p);
    let status = "missing";
    if (iv) status = iv === "?" ? "unknown" : cmpVer(p.version, iv) > 0 ? "update" : "ok";
    return { id: p.id, name: p.name, kind: p.kind || "plugin", icon: p.icon || "🧩", description: p.description || "", features: p.features || [], version: p.version, installedVersion: iv, status, changelog: p.changelog || "" };
  });
  const hubNew = manifest && manifest.hub && cmpVer(manifest.hub.version, HUB_VERSION) > 0 ? manifest.hub.version : null;
  return { hubVersion: HUB_VERSION, source: config.source || "", configured: !!sourceBase(), online, error: lastError, hubUpdate: hubNew, plugins: list, suggestionsFile: SUGG_FILE, platform: process.platform };
}

// ---------- install / update ----------
async function installEntry(id) {
  const p = ((manifest && manifest.plugins) || []).find((x) => x.id === id);
  if (!p) throw new Error("Unknown item");
  let changed = 0;
  const root = p.kind === "tool" ? path.join(HOME, "tools", p.id) : pluginDir(p.id);
  for (const f of p.files || []) {
    const dest = path.join(root, ...f.path.split("/"));
    if (f.ifMissing && fs.existsSync(dest)) continue;
    let local = null;
    try { local = sha256(fs.readFileSync(dest)); } catch {}
    if (local === f.sha256) continue; // already current: nothing to download
    let buf, last;
    for (let i = 0; i < 3 && !buf; i++) {
      try { const b = await fetchBuf(`files/${p.id}/${f.path}`, true); if (sha256(b) !== f.sha256) throw new Error("checksum mismatch for " + f.path); buf = b; } catch (e) { last = e; }
    }
    if (!buf) throw last;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const tmp = dest + ".hubtmp";
    fs.writeFileSync(tmp, buf);
    fs.renameSync(tmp, dest);
    changed++;
  }
  if (p.kind === "tool") {
    if (p.run && IS_WIN) {
      const target = path.join(root, p.run);
      exec(`start "" cmd.exe /c "${target}"`, { windowsHide: false }, () => {}); // string form: Node mangles an empty "" title argument
    }
    const st = readJson(STATE_FILE, {}); st.tools = st.tools || {}; st.tools[p.id] = p.version; writeJson(STATE_FILE, st);
    return { changed, message: p.run ? "Installer started in a new window" : "Done" };
  }
  let restarted = false;
  if (changed > 0) restarted = await restartPlugin(p.id);
  return { changed, restarted, message: changed === 0 ? "Already up to date" : restarted ? `Updated ${changed} file(s) and restarted the plugin` : `Updated ${changed} file(s). Restart Stream Deck to load it` };
}
async function restartPlugin(uuid) {
  const r = await sh(`streamdeck restart ${uuid}`, 20000);
  return r.ok;
}
async function restartApp() {
  if (!IS_WIN) return false;
  await sh("taskkill /F /T /IM StreamDeck.exe", 10000);
  await new Promise((r) => setTimeout(r, 1500));
  const cands = [process.env.ProgramFiles && path.join(process.env.ProgramFiles, "Elgato", "StreamDeck", "StreamDeck.exe"), "C:\\Program Files\\Elgato\\StreamDeck\\StreamDeck.exe"].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) { spawn(c, ["--runinbk"], { detached: true, stdio: "ignore" }).unref(); return true; }
  return false;
}

// ---------- self update ----------
async function selfUpdate() {
  const h = manifest && manifest.hub;
  if (!h || cmpVer(h.version, HUB_VERSION) <= 0) return { message: "Launcher is up to date" };
  const buf = await fetchBuf(h.file, true);
  if (sha256(buf) !== h.sha256) throw new Error("Launcher checksum mismatch");
  fs.writeFileSync(__filename + ".new", buf);
  fs.renameSync(__filename + ".new", __filename);
  setTimeout(() => { spawn(process.execPath, [__filename], { detached: true, stdio: "ignore", windowsHide: true, env: { ...process.env, HUB_RESTARTED: "1" } }).unref(); process.exit(0); }, 400);
  return { message: "Launcher updated, restarting..." };
}

// ---------- suggestions ----------
const suggestions = () => readJson(SUGG_FILE, []);

// ---------- server ----------
let lastPing = Date.now(), uiSeen = false;
function send(res, code, body, type = "application/json") { res.writeHead(code, { "Content-Type": type + "; charset=utf-8", "Cache-Control": "no-store" }); res.end(typeof body === "string" ? body : JSON.stringify(body)); }
const readBody = (req) => new Promise((r) => { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => { try { r(JSON.parse(d || "{}")); } catch { r({}); } }); });
const busy = new Set();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    if (req.method === "GET" && url.pathname === "/") return send(res, 200, UI_HTML, "text/html");
    if (url.pathname === "/api/ping") { lastPing = Date.now(); uiSeen = true; return send(res, 200, { hub: true, version: HUB_VERSION }); }
    if (url.pathname === "/api/state") { if (url.searchParams.get("fresh") === "1" || (!manifest && sourceBase())) await refreshManifest(); return send(res, 200, viewState()); }
    const body = req.method === "POST" ? await readBody(req) : {};
    if (url.pathname === "/api/config") { config.source = String(body.source || "").trim(); writeJson(CONFIG_FILE, config); manifest = null; await refreshManifest(); return send(res, 200, viewState()); }
    if (url.pathname === "/api/install") {
      if (busy.has(body.id)) return send(res, 409, { error: "Already working on it" });
      busy.add(body.id);
      try { return send(res, 200, await installEntry(body.id)); } catch (e) { return send(res, 500, { error: String(e.message || e) }); } finally { busy.delete(body.id); }
    }
    if (url.pathname === "/api/restart-plugin") return send(res, 200, { ok: await restartPlugin(String(body.id || "")) });
    if (url.pathname === "/api/restart-app") return send(res, 200, { ok: await restartApp() });
    if (url.pathname === "/api/open-logs") { const d = path.join(pluginDir(String(body.id || "")), "logs"); if (IS_WIN) spawn("explorer.exe", [fs.existsSync(d) ? d : pluginDir(String(body.id || ""))], { detached: true, stdio: "ignore" }).unref(); return send(res, 200, { ok: true, path: d }); }
    if (url.pathname === "/api/self-update") return send(res, 200, await selfUpdate());
    if (url.pathname === "/api/suggestions") {
      if (req.method === "GET") return send(res, 200, suggestions());
      const list = suggestions();
      if (body.add) list.push({ id: crypto.randomBytes(4).toString("hex"), text: String(body.add).slice(0, 4000), ts: Date.now() });
      if (body.remove) list.splice(0, list.length, ...list.filter((s) => s.id !== body.remove));
      if (body.clear) list.length = 0;
      writeJson(SUGG_FILE, list);
      return send(res, 200, list);
    }
    if (url.pathname === "/api/quit") { send(res, 200, { ok: true }); setTimeout(() => process.exit(0), 100); return; }
    send(res, 404, { error: "not found" });
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
});

function openUi() {
  if (process.env.HUB_NO_OPEN) return;
  const url = `http://127.0.0.1:${PORT}/`;
  if (IS_WIN) {
    // open Edge as an app window straight from its exe (no cmd/start quoting); fall back to the default browser
    const dirs = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
    const edge = dirs.map((d) => path.join(d, "Microsoft", "Edge", "Application", "msedge.exe")).find((f) => fs.existsSync(f));
    if (edge) { const c = spawn(edge, [`--app=${url}`, "--window-size=1060,760"], { detached: true, stdio: "ignore" }); c.on("error", () => exec(`start "" "${url}"`)); c.unref(); }
    else exec(`start "" "${url}"`, { windowsHide: true }, () => {});
  } else spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).on("error", () => {}).unref();
}

process.on("uncaughtException", (e) => { console.error("uncaught:", e && e.stack || e); });
process.on("unhandledRejection", (e) => { console.error("unhandled:", e && e.stack || e); });

let tries = 0;
function start() {
  server.once("error", async (e) => {
    if (e.code === "EADDRINUSE") {
      if (process.env.HUB_RESTARTED && tries++ < 15) return setTimeout(start, 400); // the old copy is still closing
      try { const r = await fetch(`http://127.0.0.1:${PORT}/api/ping`, { signal: AbortSignal.timeout(2000) }); if ((await r.json()).hub) { openUi(); process.exit(0); } } catch {}
    }
    console.error(e); process.exit(1);
  });
  server.listen(PORT, "127.0.0.1", () => {
    if (sourceBase()) refreshManifest();
    openUi();
    // close when the window is closed
    setInterval(() => { if (Date.now() - lastPing > (uiSeen ? 20000 : 60000)) process.exit(0); }, 5000).unref();
  });
}
start();
