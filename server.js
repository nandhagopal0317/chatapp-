const express = require('express'), http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Server } = require('socket.io'), multer = require('multer'), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');

const PORT = process.env.PORT || 3000, DB = path.join(__dirname, 'data.json'), UP = path.join(__dirname, 'uploads');
const ADMIN = 'ackerman';
fs.mkdirSync(UP, { recursive: true });

let db = { users: {}, messages: [], secret: crypto.randomBytes(32).toString('hex'),
  settings: { appName: 'ChatApp', allowRegistration: true, maxFileMB: 25, announcement: '' } };
if (fs.existsSync(DB)) db = { ...db, ...JSON.parse(fs.readFileSync(DB)) };
db.settings = { accent: '#3dff9a', bg: '#000000', fontSize: 14, ...db.settings };
const save = () => fs.writeFileSync(DB, JSON.stringify(db));
if (!db.users[ADMIN]) {
  db.users[ADMIN] = { hash: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'freedom', 10), role: 'admin', bio: 'Administrator', created: Date.now() };
}
save();

const sign = u => jwt.sign({ u }, db.secret, { expiresIn: '30d' });
const online = {};
const canSee = (m, u) => m.to === 'general' || m.from === u || m.to === u;
const room = m => m.to === 'general' ? io : io.to(m.to).to(m.from);
const pub = u => ({ username: u, bio: db.users[u].bio || '', role: db.users[u].role });
const auth = (req, res, next) => {
  try { const { u } = jwt.verify((req.headers.authorization || '').slice(7), db.secret); if (!db.users[u]) throw 0; req.user = u; next(); }
  catch { res.status(401).json({ error: 'Please log in again' }); }
};
const admin = (req, res, next) => db.users[req.user].role === 'admin' ? next() : res.status(403).json({ error: 'Only the admin can change this' });

const app = express(), hasCert = fs.existsSync(path.join(__dirname, 'key.pem')) && fs.existsSync(path.join(__dirname, 'cert.pem')),
  server = hasCert ? require('https').createServer({ key: fs.readFileSync(path.join(__dirname, 'key.pem')), cert: fs.readFileSync(path.join(__dirname, 'cert.pem')) }, app) : http.createServer(app), io = new Server(server);
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules/bootstrap/dist')));

// ---- auth & profile ----
app.get('/api/settings', (req, res) => res.json(db.settings));
app.post('/api/register', (req, res) => {
  const u = String(req.body.username || '').toLowerCase().replace(/^@/, ''), p = String(req.body.password || '');
  if (!db.settings.allowRegistration) return res.status(403).json({ error: 'Registration is closed by admin' });
  if (!/^[a-z0-9_]{3,20}$/.test(u)) return res.status(400).json({ error: 'Username: 3-20 letters, numbers or _' });
  if (p.length < 6) return res.status(400).json({ error: 'Password must be 6+ characters' });
  if (db.users[u]) return res.status(409).json({ error: 'That username is taken' });
  db.users[u] = { hash: bcrypt.hashSync(p, 10), role: 'user', bio: '', created: Date.now() };
  save(); res.json({ token: sign(u), me: pub(u) });
});
app.post('/api/login', (req, res) => {
  const u = String(req.body.username || '').toLowerCase().replace(/^@/, '');
  if (!db.users[u] || !bcrypt.compareSync(String(req.body.password || ''), db.users[u].hash)) return res.status(401).json({ error: 'Wrong username or password' });
  res.json({ token: sign(u), me: pub(u) });
});
app.get('/api/me', auth, (req, res) => res.json(pub(req.user)));
app.put('/api/me', auth, (req, res) => {
  const me = db.users[req.user];
  if (typeof req.body.bio === 'string') me.bio = req.body.bio.slice(0, 200);
  if (req.body.password) {
    if (String(req.body.password).length < 6) return res.status(400).json({ error: 'Password must be 6+ characters' });
    me.hash = bcrypt.hashSync(String(req.body.password), 10);
  }
  save(); res.json(pub(req.user));
});
app.get('/api/users', auth, (req, res) => res.json(Object.keys(db.users).filter(u => u !== req.user).map(u => ({ ...pub(u), online: !!online[u] }))));

// ---- admin only ----
app.put('/api/settings', auth, admin, (req, res) => {
  const s = db.settings, b = req.body;
  if (typeof b.appName === 'string') s.appName = b.appName.slice(0, 30) || 'ChatApp';
  if (typeof b.allowRegistration === 'boolean') s.allowRegistration = b.allowRegistration;
  if (b.maxFileMB) s.maxFileMB = Math.min(Math.max(+b.maxFileMB || 1, 1), 200);
  if (typeof b.announcement === 'string') s.announcement = b.announcement.slice(0, 200);
  if (/^#[0-9a-f]{6}$/i.test(b.accent)) s.accent = b.accent;
  if (/^#[0-9a-f]{6}$/i.test(b.bg)) s.bg = b.bg;
  if (b.fontSize) s.fontSize = Math.min(Math.max(+b.fontSize || 14, 11), 22);
  save(); io.emit('settings', s); res.json(s);
});
app.delete('/api/users/:u', auth, admin, (req, res) => {
  const u = req.params.u;
  if (u === ADMIN || !db.users[u]) return res.status(400).json({ error: 'Cannot delete this user' });
  delete db.users[u]; save(); io.emit('userdel', u); res.json({ ok: true });
});
app.put('/api/users/:u/password', auth, admin, (req, res) => {
  const u = req.params.u, p = String(req.body.password || '');
  if (!db.users[u] || u === ADMIN || p.length < 6) return res.status(400).json({ error: 'Invalid user or password too short' });
  db.users[u].hash = bcrypt.hashSync(p, 10); save(); res.json({ ok: true });
});
app.put('/api/custom', auth, admin, (req, res) => {
  if (!bcrypt.compareSync(String(req.body.password || ''), db.users[req.user].hash)) return res.status(401).json({ error: 'Wrong admin password' });
  db.settings.customCSS = String(req.body.css || '').slice(0, 20000);
  db.settings.customJS = String(req.body.js || '').slice(0, 20000);
  save(); io.emit('settings', db.settings); res.json({ ok: true });
});
app.put('/api/customhtml', auth, admin, (req, res) => {
  if (!bcrypt.compareSync(String(req.body.password || ''), db.users[req.user].hash)) return res.status(401).json({ error: 'Wrong admin password' });
  db.settings.customHTML = String(req.body.html || '').slice(0, 20000);
  save(); io.emit('settings', db.settings); res.json({ ok: true });
});
app.put('/api/bootstrap', auth, admin, (req, res) => {
  db.settings.bootstrap = !!req.body.on; save(); io.emit('settings', db.settings); res.json({ ok: true });
});
app.delete('/api/messages/:id', auth, (req, res) => {
  const mm = db.messages.find(x => x.id === req.params.id);
  if (!mm || (mm.from !== req.user && db.users[req.user].role !== 'admin')) return res.status(403).json({ error: 'You can delete only your own messages' });
  db.messages = db.messages.filter(m => m.id !== req.params.id); save(); io.emit('del', req.params.id); res.json({ ok: true });
});

// ---- messages & files ----
app.put('/api/messages/:id/pin', auth, (req, res) => {
  const m = db.messages.find(x => x.id === req.params.id);
  const ok = m && (db.users[req.user].role === 'admin' || (m.to !== 'general' && (m.from === req.user || m.to === req.user)));
  if (!ok) return res.status(403).json({ error: 'Only admin can pin in General' });
  m.pinned = !m.pinned; save(); io.emit('pin', { id: m.id, pinned: m.pinned }); res.json({ pinned: m.pinned });
});
app.get('/api/chats', auth, (req, res) => {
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
app.get('/api/messages', auth, (req, res) => {
  const w = req.query.with, me = req.user;
  res.json(db.messages.filter(m => w === 'general' ? m.to === 'general' : m.to !== 'general' && ((m.from === me && m.to === w) || (m.from === w && m.to === me))).slice(-200));
});
const storage = multer.diskStorage({ destination: UP, filename: (r, f, cb) => cb(null, crypto.randomBytes(12).toString('hex') + path.extname(f.originalname).slice(0, 10)) });
app.post('/api/upload', auth, (req, res, next) =>
  multer({ storage, limits: { fileSize: db.settings.maxFileMB * 1048576 } }).single('file')(req, res, e => e ? res.status(400).json({ error: `File too big (max ${db.settings.maxFileMB} MB)` }) : next()),
  (req, res) => res.json({ url: '/uploads/' + req.file.filename, name: req.file.originalname, size: req.file.size, type: req.file.mimetype }));
app.get('/uploads/:f', (req, res) => {
  const f = path.basename(req.params.f), inline = /\.(png|jpe?g|gif|webp|mp4|webm|mp3|ogg)$/i.test(f);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!inline) res.attachment(String(req.query.n || f));
  res.sendFile(path.join(UP, f), e => e && !res.headersSent && res.status(404).end());
});

// ---- realtime ----
io.use((s, next) => {
  try { const { u } = jwt.verify(s.handshake.auth.token, db.secret); if (!db.users[u]) throw 0; s.user = u; next(); } catch { next(new Error('auth')); }
});
io.on('connection', s => {
  s.join(s.user);
  online[s.user] = (online[s.user] || 0) + 1; io.emit('presence', { u: s.user, on: true });
  s.on('disconnect', () => { if (--online[s.user] <= 0) { delete online[s.user]; io.emit('presence', { u: s.user, on: false }); } });
  s.on('typing', d => { if (!d) return; if (d.to === 'general') s.broadcast.emit('typing', { from: s.user, to: 'general' }); else if (db.users[d.to]) io.to(d.to).emit('typing', { from: s.user, to: d.to }); });
  s.on('seen', d => { if (!d || !db.users[d.with]) return; let ch = false; db.messages.forEach(m => { if (m.from === d.with && m.to === s.user && !m.seen) { m.seen = true; ch = true; } }); if (ch) { save(); io.to(d.with).emit('seen', { by: s.user }); } });
  ['call:offer', 'call:answer', 'call:ice', 'call:end'].forEach(ev => s.on(ev, d => { if (d && d.to !== s.user && db.users[d.to]) io.to(d.to).emit(ev, { ...d, from: s.user }); }));
  s.on('send', d => {
    if (!d || (d.to !== 'general' && !db.users[d.to])) return;
    const f = d.file && String(d.file.url).startsWith('/uploads/') ? { url: d.file.url, name: String(d.file.name).slice(0, 100), size: +d.file.size || 0, type: String(d.file.type || '') } : null;
    const text = String(d.text || '').slice(0, 4000);
    if (!text && !f) return;
    const rp = d.reply && db.messages.find(x => x.id === d.reply);
    const m = { id: crypto.randomBytes(8).toString('hex'), from: s.user, to: d.to, text, file: f, time: Date.now(),
      reply: rp && canSee(rp, s.user) ? { id: rp.id, from: rp.from, text: (rp.text || (rp.file ? rp.file.name : '')).slice(0, 80) } : null };
    db.messages.push(m); save();
    d.to === 'general' ? io.emit('msg', m) : io.to(d.to).to(s.user).emit('msg', m);
  });
});

server.listen(PORT, () => console.log(`Running on http://localhost:${PORT}`));
