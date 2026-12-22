#!/usr/bin/env node
const { chromium } = require('playwright');

const PIN = (process.argv[2] || '').trim();
const BASE = (process.argv[3] || 'Bot').trim() || 'Bot';
const COUNT = Math.min(40, Math.max(1, parseInt(process.argv[4] || '12', 10) || 12));
const RAW_MODE = (process.argv[5] || 'random').toLowerCase();

let MODE = ['smart', 'mute', 'noanswer'].includes(RAW_MODE) ? RAW_MODE : 'random';
if (MODE === 'noanswer') MODE = 'mute';

if (!/^\d{4,9}$/.test(PIN)) { console.error('PIN invalide'); process.exit(1); }

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => Math.round(a + Math.random() * (b - a));
const norm = s => String(s).toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim();

const SEL = {
  pin:  ['input[data-functional-selector="game-id-input"]', 'input[name="gameId"]'],
  join: ['button[data-functional-selector="join-button"]', 'button[type="submit"]'],
  nick: ['input[data-functional-selector="nickname-input"]', 'input[name="nickname"]'],
  ans:  'button[data-functional-selector^="answer-"]',
  q:    ['[data-functional-selector="question-title"]', 'h1'],
};

const ANSWERS = new Map();

async function loadAnswers(pin) {
  const res = await fetch(`https://kahoot.it/rest/challenges/${pin}`, {
    headers: { 'user-agent': UA, accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const raw = (await res.text()).replace(/^\)\]\}'\s*/, '');
  const data = JSON.parse(raw);
  const qs = data?.challenge?.questions || data?.questions || [];
  for (const q of qs) {
    const correct = (q.choices || []).find(c => c.correct);
    if (q.question && correct?.answer) ANSWERS.set(norm(q.question), norm(correct.answer));
  }
  return ANSWERS.size;
}

async function waitAny(page, list, timeout = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    for (const s of list) { const el = await page.$(s).catch(() => null); if (el) return el; }
    await sleep(150);
  }
  return null;
}

async function answerLoop(page) {
  let done = null;
  while (!page.isClosed()) {
    await sleep(300);
    try {
      const qEl = await waitAny(page, SEL.q, 400);
      const txt = qEl ? (await qEl.innerText().catch(() => '')).trim() : '';
      const sig = txt || 't' + Math.floor(Date.now() / 6000);
      const btns = await page.$$(SEL.ans);
      if (!btns.length || sig === done) continue;
      done = sig;

      await sleep(rand(250, 2500));

      let idx = -1;
      if (MODE === 'smart') {
        const want = ANSWERS.get(norm(txt));
        if (want) {
          const labels = await Promise.all(btns.map(b => b.innerText().catch(() => '')));
          idx = labels.findIndex(l => {
            const n = norm(l);
            return n === want || (want.length > 3 && (n.includes(want) || want.includes(n)));
          });
        }
      }
      if (idx < 0) idx = Math.floor(Math.random() * btns.length);
      await btns[idx].click({ timeout: 3000 }).catch(() => {});
    } catch {}
  }
}

let ok = 0;

async function joinBot(browser, i) {
  const nick = `${BASE}${i}`;
  for (let essai = 1; essai <= 2; essai++) {
    const ctx = await browser.newContext({
      userAgent: UA, locale: 'fr-FR', viewport: { width: 1000, height: 700 },
    });
    const page = await ctx.newPage();
    try {
      await page.goto('https://kahoot.it/', { waitUntil: 'domcontentloaded', timeout: 45000 });
      const pinEl = await waitAny(page, SEL.pin);
      if (!pinEl) throw new Error('champ PIN absent');
      await pinEl.fill(PIN);
      const joinEl = await waitAny(page, SEL.join, 4000);
      joinEl ? await joinEl.click() : await page.keyboard.press('Enter');
      const nickEl = await waitAny(page, SEL.nick);
      if (!nickEl) throw new Error('pseudo refusé (PIN faux, lobby fermé, partie pleine)');
      await nickEl.fill(nick);
      await page.keyboard.press('Enter');
      await sleep(800);
      ok++;
      console.log(`[+] ${nick} — ${ok} en jeu`);
      if (MODE !== 'mute') answerLoop(page);
      return;
    } catch (e) {
      console.log(`[x] ${nick} essai ${essai} : ${e.message}`);
      await ctx.close().catch(() => {});
      if (essai < 2) await sleep(rand(1000, 2000));
    }
  }
}

(async () => {
  console.log(`PIN ${PIN} — ${COUNT} bots "${BASE}1..${COUNT}" — mode ${MODE}`);

  if (MODE === 'smart') {
    try {
      const n = await loadAnswers(PIN);
      if (n) console.log(`[i] ${n} bonnes réponses chargées`);
      else { console.log('[i] quiz sans réponses exposées → repli sur le hasard'); MODE = 'random'; }
    } catch (e) {
      console.log(`[i] chargement du quiz impossible (${e.message}) → repli sur le hasard`);
      MODE = 'random';
    }
  }

  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  for (let i = 1; i <= COUNT; i++) { joinBot(browser, i); await sleep(rand(400, 900)); }
  setInterval(() => console.log(`… ${ok} bots en jeu`), 30000);
  process.on('SIGTERM', async () => { await browser.close(); process.exit(0); });
})();
