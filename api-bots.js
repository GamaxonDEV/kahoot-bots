#!/usr/bin/env node
/**
 * api-bots.js — node api-bots.js <PIN> <NOM_BASE> [NOMBRE]
 */
const Kahoot = require('kahoot.js-updated');

const [PIN, BASE = 'Bot', COUNT_RAW = '20'] = process.argv.slice(2);
const COUNT = Math.min(150, Math.max(1, parseInt(COUNT_RAW, 10) || 20));

if (!PIN || !/^\d{4,9}$/.test(PIN)) {
  console.error('PIN invalide (chiffres uniquement).');
  process.exit(1);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);

let alive = 0;

async function bot(i) {
  const nick = `${BASE}${i}`;
  for (let essai = 1; essai <= 3; essai++) {
    const client = new Kahoot();
    let joined = false;

    client.on('Joined', () => {
      joined = true;
      alive++;
      console.log(`[+] ${nick} — ${alive} en jeu`);
    });

    client.on('QuestionStart', q => {
      setTimeout(() => {
        const n = q?.quizQuestion?.choices?.length || 4;
        Promise.resolve(q.answer(Math.floor(Math.random() * n))).catch(() => {});
      }, rand(300, 3500));
    });

    client.on('Disconnect', d => {
      if (joined) alive--;
      console.log(`[x] ${nick} : ${d?.reason || 'déconnecté'}`);
    });

    try {
      await client.join(PIN, nick);
      return;
    } catch (e) {
      console.log(`[x] ${nick} essai ${essai} : ${e.message}`);
      await sleep(rand(800, 2000));
    }
  }
  console.log(`[!] ${nick} abandonné`);
}

(async () => {
  console.log(`PIN ${PIN} — ${COUNT} bots "${BASE}1" à "${BASE}${COUNT}"`);
  for (let i = 1; i <= COUNT; i++) {
    bot(i);
    await sleep(rand(150, 400));
  }
  setInterval(() => console.log(`… ${alive} bots encore en jeu`), 30000);
})();
