const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const pino = require("pino");
const settings = require("./settings");

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState("session");
  const sock = makeWASocket({ auth: state, logger: pino({ level: "silent" }) });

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
