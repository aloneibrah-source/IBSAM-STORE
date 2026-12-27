const { default: makeWASocket, useMultiFileAuthState } = require("@whiskeysockets/baileys");
const pino = require("pino");
const http = require("http");
const settings = require("./settings");

// Sehemu ya Render Port
const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end(settings.BOT_NAME + " ipo online!");
}).listen(PORT, () => console.log("Port imefunguka: " + PORT));

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("session");
  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false
  });

  // Pair Code
  if (!sock.authState.creds.registered) {
    const number = process.env.PHONE_NUMBER || settings.OWNER_NUMBER;
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(number);
        console.log("PAIR CODE YAKO: " + code);
      } catch (e) {
        console.log("Pair code imefeli, angalia namba: " + number);
      }
    }, 3000);
  }

  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", (u) => {
    if (u.connection === "open") console.log(settings.BOT_NAME + " imewaka!");
    if (u.connection === "close") startBot();
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message) return;
    const text = msg.message.conversation || "";
    const from = msg.key.remoteJid;

    if (text === ".menu") {
      await sock.sendMessage(from, { text: `🤖 *${settings.BOT_NAME}*\n👑 QUALITY IS OUR IDENTITY 👑\n\nOwner: ${settings.OWNER_NAME}\n\n.menu - Menu\n.alive - Angalia bot\n.owner - Mmiliki` });
    }
    if (text === ".alive") await sock.sendMessage(from, { text: "✅ IBSAM-MD ipo online!" });
    if (text === ".owner") await sock.sendMessage(from, { text: `👤 ${settings.OWNER_NAME}\n📍 ${settings.LOCATION}` });
  });
}
startBot();
