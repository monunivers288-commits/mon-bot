const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const Groq = require('groq-sdk');
const qrcode = require('qrcode-terminal');
const pino = require('pino');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (u) => {
    const { connection, qr } = u;
    if (qr) { console.log('SCANNE CE QR:'); qrcode.generate(qr, { small: true }); }
    if (connection === 'open') console.log('BOT CONNECTE !');
    if (connection === 'close') start();
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;
    const text = m.message.conversation || m.message.extendedTextMessage?.text || '';
    if (!text) return;
    if (m.key.remoteJid.includes('@g.us')) return;

    try {
      const ia = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: 'Tu es Real Nario sur WhatsApp. Tu parles francais simple, style jeune, amical, comme un pote. Reponses courtes.' },
          { role: 'user', content: text }
        ],
        max_tokens: 400
      });
      await sock.sendMessage(m.key.remoteJid, { text: ia.choices[0].message.content });
    } catch (e) {
      await sock.sendMessage(m.key.remoteJid, { text: 'Salut, je suis occupe, je te reponds apres.' });
    }
  });
}
start();
