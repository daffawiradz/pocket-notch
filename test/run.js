'use strict';
// Test logika murni (tanpa Electron): node test/run.js
const assert = require('assert');
const http = require('http');
const { parseLrc, normalize, fetchLyrics, _setFetch } = require('../src/main/lyrics');
const { createServer, normalize: normN } = require('../src/main/notify-server');
const ai = require('../src/main/ai');
const PX = require('../src/shared/personas');
const { Shelf } = require('../src/main/shelf');
const { findArt, pick: pickArt, _setFetch: setArtFetch } = require('../src/main/art');
const { isInside, validRect } = require('../src/main/hit');
const { createRouter, SAMPLES } = require('../src/main/device-router');
const focus = require('../src/shared/focus');
const mascot = require('../src/shared/pet-art');
const petMotion = require('../src/shared/pet-motion');
const miniLayout = require('../src/shared/mini-layout');
const notchShape = require('../src/shared/notch-shape');

let pass = 0;
const t = async (name, fn) => {
  try { await fn(); pass++; console.log('  ok  ', name); }
  catch (e) { console.error('  FAIL', name, '\n', e); process.exitCode = 1; }
};

(async () => {
  await t('focus: mulai, jeda, lanjut, selesai, reset tanpa drift timer', () => {
    let s = focus.create(25);
    assert.strictEqual(focus.format(s), '25:00');
    s = focus.start(s, 1000);
    assert.strictEqual(s.endsAt, 1501000);
    assert.strictEqual(focus.format(s, 61000), '24:00');
    assert.strictEqual(Math.round(focus.progress(s, 751000) * 100), 50);
    s = focus.pause(s, 61000);
    assert.strictEqual(s.status, 'paused');
    assert.strictEqual(focus.remaining(s, 200000), 24 * 60000);
    s = focus.start(s, 200000);
    assert.strictEqual(s.endsAt, 1640000);
    assert.strictEqual(focus.isComplete(s, 1640000), true);
    assert.strictEqual(focus.format(s, 1640000), '00:00');
    assert.strictEqual(focus.reset(s, 15).minutes, 15);
    assert.strictEqual(focus.normalize({ minutes: 250, status: 'running' }).minutes, 25);
  });

  await t('maskot: semua persona dan mood punya SVG valid dan warna bawaan', () => {
    for (const p of Object.values(PX.PERSONAS)) {
      for (const mood of mascot.moods) {
        const art = mascot.svg(p, mood, { blink: false, mouthOpen: true });
        assert.match(art, /^<svg /);
        assert.match(art, /viewBox="0 0 24 22"/);
        assert.ok(art.includes(p.colors.body));
        assert.ok(art.endsWith('</svg>'));
      }
    }
    assert.strictEqual(mascot.svg(null), '');
    assert.ok(!mascot.svg({colors:{body:'<script>',accent:'<script>',cheek:'<script>'}},'idle').includes('<script>'));
  });

  await t('maskot: aktivitas idle tidak berulang dalam 4 giliran', () => {
    const recent = [];
    for (let i = 0; i < 70; i++) {
      const item = petMotion.nextActivity(recent, () => (i % 3) / 3);
      assert.ok(item.duration >= 1000 && item.duration <= 4000);
      assert.ok(!recent.includes(item.id), item.id + ' diulang terlalu cepat');
      recent.push(item.id);
      if (recent.length > 4) recent.shift();
    }
    assert.ok(petMotion.activities.some((a) => a.travel));
    assert.ok(petMotion.activities.some((a) => !a.travel));
  });

  await t('notch: kurva bahu, badan dan border menggunakan satu jalur kontinu', () => {
    const panel = notchShape.shape(566, 318, 23, 28);
    assert.strictEqual(panel.viewBox, '0 0 612 318');
    assert.ok(panel.fill.startsWith(panel.outline));
    assert.ok(panel.fill.endsWith(' L 0 0 Z'));
    assert.ok(panel.outline.includes('L 23 290 Q 23 318 51 318'));
    assert.ok(panel.outline.includes('L 589 23'));
    const mini = notchShape.shape(266, 30, 14, 18);
    assert.strictEqual(mini.fullWidth, 294);
    assert.ok(!mini.fill.includes('NaN'));
    assert.ok(!notchShape.shape(0, 0, -5, 0).fill.includes('NaN'));
  });

  await t('notch: neon glow memakai satu kontur SVG dan mengikuti setting glow', () => {
    const fs = require('fs');
    const path = require('path');
    const html = fs.readFileSync(path.join(__dirname, '../src/renderer/index.html'), 'utf8');
    const css = fs.readFileSync(path.join(__dirname, '../src/renderer/styles.css'), 'utf8');
    const renderer = fs.readFileSync(path.join(__dirname, '../src/renderer/app.js'), 'utf8');
    for (const id of ['shellGlowWide', 'shellGlowClose', 'shellEdge']) {
      assert.ok(html.includes(`id="${id}"`), `${id}: elemen SVG tidak tersedia`);
      assert.ok(renderer.includes(`${id === 'shellEdge' ? 'edge' : id === 'shellGlowWide' ? 'glowWide' : 'glowClose'}.setAttribute('d', g.outline)`), `${id}: kontur SVG tidak mengikuti geometri`);
    }
    assert.ok(html.includes('id="shellNeon"'));
    assert.ok(css.includes('opacity: calc(.52 * var(--glow))'), 'glow harus mengikuti preferensi pengguna');
    assert.ok(css.includes('.island.surface-ready::after { display: none !important; }'), 'border lama harus tetap nonaktif');
  });

  await t('maskot: jalur full notch, arah bolak-balik dan tempo sesuai lebar', () => {
    const small = petMotion.walkBounds(172, 21);
    const wide = petMotion.walkBounds(296, 21);
    assert.deepStrictEqual(small, { min: 0, max: 139 });
    assert.deepStrictEqual(wide, { min: 0, max: 263 });
    assert.deepStrictEqual(petMotion.walkBounds(17, 21), { min: 0, max: 0 });
    assert.strictEqual(petMotion.nextPatrolTarget(0, small, () => 0), 139);
    assert.strictEqual(petMotion.nextPatrolTarget(139, small, () => 0), 0);
    assert.ok(petMotion.nextPatrolTarget(0, small, () => 1) > 132);
    assert.ok(petMotion.nextPatrolTarget(139, small, () => 1) < 7);
    assert.ok(petMotion.walkDuration('patrol', wide.max) > petMotion.walkDuration('patrol', small.max));
    const recent = [];
    for (let i = 0; i < 40; i++) {
      const a = petMotion.nextActivity(recent, () => (i % 5) / 5, true);
      assert.ok(!recent.includes(a.id), `gerakan ${a.id} tidak boleh berulang`);
      recent.push(a.id);
      if (recent.length > 4) recent.shift();
    }
  });

  await t('maskot: persona dan jenis interaksi punya respons bervariasi', () => {
    for (const persona of Object.keys(PX.PERSONAS)) {
      for (const type of ['tap', 'double', 'hold', 'hover']) {
        const recentActions = [], recentLines = [];
        for (let i = 0; i < 15; i++) {
          const reaction = petMotion.nextReaction(type, persona, recentActions, recentLines, () => (i % 4) / 4);
          assert.ok(mascot.moods.includes(reaction.mood));
          assert.ok(reaction.line.length > 5);
          assert.ok(!recentLines.includes(reaction.lineId), reaction.lineId);
          recentActions.push(reaction.action);
          recentLines.push(reaction.lineId);
          if (recentActions.length > 4) recentActions.shift();
          if (recentLines.length > 4) recentLines.shift();
        }
      }
    }
    assert.strictEqual(petMotion.blinkDelay(() => 0), 2600);
    assert.strictEqual(petMotion.blinkDelay(() => 1), 7700);
  });

  await t('mini: lebar mengikuti konten, elemen tersembunyi tidak dihitung, batas maksimal tetap', () => {
    const spec = { fixedWidths: [20, 50], gap: 8, paddingLeft: 13, paddingRight: 13, maxWidth: 560 };
    const short = miniLayout.measure({ ...spec, labelWidth: 44 });
    const medium = miniLayout.measure({ ...spec, labelWidth: 160 });
    const long = miniLayout.measure({ ...spec, labelWidth: 999 });
    assert.ok(short < 280 && short >= 148, `notch pendek: ${short}px`);
    assert.ok(medium > short, 'notch mengikuti teks yang lebih panjang');
    assert.strictEqual(long, 560);
    assert.ok(miniLayout.measure({ ...spec, fixedWidths: [20, 50, 15], labelWidth: 44 }) > short,
      'indikator fokus menambah lebar bila tampil');
    assert.strictEqual(miniLayout.measure({ ...spec, labelWidth: 999, maxWidth: 380 }), 380);
  });

  await t('parseLrc basic + multi stamp + offset', () => {
    const l = parseLrc('[offset:+500]\n[00:10.50]Hello\n[00:05.00][01:00.00]Chorus\n[00:20]\n');
    assert.deepStrictEqual(l.map((x) => x.text), ['Chorus', 'Hello', '', 'Chorus']);
    assert.strictEqual(l[0].t, 4.5);
    assert.strictEqual(l[1].t, 10);
  });

  await t('normalize youtube-style title', () => {
    const n = normalize({ title: 'Daft Punk - Get Lucky (Official Video)', artist: 'Daft Punk VEVO', album: '' });
    assert.strictEqual(n.title, 'Get Lucky');
    assert.strictEqual(n.artist, 'Daft Punk');
  });

  await t('normalize: tidak merusak "(Birthday)", buang akhiran Remastered', () => {
    assert.strictEqual(normalize({ title: 'Dance (Birthday Mix)', artist: 'X', album: '' }).title, 'Dance (Birthday Mix)');
    assert.strictEqual(normalize({ title: 'Song - Remastered 2011', artist: 'X', album: '' }).title, 'Song');
    assert.strictEqual(normalize({ title: 'Song - 2009 Remaster', artist: 'X', album: '' }).title, 'Song');
    assert.strictEqual(normalize({ title: 'Song (feat. Y)', artist: 'X', album: '' }).title, 'Song');
  });

  await t('lyrics: pilih versi durasi cocok, tolak lagu/durasi lain', async () => {
    const mk = (id, name, artist, duration, synced = '[00:01.00]x') => ({ id, trackName: name, artistName: artist, duration, syncedLyrics: synced });
    const db = [mk(1, 'Song', 'Band', 300), mk(2, 'Song', 'Band', 215), mk(3, 'Song Other', 'Band', 215), mk(4, 'Song', 'Band', 216, null)];
    _setFetch(async (url) => {
      const u = new URL(url);
      if (u.pathname.endsWith('/get')) return { ok: false, json: async () => null };
      return { ok: true, json: async () => db };
    });
    const r = await fetchLyrics({ title: 'Song - Remastered 2011', artist: 'Band, Guest', album: 'Deluxe', dur: 214 });
    assert.strictEqual(r.id, 2);
    const none = await fetchLyrics({ title: 'Song', artist: 'Band', album: '', dur: 90 });
    assert.strictEqual(none, null);
    _setFetch(null);
  });

  await t('normalize spotify keeps fields', () => {
    const n = normalize({ title: 'Blinding Lights', artist: 'The Weeknd', album: 'After Hours' });
    assert.deepStrictEqual(n, { title: 'Blinding Lights', artist: 'The Weeknd', album: 'After Hours' });
  });

  await t('notify normalize clamps + defaults', () => {
    const n = normN({ type: 'bogus', title: 'x'.repeat(500), duration: 999 });
    assert.strictEqual(n.type, 'info');
    assert.strictEqual(n.title.length, 80);
    assert.strictEqual(n.duration, 30);
    assert.strictEqual(normN({ type: 'sent' }).title, 'Pesan terkirim');
  });

  await t('notify http server: POST, GET, token, origin guard', async () => {
    const got = [];
    let settings = { token: '' };
    const srv = createServer({ getSettings: () => settings, onNotify: (n) => got.push(n), log: { error() {} } });
    assert.ok(await srv.start(48999));
    const req = (method, path, body, headers = {}) => new Promise((res) => {
      const r = http.request({ host: '127.0.0.1', port: 48999, method, path, headers: { 'content-type': 'application/json', ...headers } }, (rs) => {
        let d = ''; rs.on('data', (c) => (d += c)); rs.on('end', () => res({ code: rs.statusCode, body: d }));
      });
      if (body) r.write(body); r.end();
    });
    assert.strictEqual((await req('POST', '/notify', JSON.stringify({ title: 'A', type: 'sent' }))).code, 200);
    assert.strictEqual((await req('GET', '/notify?title=B&message=hi')).code, 200);
    assert.strictEqual((await req('POST', '/notify', '{bad')).code, 400);
    assert.strictEqual((await req('GET', '/nope')).code, 404);
    assert.strictEqual((await req('POST', '/notify', '{}', { origin: 'https://evil.com' })).code, 401, 'origin tanpa token ditolak');
    settings = { token: 'secret' };
    assert.strictEqual((await req('POST', '/notify', '{}')).code, 401);
    assert.strictEqual((await req('POST', '/notify', JSON.stringify({ title: 'C' }), { authorization: 'Bearer secret' })).code, 200);
    assert.deepStrictEqual(got.map((n) => n.title), ['A', 'B', 'C']);
    srv.stop();
  });

  const ctxBase = () => {
    const log = [];
    return {
      log,
      getMedia: () => ({ active: true, status: 'Playing', title: 'T', artist: 'A', album: 'B', app: 'Spotify.exe' }),
      mediaCmd: (c) => log.push(['media', c]),
      notify: (n) => log.push(['notify', n.title]),
      setTimer: (s, l) => log.push(['timer', s, l]),
      openUrl: (u) => log.push(['url', u]),
    };
  };

  await t('ai tools: validation', async () => {
    const c = ctxBase();
    assert.strictEqual(await ai.runTool('media_control', { action: 'next' }, c), 'ok');
    assert.strictEqual(await ai.runTool('media_control', { action: 'rm -rf' }, c), 'action tidak valid');
    assert.strictEqual(await ai.runTool('set_timer', { seconds: 0 }, c), 'seconds harus 1..86400');
    assert.match(await ai.runTool('set_timer', { seconds: 300, label: 'teh' }, c), /300/);
    assert.strictEqual(await ai.runTool('open_url', { url: 'file:///etc/passwd' }, c), 'hanya http/https');
    assert.strictEqual(await ai.runTool('open_url', { url: 'javascript:alert(1)' }, c), 'hanya http/https');
    assert.strictEqual(await ai.runTool('open_url', { url: 'https://example.com' }, c), 'ok');
    assert.deepStrictEqual(c.log, [['media', 'next'], ['timer', 300, 'teh'], ['url', 'https://example.com/']]);
  });

  await t('ai anthropic: tool loop', async () => {
    const calls = [];
    global.fetch = async (url, opt) => {
      const body = JSON.parse(opt.body);
      calls.push({ url, headers: opt.headers, body });
      const first = calls.length === 1;
      const json = first
        ? { content: [{ type: 'text', text: 'ok' }, { type: 'tool_use', id: 'tu1', name: 'media_control', input: { action: 'next' } }] }
        : { content: [{ type: 'text', text: 'Sudah lanjut.' }] };
      return { ok: true, status: 200, text: async () => JSON.stringify(json) };
    };
    const c = ctxBase();
    const r = await ai.chat({ provider: 'anthropic', anthropicKey: 'k', anthropicModel: 'm', system: 's' }, [{ role: 'user', content: 'next' }], c);
    assert.strictEqual(r.reply, 'Sudah lanjut.');
    assert.strictEqual(r.actions[0].tool, 'media_control');
    assert.deepStrictEqual(c.log, [['media', 'next']]);
    assert.strictEqual(calls[0].headers['x-api-key'], 'k');
    const last = calls[1].body.messages.at(-1);
    assert.strictEqual(last.content[0].type, 'tool_result');
    assert.strictEqual(last.content[0].tool_use_id, 'tu1');
  });

  await t('ai openai: tool loop + error surfaces', async () => {
    let n = 0;
    global.fetch = async (url, opt) => {
      n++;
      const json = n === 1
        ? { choices: [{ message: { role: 'assistant', content: null, tool_calls: [{ id: 'c1', type: 'function', function: { name: 'get_datetime', arguments: '{}' } }] } }] }
        : { choices: [{ message: { role: 'assistant', content: 'Sekarang jam sekian.' } }] };
      return { ok: true, status: 200, text: async () => JSON.stringify(json) };
    };
    const r = await ai.chat({ provider: 'openai', openaiBaseUrl: 'https://x/v1/', openaiKey: 'k', openaiModel: 'm', system: 's' }, [{ role: 'user', content: 'jam?' }], ctxBase());
    assert.strictEqual(r.reply, 'Sekarang jam sekian.');
    global.fetch = async () => ({ ok: false, status: 401, text: async () => JSON.stringify({ error: { message: 'bad key' } }) });
    await assert.rejects(() => ai.chat({ provider: 'anthropic', anthropicKey: 'k', anthropicModel: 'm', system: '' }, [{ role: 'user', content: 'x' }], ctxBase()), /bad key/);
    await assert.rejects(() => ai.chat({ provider: 'anthropic', anthropicKey: '', anthropicModel: 'm', system: '' }, [{ role: 'user', content: 'x' }], ctxBase()), /belum diisi/);
  });

  await t('personas: semua kunci dialog ada & placeholder terisi', () => {
    const keys = Object.keys(PX.PERSONAS.poki.lines);
    for (const [id, p] of Object.entries(PX.PERSONAS)) {
      assert.deepStrictEqual(Object.keys(p.lines).sort(), keys.slice().sort(), id);
      for (const k of keys) {
        assert.ok(p.lines[k].length >= 1, `${id}.${k}`);
        const out = PX.line({ persona: id, userName: 'Rina' }, k, { title: 'Lagu X' });
        assert.ok(!/\{(user|title)\}/.test(out), `${id}.${k}: ${out}`);
      }
    }
    assert.match(PX.line({ persona: 'poki', userName: '' }, 'water'), /kamu/);
  });

  await t('personas: prompt AI memuat nama & panggilan', () => {
    const pr = PX.buildPrompt({ persona: 'nova', name: 'Zed', userName: 'Kak Rina' });
    assert.match(pr, /Kamu adalah Zed,/);
    assert.match(pr, /Kak Rina/);
    assert.strictEqual(PX.resolve({ persona: 'unknown' }).id, 'poki');
  });

  const mkRouter = (cfg = {}) => {
    const out = { notes: [], huds: [], timers: [] };
    const base = { volume: true, mic: true, brightness: true, capslock: true, wifi: true, bluetooth: true, battery: true, usb: true, audioOut: true, lowBattery: 20 };
    const r = createRouter({
      getCfg: () => ({ ...base, ...cfg }),
      notify: (n) => out.notes.push(n),
      hud: (h) => out.huds.push(h),
      setTimer: (fn) => out.timers.push(fn) && out.timers.length,
      clearTimer: (id) => (out.timers[id - 1] = null),
    });
    out.r = r;
    out.flush = () => { out.timers.splice(0).forEach((f) => f && f()); };
    return out;
  };

  await t('hit-test kursor: di dalam/luar island, offset jendela, rect tidak valid', () => {
    const b = { x: 640, y: 0, width: 640, height: 470 };
    const rect = { l: 200, t: 0, r: 440, b: 40 };
    assert.ok(isInside({ x: 640 + 300, y: 20 }, b, rect));
    assert.ok(!isInside({ x: 640 + 100, y: 20 }, b, rect));
    assert.ok(!isInside({ x: 640 + 300, y: 100 }, b, rect));
    assert.ok(isInside({ x: 640 + 198, y: 20 }, b, rect, 4));
    assert.ok(!isInside({ x: 1, y: 1 }, b, null));
    assert.ok(validRect(rect) && !validRect({ l: NaN, t: 0, r: 1, b: 1 }) && !validRect(null));
  });

  await t('shelf: salin, daftar, batas jumlah, kedaluwarsa, hapus', async () => {
    const fs = require('fs');
    const os = require('os');
    const path = require('path');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-'));
    const src = path.join(tmp, 'src');
    fs.mkdirSync(path.join(src, 'folder'), { recursive: true });
    fs.writeFileSync(path.join(src, 'a.txt'), 'halo');
    fs.writeFileSync(path.join(src, 'folder', 'b.txt'), 'dunia');
    const cfg = { keepHours: 1, maxItems: 3 };
    const sh = new Shelf({ dir: path.join(tmp, 'shelf'), getCfg: () => cfg });
    const added = await sh.add([path.join(src, 'a.txt'), path.join(src, 'folder'), path.join(src, 'tidak-ada.txt')]);
    assert.strictEqual(added.length, 2);
    assert.strictEqual(fs.readFileSync(sh.pathOf(added[0].id), 'utf8'), 'halo');
    fs.unlinkSync(path.join(src, 'a.txt')); // file asal hilang -> salinan tetap ada
    assert.ok(fs.existsSync(sh.pathOf(added[0].id)));
    assert.ok(sh.list().find((i) => i.isDir && i.size === 5));
    for (let n = 0; n < 3; n++) { fs.writeFileSync(path.join(src, `x${n}.txt`), 'x'); await sh.add([path.join(src, `x${n}.txt`)]); }
    assert.strictEqual(sh.list().length, 3);
    const sh2 = new Shelf({ dir: path.join(tmp, 'shelf'), getCfg: () => cfg }); // persisten
    assert.strictEqual(sh2.list().length, 3);
    assert.ok(await sh2.cleanup(Date.now() + 2 * 3600 * 1000));
    assert.strictEqual(sh2.list().length, 0);
    await sh2.add([path.join(src, 'x0.txt')]);
    const id = sh2.list()[0].id;
    await sh2.remove(id);
    assert.strictEqual(sh2.pathOf(id), null);
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  await t('art: pilih cover dengan judul/artis/album cocok', () => {
    const r = [
      { trackName: 'Abu', artistName: 'Perunggu', collectionName: 'Single', artworkUrl100: 'https://x/a/100x100bb.jpg' },
      { trackName: 'Abu', artistName: 'Perunggu', collectionName: 'Album Baru', artworkUrl100: 'https://x/b/100x100bb.jpg' },
      { trackName: 'Lagu Lain', artistName: 'Perunggu', collectionName: 'Album Baru', artworkUrl100: 'https://x/c/100x100bb.jpg' },
    ];
    assert.ok(pickArt(r, { title: 'Abu', artist: 'Perunggu', album: 'Album Baru' }).artworkUrl100.includes('/b/'));
    assert.strictEqual(pickArt(r, { title: 'Tidak Ada', artist: 'Perunggu', album: '' }), null);
  });

  await t('art: findArt mengubah ukuran URL dan mengembalikan data URL', async () => {
    setArtFetch(async (url) => {
      if (String(url).includes('itunes.apple.com/search')) return { ok: true, json: async () => ({ results: [{ trackName: 'Abu', artistName: 'Perunggu', collectionName: 'X', artworkUrl100: 'https://img/z/100x100bb.jpg' }] }) };
      assert.ok(String(url).includes('/512x512bb.jpg'), url);
      return { ok: true, arrayBuffer: async () => new Uint8Array(900).buffer };
    });
    const out = await findArt({ title: 'Abu', artist: 'Perunggu', album: 'X' });
    assert.ok(out.startsWith('data:image/jpeg;base64,'));
    setArtFetch(null);
  });

  await t('router: event init tidak memicu popup', () => {
    const o = mkRouter();
    [{ ev: 'volume', v: 0.5, muted: false, init: true }, { ev: 'net', state: 'connected', kind: 'wifi', name: 'A', init: true },
     { ev: 'bt', state: 'connected', name: 'X', init: true }, { ev: 'power', ac: false, pct: 10, init: true },
     { ev: 'caps', on: true, init: true }, { ev: 'audioout', name: 'Spk', init: true }].forEach((e) => o.r.handle(e));
    assert.strictEqual(o.notes.length + o.huds.length, 0);
  });

  await t('router: volume/mic/caps/brightness -> HUD', () => {
    const o = mkRouter();
    o.r.handle({ ev: 'volume', v: 0.3, muted: false });
    o.r.handle({ ev: 'mic', muted: true });
    o.r.handle({ ev: 'caps', on: true });
    o.r.handle({ ev: 'brightness', v: 60 });
    assert.deepStrictEqual(o.huds.map((h) => h.kind), ['volume', 'mic', 'caps', 'brightness']);
    assert.strictEqual(o.huds[1].on, false);
  });

  await t('router: wifi putus sesaat (roaming) diabaikan, putus lama muncul, tersambung muncul', () => {
    const o = mkRouter();
    o.r.handle({ ev: 'net', state: 'connected', kind: 'wifi', name: 'A', init: true });
    o.r.handle({ ev: 'net', state: 'disconnected' });
    o.r.handle({ ev: 'net', state: 'connected', kind: 'wifi', name: 'A' }); // balik cepat, nama sama
    o.flush();
    assert.strictEqual(o.notes.length, 0);
    o.r.handle({ ev: 'net', state: 'disconnected' });
    o.flush();
    assert.strictEqual(o.notes.at(-1).glyph, 'wifioff');
    o.r.handle({ ev: 'net', state: 'connected', kind: 'wifi', name: 'B', limited: true });
    assert.match(o.notes.at(-1).message, /B \(tanpa internet\)/);
    assert.strictEqual(o.notes.at(-1).speak, 'wifi_on');
  });

  await t('router: baterai rendah sekali, kritis, reset setelah charger', () => {
    const o = mkRouter();
    o.r.handle({ ev: 'power', ac: false, pct: 50, init: true });
    o.r.handle({ ev: 'power', ac: false, pct: 20 });
    o.r.handle({ ev: 'power', ac: false, pct: 19 });
    o.r.handle({ ev: 'power', ac: false, pct: 10 });
    o.r.handle({ ev: 'power', ac: false, pct: 9 });
    assert.deepStrictEqual(o.notes.map((n) => n.title), ['Baterai rendah', 'Baterai kritis']);
    o.r.handle({ ev: 'power', ac: true, pct: 9 });
    assert.strictEqual(o.notes.at(-1).title, 'Charger terhubung');
    o.r.handle({ ev: 'power', ac: false, pct: 15 });
    assert.strictEqual(o.notes.at(-1).title, 'Baterai rendah');
    o.r.handle({ ev: 'power', ac: true, pct: 100 });
    assert.strictEqual(o.notes.at(-1).title, 'Baterai penuh');
  });

  await t('router: bluetooth, usb, setting mati, sampel tes', () => {
    const o = mkRouter();
    o.r.handle({ ev: 'bt', state: 'connected', name: 'Buds' });
    o.r.handle({ ev: 'bt', state: 'connected', name: 'Buds' });
    o.r.handle({ ev: 'bt', state: 'disconnected', name: 'Buds' });
    o.r.handle({ ev: 'drive', state: 'connected', letter: 'E:\\', label: 'FD' });
    assert.deepStrictEqual(o.notes.map((n) => n.title), ['Bluetooth tersambung', 'Bluetooth terputus', 'USB terpasang']);
    assert.strictEqual(o.notes[2].message, 'FD (E:)');
    const off = mkRouter({ wifi: false, bluetooth: false, volume: false, battery: false, usb: false });
    Object.values(SAMPLES).flat().forEach((e) => off.r.handle(e));
    assert.ok(off.notes.every((n) => n.glyph === 'headphone'), 'hanya audioOut yang tersisa');
    assert.strictEqual(off.huds.filter((h) => h.kind === 'volume').length, 0);
  });

  console.log(`\n${pass} test lulus`);
})();
