const settings = {
  // Jina la bot linaloonekana kwenye menu
  botName: process.env.BOT_NAME || "IBSAM BOT",

  // Jina lako
  ownerName: process.env.OWNER_NAME || "IBSAM",

  // Namba yako ya WhatsApp, anza na 255, bila + na bila nafasi
  ownerNumber: process.env.OWNER_NUMBER || "2557XXXXXXXX",

  // Session ID ya kuunganisha bot
  sessionId: process.env.SESSION_ID || "",

  // Alama ya kuanzisha amri, mfano .menu
  prefix: process.env.PREFIX || ".",

  // public = kila mtu anatumia, private = wewe tu
  mode: process.env.MODE || "public",

  // Bot isome meseji yenyewe?
  autoRead: true,

  // Bot iwe online muda wote?
  alwaysOnline: true,

  // Maandishi ya chini ya kila jibu
  footer: "© IBSAM BOT"
};

module.exports = settings;
