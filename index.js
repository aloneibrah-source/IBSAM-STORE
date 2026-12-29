const express = require('express');
const fs = require('fs');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason
} = require('@whiskeysockets/baileys');
const pino = require('pino');

const app = express();
const PORT = process.env.SERVER_PORT || process.env.PORT || 3000;
const sessions = new Map();

app.get('/manifest.json', (req, res) => res.json({
  name: 'IBSAM-MD',
  short_name: 'IBSAM-MD',
  start_url: '/',
  display: 'standalone',
  background_color: '#0b141a',
  theme_color: '#00a884',
  icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }]
}));

app.get('/icon.svg', (req, res) => {
  res.type('image/svg+xml').send(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' +
    '<rect width="512" height="512" rx="110" fill="#00a884"/>' +
    '<text x="256" y="330" font-size="230" font-family="Arial" font-weight="bold" fill="white" text-anchor="middle">I</text></svg>'
  );
});

app.get('/sw.js', (req, res) => {
  res.type('application/javascript').send(
    "self.addEventListener('fetch',function(e){});"
  );
});

const page = `<!DOCTYPE html>
<html lang="sw">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>IBSAM-MD</title>
<link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#00a884">
<link rel="icon" href="/icon.svg">
<style>
*{box-sizing:border-box}
body{font-family:Arial,sans-serif;background:linear-gradient(160deg,#0b141a,#063b2e);color:#fff;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;padding:16px}
.box{background:rgba(17,27,33,.92);padding:32px 26px;border-radius:22px;width:100%;max-width:390px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.5)}
.logo{width:84px;height:84px;border-radius:50%;background:#00a884;display:flex;align-items:center;justify-content:center;font-size:42px;font-weight:bold;margin:0 auto 14px}
h1{color:#00e676;margin:0;letter-spacing:1px}
p{color:#aebac1;font-size:14px;line-height:1.5}
input{width:100%;padding:15px;border-radius:12px;border:1px solid #2a3942;background:#202c33;color:#fff;font-size:17px;text-align:center;outline:none}
button{width:100%;padding:15px;margin-top:12px;border:0;border-radius:12px;background:#00a884;color:#fff;font-size:16px;font-weight:bold;cursor:pointer}
#install{background:#202c33;border:1px solid #00a884;color:#00e676;display:none}
#result{margin-top:20px;font-size:26px;font-weight:bold;color:#00e676;letter-spacing:3px;word-break:break-all;min-height:32px}
.small{font-size:12px}
</style>
</head>
<body>
<div class="box">
<div class="logo">I</div>
<h1>IBSAM-MD</h1>
<p>Ingiza namba yako ya WhatsApp upate pairing code, bot yako ianze kufanya kazi.</p>
<input id="num" placeholder="2557XXXXXXXX" inputmode="numeric">
<button onclick="pair()">PATA CODE</button>
<button id="install">📲 INSTALL APP</button>
<div id="result"></div>
<p class="small">WhatsApp &gt; Linked devices &gt; Link a device &gt; Link with phone number</p>
</div>
<script>
if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js');}
var deferred=null;
window.addEventListener('beforeinstallprompt',function(e){
  e.preventDefault();deferred=e;
  document.getElementById('install').style.display='block';
});
document.getElementById('install').onclick=async function(){
  if(deferred){deferred.prompt();await deferred.userChoice;deferred=null;this.style.display='none';}
};
async function pair(){
  var n=document.getElementById('num').value.replace(/[^0-9]/g,'');
  var r=document.getElementById('result');
  if(n.length<10){r.textContent='Namba si sahihi';return;}
  r.textContent='Subiri...';
  try{
    var res=await fetch('/pair?number='+n);
    var data=await res.json();
    r.textContent=data.code||data.message||data.error;
  }catch(e){r.textContent='Imeshindwa, jaribu tena';}
}
</script>
</body>
</html>`;

app.get('/', (req, res) => res.send(page));

async function startSession(number) {
  const existing = sessions.get(number);
  if (existing && (existing.connected || Date.now() - existing.createdAt < 60000)) return existing;
  if (existing) { try { existing.sock.end(); } catch {} sessions.delete(number); }

  const { state, saveCreds } = await useMultiFileAuthState('sessions/' + number);
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version, auth: state,
    logger: pino({ level: 'silent' }),
    browser: ['Ubuntu', 'Chrome', '20.0.04']
  });
  const entry = { sock, code: null, connected: false, createdAt: Date.now() };
  sessions.set(number, entry);

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'open') { entry.connected = true; console.log('✅ Imeunganika:', number); }
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      sessions.delete(number);
      if (code === DisconnectReason.loggedOut) {
        fs.rmSync('sessions/' + number, { recursive: true, force: true });
      } else if (entry.connected) {
        setTimeout(() => startSession(number), 3000);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    const jid = msg.key.remoteJid;
    if (text === '.ping') await sock.sendMessage(jid, { text: 'Pong! 🏓 IBSAM-MD iko hewani.' });
    if (text === '.menu') await sock.sendMessage(jid, { text: '*IBSAM-MD*\n\n.ping\n.menu' });
  });

  if (!sock.authState.creds.registered) {
    await new Promise(r => setTimeout(r, 2500));
    entry.code = await sock.requestPairingCode(number);
  } else {
    entry.connected = true;
  }
  return entry;
}

app.get('/pair', async (req, res) => {
  const number = String(req.query.number || '').replace(/[^0-9]/g, '');
  if (number.length < 10 || number.length > 15) return res.json({ error: 'Namba si sahihi' });
  try {
    const entry = await startSession(number);
    if (entry.connected && !entry.code) return res.json({ message: 'Tayari umeunganika ✅' });
    res.json({ code: entry.code.slice(0, 4) + '-' + entry.code.slice(4) });
  } catch (e) {
    console.log('Pair error:', e.message);
    res.json({ error: 'Imeshindwa, jaribu tena' });
  }
});

app.listen(PORT, () => console.log('🌐 IBSAM-MD iko port', PORT));
