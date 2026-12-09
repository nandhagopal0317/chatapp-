const fs=require('fs');let bad=0;
const rep=(t,o,n)=>{if(t.split(o).length!==2){console.log('FAIL',o.slice(0,50));bad++;return t}return t.replace(o,()=>n)};
let s=fs.readFileSync('server.js','utf8'),t=fs.readFileSync('public/index.html','utf8');

s=rep(s,`const sign = u => jwt.sign({ u }, db.secret, { expiresIn: '30d' });`,`const sign = u => jwt.sign({ u }, db.secret, { expiresIn: '30d' });
const online = {};
const canSee = (m, u) => m.to === 'general' || m.from === u || m.to === u;
const room = m => m.to === 'general' ? io : io.to(m.to).to(m.from);`);
s=rep(s,`.filter(u => u !== req.user).map(pub)));`,`.filter(u => u !== req.user).map(u => ({ ...pub(u), online: !!online[u] }))));`);
s=rep(s,`app.get('/api/messages', auth, (req, res) => {`,`app.get('/api/chats', auth, (req, res) => {
  const me = req.user, out = {};
  db.messages.forEach(m => {
    const k = m.to === 'general' ? 'general' : m.from === me ? m.to : m.to === me ? m.from : null;
    if (!k) return;
    const o = out[k] || (out[k] = { last: null, unread: 0 });
    o.last = { from: m.from, text: m.text || (m.file ? '[file] ' + m.file.name : ''), time: m.time };
    if (m.to === me && !m.seen && k !== 'general') o.unread++;
  });
  res.json(out);
});
app.put('/api/messages/:id/react', auth, (req, res) => {
  const m = db.messages.find(x => x.id === req.params.id), e = String(req.body.emoji || '');
  if (!m || !canSee(m, req.user) || !['❤️', '😂', '😮', '😢', '👍', '🔥'].includes(e)) return res.status(400).json({ error: 'Cannot react' });
  m.reactions = m.reactions || {};
  const a = m.reactions[e] = m.reactions[e] || [], i = a.indexOf(req.user);
  i < 0 ? a.push(req.user) : a.splice(i, 1);
  if (!a.length) delete m.reactions[e];
  save(); room(m).emit('react', { id: m.id, reactions: m.reactions }); res.json({ ok: true });
});
app.put('/api/messages/:id', auth, (req, res) => {
  const m = db.messages.find(x => x.id === req.params.id), tx = String(req.body.text || '').trim().slice(0, 4000);
  if (!m || m.from !== req.user || !tx || !m.text) return res.status(403).json({ error: 'You can edit only your own text messages' });
  m.text = tx; m.edited = true; save(); room(m).emit('edit', { id: m.id, text: tx }); res.json({ ok: true });
});
app.get('/api/messages', auth, (req, res) => {`);
s=rep(s,`const m = { id: crypto.randomBytes(8).toString('hex'), from: s.user, to: d.to, text, file: f, time: Date.now() };`,`const rp = d.reply && db.messages.find(x => x.id === d.reply);
    const m = { id: crypto.randomBytes(8).toString('hex'), from: s.user, to: d.to, text, file: f, time: Date.now(),
      reply: rp && canSee(rp, s.user) ? { id: rp.id, from: rp.from, text: (rp.text || (rp.file ? rp.file.name : '')).slice(0, 80) } : null };`);
s=rep(s,`s.join(s.user);`,`s.join(s.user);
  online[s.user] = (online[s.user] || 0) + 1; io.emit('presence', { u: s.user, on: true });
  s.on('disconnect', () => { if (--online[s.user] <= 0) { delete online[s.user]; io.emit('presence', { u: s.user, on: false }); } });
  s.on('typing', d => { if (!d) return; if (d.to === 'general') s.broadcast.emit('typing', { from: s.user, to: 'general' }); else if (db.users[d.to]) io.to(d.to).emit('typing', { from: s.user, to: d.to }); });
  s.on('seen', d => { if (!d || !db.users[d.with]) return; let ch = false; db.messages.forEach(m => { if (m.from === d.with && m.to === s.user && !m.seen) { m.seen = true; ch = true; } }); if (ch) { save(); io.to(d.with).emit('seen', { by: s.user }); } });`);

const CSS=`
#chat{position:relative}.m{position:relative}
.rq{border-left:3px solid var(--am);padding:2px 8px;margin-bottom:4px;border-radius:8px;background:color-mix(in srgb,var(--fg) 8%,var(--bg));color:var(--dim);font-size:.85em;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rx{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px}
.rc{padding:1px 8px;border-radius:999px;border:1px solid var(--line);font-size:.85em;cursor:pointer;background:color-mix(in srgb,var(--fg) 6%,var(--bg));animation:pop .2s}
.rc.mine{border-color:var(--fg)}
.tk{font-size:.8em;color:var(--dim);margin-left:4px}.tk.seen{color:#3da5ff}
.ed{font-size:.8em;color:var(--dim)}
.fl audio,.fl video{max-width:100%;display:block;margin-bottom:4px;border-radius:12px}
.hp{position:absolute;left:50%;top:50%;font-size:46px;pointer-events:none;animation:hp .8s ease forwards}
@keyframes hp{0%{transform:translate(-50%,-50%) scale(0);opacity:1}40%{transform:translate(-50%,-50%) scale(1.3)}100%{transform:translate(-50%,-90%) scale(1);opacity:0}}
.row{align-items:center}
.av2{position:relative;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:700;flex:none;box-shadow:0 2px 8px #0004}
.dot{position:absolute;right:0;bottom:0;width:12px;height:12px;border-radius:50%;background:#2ee66b;border:2px solid var(--bg);animation:pulse 2s infinite}
@keyframes pulse{50%{box-shadow:0 0 0 4px #2ee66b55}}
.row small.pv{display:block;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tm{margin-left:auto;color:var(--dim);font-size:.8em;align-self:flex-start}.badge{margin-left:8px}
#typ{padding:2px 14px;color:var(--am);font-size:.85em}
#rb{display:flex;align-items:center;gap:8px;margin:0 8px;padding:6px 12px;border-radius:12px;border-left:3px solid var(--fg);background:color-mix(in srgb,var(--fg) 8%,var(--bg))}
#rt{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#emo{position:absolute;left:10px;right:10px;bottom:76px;display:grid;grid-template-columns:repeat(8,1fr);gap:2px;padding:8px;background:var(--bg);border:1px solid var(--line);border-radius:16px;box-shadow:0 8px 28px #0006;animation:pop .2s;z-index:5}
#emo button{border:0;padding:4px;font-size:20px;background:none}
#mm .rr{display:flex;gap:2px;padding:6px;border-bottom:1px solid var(--line)}
#mm .rr button{border:0;padding:4px 6px;font-size:20px;background:none;border-radius:50%}
#mic.rec{background:#c0392b;color:#fff}
form#send>span{display:none}form#send button{padding:9px 10px}
`;
const JS=`const online={},last={};let replyTo=null,editing=null,tyT,tt=0,rec,chunks=[];
const hue=x=>{let h=0;for(const c of x)h=(h*31+c.charCodeAt(0))%360;return h};
const ago=x=>{const d=new Date(x),n=new Date();return d.toDateString()===n.toDateString()?d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:false}):d.toLocaleDateString([],{day:'numeric',month:'short'})};
const _dl=drawList;
drawList=function(){_dl();document.querySelectorAll('#list .row').forEach(r=>{
 const nm=r.querySelector('div>div').textContent,g=r.querySelector('.g'),av=el('div','av2',nm==='general'?'#':nm[0].toUpperCase());
 av.style.background='linear-gradient(135deg,hsl('+hue(nm)+',80%,55%),hsl('+(hue(nm)+50)+',80%,45%))';
 if(online[nm])av.append(el('i','dot'));g.replaceWith(av);
 const l=last[nm],sm=r.querySelector('small');
 if(l){sm.textContent=(l.from===me.username?'you: ':(nm==='general'?'@'+l.from+': ':''))+l.text;sm.classList.add('pv');r.insertBefore(el('span','tm',ago(l.time)),r.querySelector('.badge'))}})};
$('q').oninput=()=>drawList();
const _lu=loadUsers;
loadUsers=async function(){await _lu();users.forEach(u=>{if(u.online)online[u.username]=1;else delete online[u.username]});
 try{const c=await api('/chats');for(const k in c){last[k]=c[k].last;unread[k]=c[k].unread||0}}catch{}drawList()};
const react=(m,e)=>api('/messages/'+m.id+'/react',{method:'PUT',body:{emoji:e}}).catch(x=>alert(x.message));
const cancelBar=()=>{replyTo=editing=null;$('rb').hidden=true};
function setReply(m){replyTo=m;editing=null;$('rb').hidden=false;$('rt').textContent='reply to @'+m.from+': '+(m.text||'file').slice(0,40);$('txt').focus()}
function startEdit(m){editing=m;replyTo=null;$('rb').hidden=false;$('rt').textContent='editing message';$('txt').value=m.text;$('txt').focus()}
$('rx0').onclick=cancelBar;
showMenu=function(m,x,y){closeMenu();const mm=el('div');mm.id='mm';
 const rr=el('div','rr');['❤️','😂','😮','😢','👍','🔥'].forEach(e=>{const b=el('button',null,e);b.onclick=()=>{closeMenu();react(m,e)};rr.append(b)});mm.append(rr);
 const add=(tx,c,f)=>{const b=el('button',c,tx);b.onclick=()=>{closeMenu();f()};mm.append(b)};
 add('reply',null,()=>setReply(m));
 if(me.role==='admin'||m.to!=='general')add(M[m.id]&&M[m.id].pinned?'unpin':'pin',null,()=>api('/messages/'+m.id+'/pin',{method:'PUT'}).catch(e=>alert(e.message)));
 add('share',null,()=>shareMsg(m));
 if(m.from===me.username&&m.text)add('edit',null,()=>startEdit(m));
 if(me.role==='admin'||m.from===me.username)add('rm','danger',()=>api('/messages/'+m.id,{method:'DELETE'}).catch(e=>alert(e.message)));
 document.body.append(mm);mm.style.left=Math.max(4,Math.min(x,innerWidth-mm.offsetWidth-6))+'px';mm.style.top=Math.max(4,Math.min(y,innerHeight-mm.offsetHeight-10))+'px'};
$('send').onsubmit=e=>{e.preventDefault();const text=$('txt').value.trim();if(!text||!cur)return;
 if(editing){api('/messages/'+editing.id,{method:'PUT',body:{text}}).catch(x=>alert(x.message))}else sock.emit('send',{to:cur,text,reply:replyTo&&replyTo.id});
 cancelBar();$('txt').value='';$('emo').hidden=true};
$('txt').addEventListener('input',()=>{if(cur&&Date.now()-tt>1500){tt=Date.now();sock.emit('typing',{to:cur})}});
function renderRx(b,m){const o=b.querySelector('.rx');o&&o.remove();const k=Object.keys(m.reactions||{});if(!k.length)return;const w=el('div','rx');
 k.forEach(e=>{const a=m.reactions[e],c=el('span','rc'+(a.includes(me.username)?' mine':''),e+' '+a.length);c.onclick=()=>react(m,e);w.append(c)});b.append(w)}
function renderTick(b,m){let t=b.querySelector('.tk');if(m.from!==me.username||m.to==='general'){t&&t.remove();return}
 if(!t){t=el('span','tk');b.insertBefore(t,b.querySelector('.rx'))}t.textContent=m.seen?' ✓✓':' ✓';t.classList.toggle('seen',!!m.seen)}
function renderEd(b,m){if(m.edited&&!b.querySelector('.ed')){const e=el('span','ed',' (edited)'),t=b.querySelector('.tx');t?t.after(e):b.append(e)}}
const _am2=addMsg;
addMsg=function(m){_am2(m);const b=document.querySelector('[data-id="'+m.id+'"]');if(!b)return;
 if(m.reply){const q=el('div','rq','↩ @'+m.reply.from+': '+m.reply.text);q.onclick=()=>{const n=document.querySelector('[data-id="'+m.reply.id+'"]');n&&n.scrollIntoView({block:'center'})};b.prepend(q)}
 const f=b.querySelector('.fl');
 if(f&&m.file){if(m.file.type.startsWith('audio/')){const a=document.createElement('audio');a.controls=true;a.src=m.file.url;f.prepend(a)}
  if(m.file.type.startsWith('video/')){const v=document.createElement('video');v.controls=true;v.playsInline=true;v.src=m.file.url;f.prepend(v)}}
 renderEd(b,m);renderRx(b,m);renderTick(b,m);
 b.addEventListener('dblclick',e=>{e.preventDefault();const mm=M[m.id]||m;if(!((mm.reactions||{})['❤️']||[]).includes(me.username))react(mm,'❤️');const h=el('span','hp','❤️');b.append(h);setTimeout(()=>h.remove(),800)})};
const _op=open;
open=async function(u){cancelBar();$('typ').hidden=true;$('emo').hidden=true;await _op(u);if(u!=='general'){unread[u]=0;sock.emit('seen',{with:u});drawList()}};
function bindMore(){
 sock.on('typing',d=>{if((d.to==='general'&&cur==='general')||(d.to!=='general'&&d.from===cur)){$('typ').textContent='@'+d.from+' is typing...';$('typ').hidden=false;clearTimeout(tyT);tyT=setTimeout(()=>{$('typ').hidden=true},2500)}});
 sock.on('presence',d=>{if(d.on)online[d.u]=1;else delete online[d.u];drawList()});
 sock.on('seen',d=>{Object.values(M).forEach(m=>{if(m.from===me.username&&m.to===d.by){m.seen=true;const b=document.querySelector('[data-id="'+m.id+'"]');b&&renderTick(b,m)}})});
 sock.on('react',d=>{const m=M[d.id];if(!m)return;m.reactions=d.reactions;const b=document.querySelector('[data-id="'+d.id+'"]');b&&renderRx(b,m)});
 sock.on('edit',d=>{const m=M[d.id];if(!m)return;m.text=d.text;m.edited=true;const b=document.querySelector('[data-id="'+d.id+'"]');if(b){const x=b.querySelector('.tx');if(x)x.textContent=d.text;renderEd(b,m)}});
 sock.on('msg',m=>{last[m.to==='general'?'general':(m.from===me.username?m.to:m.from)]={text:m.text||(m.file?'[file] '+m.file.name:''),time:m.time,from:m.from};
  if(cur&&cur!=='general'&&m.from===cur&&m.to===me.username)sock.emit('seen',{with:cur});drawList()})}
const _bs=bindSock;bindSock=function(){_bs();bindMore()};
const EM='😀😁😂🤣😊😍😘😎🤔😢😭😡👍👎🙏👏🔥❤️💯🎉😴🤝👀✨'.match(/\\p{Extended_Pictographic}\\uFE0F?/gu);
const emo=el('div');emo.id='emo';emo.hidden=true;EM.forEach(e=>{const b=el('button',null,e);b.type='button';b.onclick=()=>{$('txt').value+=e;$('txt').focus()};emo.append(b)});$('chat').append(emo);
$('em').onclick=()=>{emo.hidden=!emo.hidden};
$('mic').onclick=async()=>{if(rec&&rec.state==='recording'){rec.stop();return}if(!cur)return;
 try{const st=await navigator.mediaDevices.getUserMedia({audio:true});rec=new MediaRecorder(st);chunks=[];
  rec.ondataavailable=e=>chunks.push(e.data);
  rec.onstop=async()=>{st.getTracks().forEach(k=>k.stop());$('mic').textContent='🎤';$('mic').classList.remove('rec');
   const fd=new FormData();fd.append('file',new Blob(chunks,{type:rec.mimeType}),'voice.webm');
   try{sock.emit('send',{to:cur,text:'',file:await api('/upload',{method:'POST',body:fd})})}catch(e){alert(e.message)}};
  rec.start();$('mic').textContent='⏹';$('mic').classList.add('rec')}catch(e){alert('Mic needs HTTPS or localhost, and permission')}};
if(token)start();`;

t=rep(t,`<div id="pins" hidden></div>`,`<div id="typ" hidden></div><div id="pins" hidden></div>`);
t=rep(t,`<form id="send">`,`<div id="rb" hidden><span id="rt"></span><button type="button" class="ghost" id="rx0">✕</button></div><form id="send">`);
t=rep(t,`<span>&gt;</span><input id="txt"`,`<button type="button" class="ghost" id="em" aria-label="Emoji">😊</button><button type="button" class="ghost" id="mic" aria-label="Voice message">🎤</button><span>&gt;</span><input id="txt"`);
t=rep(t,`</style>`,CSS+'</style>');
t=rep(t,`if(token)start();`,JS);

if(!bad){fs.writeFileSync('server.js',s);fs.writeFileSync('public/index.html',t);console.log('DONE')}
