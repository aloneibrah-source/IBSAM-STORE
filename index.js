const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require("@whiskeysockets/baileys");
const pino = require("pino");
const http = require("http");
const settings = require("./settings");

const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
  res.end(settings.BOT_NAME + " ipo online!");
}).listen(PORT, () => console.log("Port imefunguka: " + PORT));

let pairingRequested = false;

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("session");
  const { version, isLatest } = await fetchLatestBaileysVersion();
  console.log("WA Version: " + version.join(".") + " latest: " + isLatest);

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    browser: ["Ubuntu", "Chrome", "20.0.04"]
  });

  if (!sock.authState.creds.registered && !pairingRequested) {
    pairingRequested = true;
    const number = (process.env.PHONE_NUMBER || settings.OWNER_NUMBER).replace(/[^0-9]/g, "");
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(number);
        console.log("PAIR CODE YAKO: " + code);
      } catch (e) {
        console.log("Pair code imefeli: " + e.message);
        pairingRequested = false;
      }
    }, 3000);
  }

  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", (u) => {
    if (u.connection === "open") console.log(settings.BOT_NAME + " imewaka!");
    if (u.connection === "close") {
      const reason = u.lastDisconnect?.error?.output?.statusCode;
      console.log("Connection imefunga, reason: " + reason);
      if (reason !== DisconnectReason.loggedOut) setTimeout(startBot, 5000);
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message) return;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || "";
    const from = msg.key.remoteJid;
    if (text === ".menu") await sock.sendMessage(from, { text: `🤖 *${settings.BOT_NAME}*\n👑 QUALITY IS OUR IDENTITY 👑\n\nOwner: ${settings.OWNER_NAME}\n\n.menu\n.alive\n.owner` });
    if (text === ".alive") await sock.sendMessage(from, { text: "✅ IBSAM-MD ipo online!" });
    if (text === ".owner") await sock.sendMessage(from, { text: `👤 ${settings.OWNER_NAME}\n📍 ${settings.LOCATION}` });
  });
}
startBot();
