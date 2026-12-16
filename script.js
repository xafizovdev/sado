
'use strict';
{
// src/model.js
// This order is part of the v1 storage and share-code contract.
const layers = ['wind', 'rain', 'ocean', 'birds', 'fire', 'music'];
const catalog = [
  { id: 'desert',   levels: [78,  0,  0,  0,  0, 55] },
  { id: 'forest',   levels: [28, 54,  0, 73,  0, 13] },
  { id: 'ocean',    levels: [24,  8, 81,  0,  0, 22] },
  { id: 'alpine',   levels: [52,  0,  0, 30,  0, 66] },
  { id: 'campfire', levels: [13,  0,  0,  0, 83, 32] }
];

const maxMixes = 50;
const validGain = value => Number.isInteger(value) && value >= 0 && value <= 100;

function preset(index) {
  const scene = ((index % catalog.length) + catalog.length) % catalog.length;
  return { scene, levels: [...catalog[scene].levels] };
}

function validMix(mix) {
  return !!mix && Number.isInteger(mix.scene) && !!catalog[mix.scene] &&
    Array.isArray(mix.levels) && mix.levels.length === layers.length &&
    Array.from(mix.levels).every(validGain) && mix.levels.some(Boolean);
}

function cleanRecords(input) {
  if (!Array.isArray(input)) return [];

  return input.filter(item => validMix(item) && typeof item.name === 'string' &&
    item.name.trim() && item.name.length <= 80).slice(0, maxMixes)
    .map(({ name, scene, levels }) => ({ name: name.trim(), scene, levels: [...levels] }));
}

// A link carries the scene and the six faders. No name or listening volume.
function encodeMix(mix) {
  if (!validMix(mix)) throw new RangeError('Invalid sound mix');
  return ['S1', mix.scene, ...mix.levels].join('-');
}

function decodeMix(input) {
  if (typeof input !== 'string' || input.length > 2048) return null;
  const code = input.trim().split('#mix=').pop();
  if (!/^S1-\d(-\d{1,3}){6}$/.test(code)) return null;
  const [scene, ...levels] = code.slice(3).split('-').map(Number);
  return validMix({ scene, levels }) ? { scene, levels } : null;
}

function formatTime(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const pair = n => String(n).padStart(2, '0');
  return pair(Math.floor(seconds / 60)) + ':' + pair(seconds % 60);
}

// Count down against an absolute deadline so throttled background tabs do
// not accumulate drift. A paused timer keeps only its unelapsed duration.
class FocusTimer {
  constructor(now = Date.now) {
    this.now = now;
    this.clear();
  }

  clear() {
    this.duration = 0;
    this.deadline = null;
    this.held = 0;
  }

  start(minutes) {
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
      throw new RangeError('Expected 1–180 whole minutes');
    }
    this.duration = minutes * 60000;
    this.held = 0;
    this.deadline = this.now() + this.duration;
  }

  get active() { return this.duration > 0; }
  get running() { return this.deadline !== null; }
  get left() {
    if (!this.running) return this.held;
    return Math.min(this.duration, Math.max(0, this.deadline - this.now()));
  }

  pause() {
    if (!this.running) return;
    this.held = this.left;
    this.deadline = null;
  }

  resume() {
    if (this.running || !this.active) return;
    this.deadline = this.now() + this.held;
    this.held = 0;
  }

  // Return true exactly once per completed session.
  consumeEnd() {
    if (!this.active || this.left > 0) return false;
    this.clear();
    return true;
  }
}

function createStore(provider = () => window.localStorage) {
  const key = name => 'sado.v1.' + name;
  return {
    read(name, fallback) {
      try {
        return JSON.parse(provider().getItem(key(name))) ?? fallback;
      } catch {
        return fallback;
      }
    },
    write(name, value) {
      try {
        provider().setItem(key(name), JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    }
  };
}

// src/strings.js
const strings = {
  "uz": {
    "scenes": "Manzaralar",
    "saved": "Mikslarim",
    "about": "Loyiha haqida",
    "timer": "Taymer",
    "menu": "Menyu",
    "mix": "Mikser",
    "sounds": "Tabiat ovozlari",
    "names": [
      "Sahro",
      "O‘rmon",
      "Okean",
      "Tog‘lar",
      "Gulxan"
    ],
    "desc": [
      "Qumlar uzra mayin shamol",
      "Yomg‘ir va qushlar sayrashi",
      "Qirg‘oqqa urilayotgan to‘lqinlar",
      "Tog‘ havosi va sokin kuy",
      "Yulduzlar ostida gulxan"
    ],
    "channels": [
      "Shamol",
      "Yomg‘ir",
      "To‘lqinlar",
      "Qushlar",
      "Olov",
      "Musiqa"
    ],
    "play": "Tinglash",
    "pause": "Pauza",
    "mute": "Ovozni o‘chirish",
    "unmute": "Ovozni yoqish",
    "volume": "Ovoz balandligi",
    "full": "To‘liq ekran",
    "exitFull": "To‘liq ekrandan chiqish",
    "close": "Yopish",
    "prev": "Avvalgi manzara",
    "next": "Keyingi manzara",
    "reset": "Tiklash",
    "save": "Miksni saqlash",
    "name": "Miks nomi",
    "remove": "O‘chirish",
    "removeMix": "Miks o‘chirilsinmi?",
    "cancel": "Bekor qilish",
    "savedOk": "Miks saqlandi",
    "empty": "Hali saqlangan miks yo‘q. Mikserda ovozlarni sozlab, birinchi miksingizni saqlang.",
    "openMix": "Mikserni ochish",
    "local": "Mikslar faqat shu brauzerda saqlanadi.",
    "storageErr": "Brauzer saqlashga ruxsat bermadi. O‘zgarishlar faqat joriy seansda qoladi.",
    "nameError": "Miksga nom bering.",
    "noLayers": "Kamida bitta ovozni yoqing.",
    "limit": "Yangi miks uchun oldingilaridan birini o‘chiring.",
    "timerText": "Belgilangan vaqt tugagach, ovoz asta-sekin pasayib, pleyer to‘xtaydi.",
    "minutes": "Daqiqa",
    "min": "daq",
    "start": "Boshlash",
    "resume": "Davom etish",
    "stop": "Taymerni bekor qilish",
    "finished": "Vaqt tugadi. Tanaffus qiling.",
    "active": "Qolgan vaqt",
    "paused": "Taymer pauzada",
    "badTime": "1 dan 180 gacha butun son kiriting.",
    "back": "Ortga",
    "aboutBody": "Ish yoki dam olish uchun manzara tanlang. Shamolni pasaytiring, yomg‘ir qo‘shing yoki faqat gulxanni tinglang.",
    "aboutTech": "Oltita ovoz brauzerda real vaqtda yaratiladi. Mikser sozlamalarini saqlang, kod orqali ulashing yoki stereo WAV faylga yozib oling.",
    "playPause": "Tinglash yoki pauza",
    "switchScene": "Manzarani almashtirish",
    "space": "Bo‘sh joy",
    "muteKey": "Ovozni yoqish yoki o‘chirish",
    "focus": "To‘liq ekran rejimi",
    "player": "Pleyer",
    "focusTip": "Qaytish uchun ekranga teging",
    "settings": "Til va animatsiya",
    "motion": "Manzara animatsiyasi",
    "motionNote": "Ijro paytida mayin harakatlar ko‘rinadi.",
    "systemMotion": "Qurilmada harakatni kamaytirish yoqilgan.",
    "share": "Ulashish",
    "shareTitle": "Miksni ulashish",
    "shareBody": "Havolada faqat manzara va oltita ovoz sozlamasi bor. Ism va umumiy ovoz balandligi kiritilmaydi.",
    "offlineShare": "Kodni yuboring. Uni boshqa qurilmada “Mikslarim” bo‘limiga kiritish mumkin.",
    "copy": "Nusxalash",
    "copied": "Nusxalandi",
    "manual": "Matnni belgilang va nusxalang.",
    "code": "Miks kodi yoki havola",
    "importMix": "Kod orqali ochish",
    "open": "Ochish",
    "invalidCode": "Miks kodini tekshiring.",
    "imported": "Miks ochildi. Tinglash tugmasini bosing.",
    "download": "WAV faylni yuklash",
    "export": "WAV eksport",
    "exportInfo": "Miks boshidan yangi stereo parcha tayyorlanadi. Umumiy ovoz balandligi yozuvga ta’sir qilmaydi.",
    "render": "Audio tayyorlash",
    "rendering": "Audio tayyorlanmoqda…",
    "ready": "Audio tayyor",
    "exportError": "Faylni yaratib bo‘lmadi. Qisqaroq vaqt tanlab ko‘ring.",
    "seconds": "soniya",
    "aboutTag": "Tabiat ovozlari studiyasi",
    "shortcuts": "Tezkor tugmalar",
    "startError": "Pleyerni ishga tushirish uchun ovozga ruxsat bering."
  },
  "en": {
    "scenes": "Scenes",
    "saved": "My mixes",
    "about": "About",
    "timer": "Timer",
    "menu": "Menu",
    "mix": "Mixer",
    "sounds": "Nature sounds",
    "names": [
      "Desert",
      "Forest",
      "Ocean",
      "Peaks",
      "Bonfire"
    ],
    "desc": [
      "A soft breeze over the dunes",
      "Birdsong and gentle rain",
      "Waves washing over the rocks",
      "Mountain breeze and soft music",
      "A fire beneath the stars"
    ],
    "channels": [
      "Wind",
      "Rain",
      "Waves",
      "Birds",
      "Fire",
      "Music"
    ],
    "play": "Play",
    "pause": "Pause",
    "mute": "Mute",
    "unmute": "Unmute",
    "volume": "Volume",
    "full": "Full screen",
    "exitFull": "Exit full screen",
    "close": "Close",
    "prev": "Previous scene",
    "next": "Next scene",
    "reset": "Reset",
    "save": "Save mix",
    "name": "Mix name",
    "remove": "Delete",
    "removeMix": "Delete this mix?",
    "cancel": "Cancel",
    "savedOk": "Mix saved",
    "empty": "No mixes saved yet. Adjust the sounds in the mixer and save your first mix.",
    "openMix": "Open mixer",
    "local": "Your mixes are saved in this browser only.",
    "storageErr": "Local storage is unavailable. Changes only last for this session.",
    "nameError": "Enter a name for the mix.",
    "noLayers": "Turn on at least one sound.",
    "limit": "Remove an older mix to make space.",
    "timerText": "When the timer ends, the sound gently fades out and playback stops.",
    "minutes": "Minutes",
    "min": "min",
    "start": "Start",
    "resume": "Resume",
    "stop": "Cancel timer",
    "finished": "Time’s up. Enjoy a break.",
    "active": "Time remaining",
    "paused": "Timer paused",
    "badTime": "Enter a whole number from 1 to 180.",
    "back": "Back",
    "aboutBody": "Pick a place to work or unwind. Turn down the wind, layer in rain, or leave just a crackling fire.",
    "aboutTech": "Six sounds are synthesized in your browser in real time. Save a blend, share its settings, or render a stereo WAV.",
    "playPause": "Play or pause",
    "switchScene": "Change scene",
    "space": "Space",
    "muteKey": "Mute or unmute",
    "focus": "Full screen mode",
    "player": "Player",
    "focusTip": "Tap anywhere to return",
    "settings": "Language and motion",
    "motion": "Scene effects",
    "motionNote": "Subtle motion appears during playback.",
    "systemMotion": "Your device has reduced motion enabled.",
    "share": "Share",
    "shareTitle": "Share mix",
    "shareBody": "The link carries only the scene and six sound levels. Your name and listening volume stay private.",
    "offlineShare": "Send this code to another listener. They can enter it under My mixes.",
    "copy": "Copy",
    "copied": "Copied",
    "manual": "Select and copy the text.",
    "code": "Mix code or link",
    "importMix": "Open a mix code",
    "open": "Open",
    "invalidCode": "Check the mix code and try again.",
    "imported": "Mix loaded. Press play to listen.",
    "download": "Download WAV",
    "export": "Export WAV",
    "exportInfo": "Render a stereo clip from the start of this mix. Listening volume has no effect on the file.",
    "render": "Render audio",
    "rendering": "Rendering audio…",
    "ready": "Your clip is ready",
    "exportError": "Could not render audio. Try a shorter duration.",
    "seconds": "seconds",
    "aboutTag": "Ambient sound studio",
    "shortcuts": "Keyboard shortcuts",
    "startError": "Allow audio in this browser to start playback."
  }
};

// src/wav.js
// Interleave the two floating-point channels into a little-endian PCM stream.
// A short fade at both ends keeps edits and repeated playback click-free.
function encodeWav(audio, fadeSeconds = 0.18) {
  const { sampleRate, length, numberOfChannels } = audio;
  if (numberOfChannels !== 2 || !Number.isInteger(sampleRate) || sampleRate < 8000 ||
      !Number.isInteger(length) || length < 1 || length > 60 * 48000) {
    throw new RangeError('Expected a stereo buffer of at most 2,880,000 frames');
  }

  const left = audio.getChannelData(0);
  const right = audio.getChannelData(1);
  const dataSize = length * 4;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const ascii = (offset, text) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  const u16 = (at, value) => view.setUint16(at, value, true);
  const u32 = (at, value) => view.setUint32(at, value, true);

  ascii(0, 'RIFF');
  u32(4, 36 + dataSize);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  u32(16, 16);
  u16(20, 1); // PCM
  u16(22, 2); // Stereo
  u32(24, sampleRate);
  u32(28, sampleRate * 4);
  u16(32, 4);
  u16(34, 16);
  ascii(36, 'data');
  u32(40, dataSize);

  const fade = Math.min(Math.floor(length / 2), Math.round(sampleRate * fadeSeconds));
  const pcm = x => Math.round(Math.max(-32768, Math.min(32767, x * 32768)));
  for (let i = 0; i < length; i++) {
    const gain = fade ? Math.min(1, i / fade, (length - 1 - i) / fade) : 1;
    view.setInt16(44 + i * 4, pcm(left[i] * gain), true);
    view.setInt16(46 + i * 4, pcm(right[i] * gain), true);
  }
  return buffer;
}

// src/audio.js
// Seeded synthesis makes the opening of a mix reproducible when exported.
// Each graph owns its generator. Rendering a clip cannot change live sound.
function createRandom(seed) {
  return (min = 0, max = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return min + (max - min) * seed / 4294967296;
  };
}

const TAU = Math.PI * 2;
const connect = (node, target) => {
  node.connect(target);
  return node;
};

class Synth {
  constructor(context) {
    this.ctx = context;
    this.rand = createRandom(493817);
    this.air = this.stereo(8.7, data => {
      for (let i = 0; i < data.length; i++) data[i] = this.rand(-1, 1);
    });
  }

  gain(value, target) {
    const node = this.ctx.createGain();
    node.gain.value = value;
    return connect(node, target);
  }

  sine(hz, target) {
    const node = this.ctx.createOscillator();
    node.frequency.value = hz;
    connect(node, target);
    node.start();
  }

  mod(param, depth, hz) {
    this.sine(hz, this.gain(depth, param));
  }

  stereo(seconds, write) {
    const rate = 24000;
    const buffer = this.ctx.createBuffer(2, Math.floor(rate * seconds), rate);
    for (let side = 0; side < 2; side++) write(buffer.getChannelData(side), rate, side);
    return buffer;
  }

  loop(buffer, target, speed = 1, offset = 0) {
    const node = this.ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    node.playbackRate.value = speed;
    connect(node, target);
    node.start(0, offset);
  }

  noise(target, type, frequency, resonance, volume, speed) {
    const amp = this.gain(volume, target);
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = resonance;
    connect(filter, amp);
    this.loop(this.air, filter, speed, this.rand(0, 7));
    return { gain: amp.gain, pitch: filter.frequency };
  }

  wind(bus) {
    const breeze = this.noise(bus, 'lowpass', 430, -3, 1.27, 0.82);
    this.mod(breeze.pitch, 150, 0.066);
    this.mod(breeze.pitch, 75, 0.144);
    this.mod(breeze.gain, 0.26, 0.1);

    const gust = this.noise(bus, 'bandpass', 650, 3.2, 0.21, 0.68);
    this.mod(gust.pitch, 116, 0.072);
    this.mod(gust.gain, 0.112, 0.086);
    this.mod(gust.gain, 0.065, 0.173);
    const distant = this.noise(bus, 'lowpass', 126, 0, 0.91, 0.65);
    this.mod(distant.gain, 0.5, 0.106);
  }

  // Droplets use rising resonant tones. Embers add broadband impulses.
  grains(seconds, fire) {
    const random = this.rand;
    return this.stereo(seconds, (samples, rate) => {
      const density = fire ? 27 : 182;
      for (let n = 0; n < seconds * density; n++) {
        const start = Math.floor(random(0, samples.length));
        const decay = random(16, fire ? 155 : 195);
        const pitch = fire ? random(390, 2800) : random(900, 5100);
        const level = fire ? 0.035 + 0.52 * random() ** 5 : 0.016 + 0.118 * random() ** 2;
        const step = TAU * pitch / rate;
        for (let j = 0; j < decay * 8; j++) {
          const wave = Math.sin(step * j * (1 + (fire ? -0.00023 : 0.0006) * j));
          const texture = fire ? wave * 0.45 + random(-1, 1) : wave * 0.63 + random(-0.4, 0.4);
          samples[(start + j) % samples.length] += Math.exp(-j / decay) * level * texture;
        }
      }
    });
  }

  rain(bus) {
    this.noise(bus, 'lowpass', 1850, -2, 0.41, 1.06);
    this.noise(bus, 'highpass', 3800, 0, 0.095, 1);
    this.loop(this.grains(6.32, false), bus);
  }

  ocean(bus) {
    const swell = this.noise(bus, 'lowpass', 760, 0, 1.15, 0.95);
    this.mod(swell.gain, 0.61, 0.105);
    this.mod(swell.pitch, 370, 0.106);
    const foam = this.noise(bus, 'bandpass', 1650, 0.6, 0.28, 0.76);
    this.mod(foam.gain, 0.19, 0.105);
    this.mod(foam.gain, 0.065, 0.18);
    this.mod(foam.pitch, 550, 0.097);
    const surf = this.noise(bus, 'lowpass', 170, 0, 1.02, 0.93);
    this.mod(surf.gain, 0.5, 0.135);
  }

  birds(bus) {
    const random = this.rand;
    const song = this.stereo(25.1, (samples, rate, side) => {
      for (let t = 0.4 + side * 2.75; t < 23; t += random(3.6, 7.7)) {
        const base = random(1550, 2780);
        const length = random(0.085, 0.23);
        const calls = Math.floor(random(2, 6));
        for (let k = 0; k < calls; k++) {
          const offset = Math.floor((t + k * (length + 0.063)) * rate);
          const duration = Math.floor(rate * length * random(0.7, 1));
          const pitch = base * random(0.85, 1.1);
          let phase = 0;
          for (let i = 0; i < duration; i++) {
            const u = i / duration;
            const bend = Math.sin(Math.PI * u) * 520 - u * 320 + Math.sin(u * 25) * 54;
            phase += TAU * (pitch + bend) / rate;
            const voice = Math.sin(phase) + 0.12 * Math.sin(phase * 2);
            samples[offset + i] += voice * 0.102 * Math.sin(Math.PI * u) ** 2;
          }
        }
      }
    });
    this.loop(song, bus);
    this.loop(song, this.gain(0.25, bus), 0.76, 12);
  }

  fire(bus) {
    const ember = this.noise(bus, 'lowpass', 560, -3, 0.84, 0.86);
    this.mod(ember.gain, 0.11, 1.62);
    this.mod(ember.gain, 0.24, 0.53);
    this.noise(bus, 'bandpass', 2000, 0.8, 0.071, 0.93);
    this.loop(this.grains(10.25, true), bus);
  }

  music(bus) {
    const pitches = [110, 164.814, 220, 277.183, 329.628, 493.883, 554.365];
    const weights = [0.114, 0.067, 0.085, 0.058, 0.055, 0.026, 0.023];
    const rates = [0.031, 0.043, 0.061, 0.051, 0.025, 0.041, 0.028];
    const pad = this.gain(0.74, bus);
    pitches.forEach((f, i) => {
      const pan = connect(this.ctx.createStereoPanner(), pad);
      pan.pan.value = i % 2 ? -0.26 : 0.26;
      const voice = this.gain(weights[i], pan);
      this.mod(voice.gain, weights[i] * (i < 3 ? 0.29 : 0.84), rates[i]);
      this.sine(f, voice);
      this.sine(f + 0.29 + i * 0.038, this.gain(0.39, voice));
      this.sine(f * 2, this.gain(0.105, voice));
    });

    const melody = this.stereo(23.2, (samples, rate, side) => {
      const notes = [440, 659.255, 554.365, 329.628, 493.883, 880, 659.255, 440, 554.365, 739.989, 493.883];
      const starts = [0, 1.45, 3.62, 6.5, 8.7, 10.14, 10.87, 13.03, 15.93, 18.82, 20.28];
      notes.forEach((note, n) => {
        const level = n % 2 === side ? 0.088 : 0.056;
        const start = Math.floor((starts[n] + side * 0.016) * rate);
        for (let i = 0; i < rate * 5; i++) {
          const t = i / rate;
          const angle = t * note * TAU;
          const pluck = (1 - Math.exp(-t * 15)) * Math.exp(-t * 1.38);
          const tone = Math.sin(angle) + 0.22 * Math.sin(2.002 * angle) * Math.exp(-t * 3);
          samples[(start + i) % samples.length] += level * pluck * (tone + 0.12 * Math.sin(0.5 * angle));
        }
      });
    });
    this.loop(melody, bus);
    this.loop(melody, this.gain(0.34, bus), 1, 22.48);
    this.loop(melody, this.gain(0.23, bus), 0.5, 10.1);
  }
}

function softLimit(x) {
  const abs = Math.abs(x);
  if (abs <= 0.68) return x;
  return Math.sign(x) * (0.68 + 0.24 * Math.tanh((abs - 0.68) / 0.24));
}

class Soundscape {
  constructor(ctx) {
    this.ctx = ctx;
    const synth = new Synth(ctx);
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 10;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.35;
    this.meter = connect(ctx.createAnalyser(), ctx.destination);
    this.meter.fftSize = 1024;
    this.meter.smoothingTimeConstant = 0.74;
    const ceiling = connect(ctx.createWaveShaper(), this.meter);
    ceiling.curve = Float32Array.from({ length: 8193 }, (_, i) => softLimit(i / 4096 - 1));
    connect(compressor, synth.gain(0.76, ceiling));

    this.output = synth.gain(0, compressor);
    this.layers = [0.59, 0.85, 0.59, 1.64, 0.94, 1.08].map(level => {
      const fader = synth.gain(0, this.output);
      return { fader, bus: synth.gain(level, fader) };
    });
    const [wind, rain, sea, birds, fire, music] = this.layers.map(item => item.bus);
    synth.wind(wind);
    synth.rain(rain);
    synth.ocean(sea);
    synth.birds(birds);
    synth.fire(fire);
    synth.music(music);
  }

  levels(values, fade = 0.2) {
    this.layers.forEach(({ fader }, i) => {
      fader.gain.setTargetAtTime(values[i] / 100, this.ctx.currentTime, fade);
    });
  }

  // Schedule the end fade on the audio clock, even if JS timers are throttled.
  volume(value, seconds = Infinity, fade = 0.055) {
    const gain = this.output.gain;
    const now = this.ctx.currentTime;
    const level = (value / 100) * Math.min(1, seconds / 3);
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(level, now, fade);
    if (Number.isFinite(seconds)) {
      gain.setValueAtTime(level, now + Math.max(0.001, seconds - 3));
      gain.linearRampToValueAtTime(0, now + Math.max(0.002, seconds));
    }
  }
}

async function renderClip(levels, seconds) {
  if (![15, 30, 60].includes(seconds)) throw new RangeError('Unsupported clip duration');
  const rate = 44100;
  const offline = new OfflineAudioContext(2, rate * seconds, rate);
  const engine = new Soundscape(offline);
  engine.levels(levels, 0.02);
  engine.volume(82);
  const audio = await offline.startRendering();
  return new Blob([encodeWav(audio)], { type: 'audio/wav' });
}

// src/playback.js
class Playback {
  constructor(volume, onChange, onEnd) {
    this.timer = new FocusTimer();
    this.volume = volume;
    this.onChange = onChange;
    this.onEnd = onEnd;
    this.playing = false;
    this.request = 0;
  }

  setMix(mix, fade = 0.3) {
    this.mix = mix;
    this.engine?.levels(mix.levels, fade);
  }

  setVolume(volume) {
    this.volume = volume;
    this.schedule();
  }

  schedule() {
    if (!this.playing) return;
    const seconds = this.timer.running ? this.timer.left / 1000 : Infinity;
    this.engine.volume(this.volume, seconds);
  }

  async start() {
    if (this.playing) return true;
    const attempt = ++this.request;
    clearTimeout(this.suspend);
    if (!this.ctx || this.ctx.state === 'closed') {
      const Audio = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Audio();
      this.engine = null;
    }
    // Resume inside the user gesture before doing CPU-intensive synthesis.
    const ready = this.ctx.resume();
    this.engine ??= new Soundscape(this.ctx);
    await ready;
    if (attempt !== this.request) return false;
    this.playing = true;
    this.timer.resume();
    this.engine.levels(this.mix.levels, 0.09);
    this.schedule();
    this.onChange();
    return true;
  }

  pause() {
    this.request++;
    this.playing = false;
    this.timer.pause();
    if (this.engine) {
      this.engine.volume(0, Infinity, 0.045);
      clearTimeout(this.suspend);
      this.suspend = setTimeout(() => {
        if (!this.playing && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      }, 350);
    }
    this.onChange();
  }

  stopTimer() {
    this.timer.clear();
    this.schedule();
    this.onChange();
  }

  tick() {
    if (this.timer.consumeEnd()) {
      this.pause();
      this.onEnd();
    }
  }
}

// src/ui.js
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

function label(element, text) {
  element.setAttribute('aria-label', text);
  element.title = text;
}

function slider(element, value) {
  element.value = value;
  element.style.setProperty('--value', value + '%');
  element.setAttribute('aria-valuetext', value + '%');
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + id);
  svg.append(use);
  return svg;
}

function button(text, onClick, symbol, style = 'primary') {
  const node = element('button', style, text);
  node.type = 'button';
  if (symbol) node.prepend(icon(symbol));
  if (onClick) node.onclick = onClick;
  return node;
}

function group(...items) {
  const row = element('div', 'panel-actions');
  row.append(...items);
  return row;
}

function picture(src) {
  const img = element('img');
  img.src = src;
  img.alt = '';
  return img;
}

function entry(url, name, subtitle, onClick) {
  const node = button('', onClick, null, 'entry');
  const text = element('span', 'txt');
  text.append(element('strong', '', name), element('small', '', subtitle));
  node.append(picture(url), text);
  return node;
}

// src/panels.js
// All listener-supplied names and codes are plain text, never markup.
class Panels {
  constructor(app) {
    this.app = app;
    this.dialog = $('#panel');
    this.body = $('#content');
    this.version = 0;
    $('#close').onclick = () => this.close();
    this.dialog.addEventListener('close', () => {
      if (this.dialog.open) return;
      this.clear();
      this.view = null;
      this.app.refresh();
    });
    this.dialog.onpointerdown = event => {
      const box = this.dialog.getBoundingClientRect();
      this.outside = event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom;
    };
    this.dialog.onclick = event => {
      if (this.outside && event.target === this.dialog) this.close();
    };
  }

  get t() { return this.app.t; }

  clear() {
    this.version++;
    if (this.clip) URL.revokeObjectURL(this.clip);
    this.clip = null;
    this.body.replaceChildren();
  }

  open(key, index) {
    this.clear();
    this.view = key;
    this.dialog.dataset.view = key;
    $('#panelTitle').textContent = key === 'share' ? this.t.shareTitle : this.t[key];
    if (!this.dialog.open) this.dialog.showModal();
    this.dialog.scrollTop = 0;
    this[key](index);
    if (key !== 'save') $('#close').focus({ preventScroll: true });
    this.app.refresh();
  }

  close() { this.dialog.close(); }

  note(text) { this.body.append(element('p', 'note', text)); }

  warn(message) {
    $('.warning')?.remove();
    const msg = element('p', 'warning', message);
    msg.setAttribute('role', 'alert');
    this.body.append(msg);
    msg.scrollIntoView({ block: 'nearest' });
  }

  menu() {
    const actions = { scenes: 'grid', mix: 'tune', saved: 'bookmark', about: 'info', settings: 'wind' };
    for (const [key, symbol] of Object.entries(actions)) {
      const row = button('', () => this.open(key), symbol, 'item');
      row.append(element('span', '', this.t[key]), icon('right'));
      this.body.append(row);
    }
  }

  scenes() {
    const list = element('div', 'dialog-list');
    this.app.photos.forEach((url, i) => {
      const current = i === this.app.mix.scene;
      const row = entry(url, this.t.names[i], this.t.desc[i], () => {
        if (!current) this.app.select(i);
        this.close();
      });
      row.setAttribute('aria-pressed', current);
      if (current) row.append(icon('check'));
      list.append(row);
    });
    this.body.append(list);
  }

  settings() {
    const { app } = this;
    for (const [lang, text] of [['uz', 'O‘zbekcha'], ['en', 'English']]) {
      const row = button('', () => {
        app.setLanguage(lang);
        this.close();
      }, null, 'item');
      row.append(element('span', '', text));
      row.setAttribute('aria-pressed', lang === app.lang);
      if (app.lang === lang) row.append(icon('check'));
      this.body.append(row);
    }
    const system = app.visuals.motion.matches;
    const motion = button('', () => {
      app.effects = !app.effects;
      motion.setAttribute('aria-checked', app.effects);
      app.store.write('effects', app.effects);
      app.refresh();
    }, null, 'item switch');
    motion.disabled = system;
    motion.setAttribute('role', 'switch');
    motion.setAttribute('aria-checked', !system && app.effects);
    motion.append(element('span', '', this.t.motion), element('i'));
    this.body.append(motion);
    this.note(system ? this.t.systemMotion : this.t.motionNote);
  }

  mix() {
    const { app, t } = this;
    const { scene, levels } = app.mix;
    const header = element('div', 'mix-top');
    const play = button('', () => app.toggle(), 'play', 'square');
    play.id = 'miniPlay';
    const reset = button('', () => {
      app.select(scene);
      this.open('mix');
      $('#reset').focus();
    }, 'reset', 'square');
    label(reset, t.reset);
    reset.id = 'reset';
    header.append(picture(app.photos[scene]), element('strong', '', t.names[scene]), reset, play);
    this.body.append(header);

    const save = button(t.save, () => this.open('save'), 'bookmark');
    const share = button(t.share, () => this.open('share'), 'share', 'secondary');
    const wav = button(t.export, () => this.open('export'), 'wave', 'secondary');
    const check = () => {
      save.disabled = share.disabled = wav.disabled = !validMix(app.mix);
    };

    layers.forEach((key, i) => {
      const row = element('div', 'channel');
      const input = element('input');
      const output = element('output');
      input.type = 'range';
      input.min = 0;
      input.max = 100;
      input.id = 'layer-' + key;
      output.setAttribute('for', input.id);
      input.setAttribute('aria-label', t.channels[i]);

      const toggle = button(t.channels[i], () => {
        change(levels[i] ? 0 : app.previous[i] || 50);
      }, key, 'toggle-layer');
      const refresh = () => {
        slider(input, levels[i]);
        toggle.setAttribute('aria-pressed', levels[i] > 0);
        output.textContent = levels[i] + '%';
      };
      const change = value => {
        $('.warning')?.remove();
        if (value) app.previous[i] = value;
        levels[i] = value;
        app.player.setMix(app.mix, 0.055);
        app.syncFragment();
        refresh();
        check();
      };
      input.oninput = () => change(input.valueAsNumber);
      refresh();
      row.append(toggle, input, output);
      this.body.append(row);
    });
    check();
    this.body.append(group(save), group(share, wav));
  }

  inputForm(caption, action, initial, submit, back) {
    const form = element('form', 'save-form');
    const input = element('input');
    input.type = 'text';
    input.required = true;
    input.autocomplete = 'off';
    input.id = 'form-input';
    input.maxLength = initial ? 44 : 2048;
    input.value = initial;
    const prompt = element('label', '', caption);
    prompt.htmlFor = input.id;
    const confirm = button(action);
    confirm.type = 'submit';
    form.onsubmit = event => {
      event.preventDefault();
      submit(input.value.trim());
    };
    form.append(prompt, input, group(button(this.t.back, () => this.open(back), null, 'secondary'), confirm));
    this.body.append(form);
    return input;
  }

  save() {
    const { app, t } = this;
    const initial = t.names[app.mix.scene] + ' ' + (app.records.length + 1);
    this.note(t.local);
    const input = this.inputForm(t.name, t.save, initial, name => {
      if (!name) return this.warn(t.nameError);
      if (app.records.length >= maxMixes) return this.warn(t.limit);
      if (!validMix(app.mix)) return this.warn(t.noLayers);
      app.records.unshift({ name, scene: app.mix.scene, levels: [...app.mix.levels] });
      const ok = app.store.write('mixes', app.records);
      this.close();
      app.notify(ok ? t.savedOk : t.storageErr);
    }, 'mix');
    input.focus();
    input.select();
  }

  saved() {
    const { app, t } = this;
    if (!app.records.length) {
      const empty = element('div', 'empty');
      empty.append(icon('bookmark'), element('p', '', t.empty));
      this.body.append(empty, group(button(t.openMix, () => this.open('mix'), 'tune')));
    } else {
      app.records.forEach(({ scene, levels, name }, index) => {
        const row = element('div', 'saved-row');
        const blend = levels.map((value, i) => value ? t.channels[i] : '').filter(Boolean);
        const open = entry(app.photos[scene], name, t.names[scene] + ' · ' + blend.join(', '), () => {
          app.select(scene, levels);
          this.close();
          if (!app.player.playing) app.toggle();
        });
        const remove = button('', () => this.open('removeMix', index), 'trash', 'square');
        label(remove, t.remove + ' — ' + name);
        row.append(open, remove);
        this.body.append(row);
      });
      this.note(t.local);
    }
    this.body.append(group(button(t.importMix, () => this.open('importMix'), 'key', 'secondary')));
  }

  removeMix(index) {
    const { app, t } = this;
    const confirm = button(t.remove, () => {
      app.records.splice(index, 1);
      const ok = app.store.write('mixes', app.records);
      this.open('saved');
      if (!ok) this.warn(t.storageErr);
    }, 'trash');
    const cancel = button(t.cancel, () => this.open('saved'), null, 'secondary');
    this.body.append(element('p', 'break', app.records[index].name), group(cancel, confirm));
  }

  share() {
    const { t, app } = this;
    const code = encodeMix(app.mix);
    const web = ['http:', 'https:'].includes(location.protocol);
    const input = element('input', 'share-code');
    input.type = 'text';
    input.setAttribute('aria-label', t.code);
    input.readOnly = true;
    input.value = web ? location.origin + location.pathname + '#mix=' + code : code;
    input.onclick = () => input.select();
    const copy = button(t.copy, async () => {
      try {
        await navigator.clipboard.writeText(input.value);
        copy.replaceChildren(icon('check'), t.copied);
      } catch {
        input.focus();
        input.select();
        this.warn(t.manual);
      }
    }, 'copy');
    this.note(web ? t.shareBody : t.offlineShare);
    this.body.append(input, group(button(t.back, () => this.open('mix'), null, 'secondary'), copy));
  }

  importMix() {
    this.inputForm(this.t.code, this.t.open, '', text => {
      const mix = decodeMix(text);
      if (!mix) return this.warn(this.t.invalidCode);
      this.app.select(mix.scene, mix.levels);
      this.close();
      if (!this.app.player.playing) this.app.notify(this.t.imported);
    }, 'saved');
  }

  export() {
    const { t, app } = this;
    const { levels, scene } = app.mix;
    let seconds = 30;
    const back = button(t.back, () => this.open('mix'), null, 'secondary');
    const choices = element('div', 'presets times');
    this.note(t.exportInfo);
    const sampleInfo = element('p', 'note');
    const sync = () => {
      for (const option of choices.children) {
        option.setAttribute('aria-pressed', Number(option.value) === seconds);
      }
      const mb = (44 + 44100 * 4 * seconds) / 1000000;
      sampleInfo.textContent = 'WAV · 44.1 kHz · 16 bit · Stereo · ' + mb.toFixed(1) + ' MB';
    };
    for (const value of [15, 30, 60]) {
      const option = button(value + ' ' + t.seconds, () => {
        seconds = value;
        sync();
      }, null, 'option');
      option.value = value;
      choices.append(option);
    }
    sync();

    const render = button(t.render, async () => {
      const current = this.version;
      render.disabled = true;
      render.textContent = t.rendering;
      for (const choice of choices.children) choice.disabled = true;
      try {
        if (this.renderInFlight) await this.renderInFlight.catch(() => {});
        if (current !== this.version) return;
        this.renderInFlight = renderClip([...levels], seconds);
        const blob = await this.renderInFlight;
        if (current !== this.version || !this.dialog.open) return;
        this.clip = URL.createObjectURL(blob);
        const link = element('a', 'primary download', t.download);
        link.href = this.clip;
        link.download = 'Sado-' + catalog[scene].id + '-' + seconds + 's.wav';
        const audio = element('audio');
        audio.controls = true;
        audio.src = this.clip;
        audio.onplay = () => { if (app.player.playing) app.player.pause(); };
        this.body.replaceChildren(element('p', 'intro', t.ready), audio, sampleInfo, group(back, link));
        link.focus();
      } catch {
        if (current !== this.version) return;
        this.warn(t.exportError);
        render.disabled = false;
        render.textContent = t.render;
        for (const choice of choices.children) choice.disabled = false;
      } finally {
        if (current === this.version) this.renderInFlight = null;
      }
    }, 'wave');
    this.body.append(choices, sampleInfo, group(back, render));
  }

  timer() {
    const { app, t } = this;
    const { player } = app;
    if (player.timer.active) {
      const caption = element('p', 'center');
      caption.id = 'counterCaption';
      const counter = element('div', 'timer-state');
      counter.id = 'counter';
      counter.setAttribute('role', 'timer');
      const cancel = button(t.stop, () => {
        player.stopTimer();
        this.close();
      }, null, 'secondary');
      const pause = button(t.pause, () => app.toggle());
      pause.id = 'hold';
      this.body.append(caption, counter, group(cancel, pause));
      return;
    }

    const form = element('form', 'timer-form');
    form.noValidate = true;
    const input = element('input');
    Object.assign(input, {
      type: 'number', id: 'minutes', required: true, step: 1, min: 1,
      max: 180, value: app.minutes, inputMode: 'numeric'
    });
    const presets = element('div', 'presets');
    const sync = () => {
      $('.warning')?.remove();
      for (const choice of presets.children) {
        choice.setAttribute('aria-pressed', choice.value === input.value);
      }
    };
    for (const n of [10, 25, 45, 60]) {
      const choice = button(n + ' ' + t.min, () => {
        input.value = n;
        sync();
      }, null, 'option');
      choice.value = n;
      presets.append(choice);
    }
    input.oninput = sync;
    sync();
    const prompt = element('label', '', t.minutes + ' (1–180)');
    prompt.htmlFor = 'minutes';
    const start = button(t.start, null, 'clock');
    start.type = 'submit';
    form.append(element('p', '', t.timerText), presets, prompt, input, group(start));
    form.onsubmit = async event => {
      event.preventDefault();
      if (!input.validity.valid) {
        input.focus();
        return this.warn(t.badTime);
      }
      if (!validMix(app.mix)) {
        this.open('mix');
        return this.warn(t.noLayers);
      }
      const current = this.version;
      app.minutes = input.valueAsNumber;
      start.disabled = true;
      const ok = player.playing || await app.toggle();
      start.disabled = false;
      if (!ok || this.version !== current) return;
      player.timer.start(app.minutes);
      player.schedule();
      app.refresh();
      this.close();
    };
    this.body.append(form);
  }

  about() {
    const { t } = this;
    const hero = element('div', 'about-art');
    hero.append(picture(this.app.photos[0]), element('strong', '', 'Sado'));
    this.body.append(hero, element('h3', '', t.aboutTag), element('p', '', t.aboutBody),
      element('p', '', t.aboutTech));
    const author = element('div', 'author');
    author.append(element('strong', '', 'MuhammadSodiq Abdumajidov'),
      element('span', 'note', 'HTML · CSS · JavaScript · Web Audio API'));
    const keys = element('details', 'shortcuts');
    keys.append(element('summary', '', t.shortcuts));
    const shortcuts = [[t.playPause, t.space], [t.switchScene, '←  →'], [t.muteKey, 'M'],
      [t.mix, 'X'], [t.focus, 'F']];
    for (const [description, key] of shortcuts) {
      const row = element('div');
      row.append(element('span', '', description), element('kbd', '', key));
      keys.append(row);
    }
    this.body.append(author, keys);
  }
}

// src/visuals.js
// One animation loop drives both the spectrum and the landscape. No idle frames.
class Visuals {
  constructor(canvas, waves) {
    this.canvas = canvas;
    this.pen = canvas.getContext('2d');
    this.motion = matchMedia('(prefers-reduced-motion: reduce)');
    this.bins = new Uint8Array(512);
    this.bars = [];
    this.particles = Array.from({ length: 170 }, () => ({
      x: Math.random(), y: Math.random(), z: 0.15 + 0.85 * Math.random(),
      phase: Math.random() * 6.28
    }));

    const shape = [3, 4, 5, 9, 7, 12, 8, 17, 28, 14, 25, 9, 18, 7, 12, 24, 36, 20,
      11, 26, 9, 16, 30, 43, 22, 32, 17, 11, 5, 13, 20, 26, 15, 22, 9, 6, 12, 4];
    waves.forEach((wave, side) => {
      shape.forEach((height, i) => {
        const bar = document.createElement('i');
        const alternate = side && i > 1 ? shape[i + (i % 2 ? -1 : 1)] : height;
        bar.style.setProperty('--h', alternate * 1.9 + '%');
        this.bars.push(bar);
        wave.append(bar);
      });
    });

    this.frame = this.frame.bind(this);
    this.last = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => this.update());
    this.motion.addEventListener?.('change', () => this.update());
  }

  resize() {
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * ratio);
    this.canvas.height = Math.round(this.h * ratio);
    this.pen?.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  update(next = {}) {
    Object.assign(this, next);
    cancelAnimationFrame(this.request);
    this.pen?.clearRect(0, 0, this.w, this.h);
    if (this.meter && !this.motion.matches && !document.hidden && !this.covered) {
      this.request = requestAnimationFrame(this.frame);
    } else {
      this.bars.forEach(bar => bar.style.removeProperty('--s'));
    }
  }

  frame(now) {
    this.request = requestAnimationFrame(this.frame);
    if (now - this.last < 37) return;
    this.last = now;
    this.meter.getByteFrequencyData(this.bins);
    this.bars.forEach((bar, i) => {
      // Denser sampling around the low-frequency wind and tonal layers.
      const bin = Math.floor(Math.pow(1.13, i % 38)) + i % 5;
      const power = this.bins[bin] / 255;
      const scale = 0.24 + power * (1.14 + 0.44 * Math.sin(now * 0.006 + i));
      bar.style.setProperty('--s', scale.toFixed(2));
    });
    if (this.pen && this.enabled) this.draw(now / 1000);
  }

  draw(time) {
    const pen = this.pen;
    const { w, h, scene } = this;
    pen.clearRect(0, 0, w, h);
    const count = Math.min(this.particles.length, Math.floor(w * h / 7200) + 28);
    pen.fillStyle = scene === 0 || scene === 4 ? '#ffdf95' : '#e6f4ff';
    pen.strokeStyle = '#e6f4ff';
    for (let i = 0; i < count; i++) {
      const p = this.particles[i];
      const drift = time * p.z;
      const pulse = (Math.sin(p.phase + drift * 2) + 1) / 2;
      const size = 0.5 + p.z * 1.2;
      if (scene === 0) {
        // Fine dust crosses the ridges at different depths.
        const x = ((p.x + drift * 0.052) % 1) * w;
        const y = (0.52 + p.y * 0.37) * h + Math.sin(drift + p.phase) * 9;
        pen.globalAlpha = pulse * 0.52;
        pen.fillRect(x, y, size * 1.8, size * 0.72);
      } else if (scene === 1) {
        const y = ((p.y + drift * 0.53) % 1) * h;
        const x = p.x * (w + 80) - y * 0.08;
        pen.globalAlpha = 0.06 + p.z * 0.14;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(x - size * 0.7, y + size * 7);
        pen.stroke();
      } else if (scene === 2) {
        pen.globalAlpha = pulse ** 5 * 0.55;
        pen.fillRect(p.x * w + 8 * Math.sin(drift), (0.5 + p.y * 0.34) * h, size * 3, 1);
      } else if (scene === 3) {
        pen.globalAlpha = pulse * 0.55;
        const y = ((p.y + drift * 0.055) % 1) * h;
        pen.fillRect(p.x * w + 25 * Math.sin(drift * 0.6), y, size, size);
      } else {
        pen.globalAlpha = pulse * 0.85;
        pen.fillRect(p.x * w, p.y * h * 0.43, size, size);
      }
    }
    pen.globalAlpha = 1;
  }
}

// src/app.js
class Sado {
  constructor() {
    this.store = createStore();
    this.lang = this.store.read('language', 'uz') === 'en' ? 'en' : 'uz';
    this.records = cleanRecords(this.store.read('mixes', []));
    this.effects = this.store.read('effects', true) === true;
    this.photos = $$('.bg').map(image => image.src);
    this.minutes = 25;
    this.mix = preset(0);
    this.previous = [...this.mix.levels];
    this.visuals = new Visuals($('#weather'), $$('.wave'));
    this.panels = new Panels(this);

    const savedVolume = this.store.read('volume', 68);
    const volume = validGain(savedVolume) ? savedVolume : 68;
    this.previousVolume = volume || 68;
    this.player = new Playback(volume, () => this.refresh(), () => this.finished());
    this.player.setMix(this.mix);
    this.setLanguage(this.lang);
    this.bind();
    this.loadShared();
  }

  get t() { return strings[this.lang]; }

  notify(text) {
    if (this.panels.dialog.open) return this.panels.warn(text);
    const toast = $('#toast');
    clearTimeout(this.hideMessage);
    toast.textContent = text;
    toast.classList.add('show');
    this.hideMessage = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  setLanguage(lang) {
    this.lang = lang;
    this.store.write('language', lang);
    document.documentElement.lang = lang;
    $('#lang span').textContent = lang.toUpperCase();
    $$('[data-t]').forEach(node => { node.textContent = this.t[node.dataset.t]; });
    $$('[data-label]').forEach(node => label(node, this.t[node.dataset.label]));
    $('.dock').setAttribute('aria-label', this.t.player);
    $('#mix').setAttribute('aria-label', this.t.mix);
    const film = $('#film');
    film.setAttribute('aria-label', this.t.scenes);
    film.replaceChildren();
    this.photos.forEach((url, index) => {
      const thumb = button('', () => {
        if (index !== this.mix.scene) this.select(index);
      }, null, 'thumb');
      thumb.setAttribute('aria-label', this.t.names[index]);
      const bars = element('div', 'now');
      bars.setAttribute('aria-hidden', 'true');
      bars.append(element('i'), element('i'), element('i'));
      thumb.append(picture(url), bars, element('span', '', this.t.names[index]));
      film.append(thumb);
    });
    this.drawScene();
    this.volumeUI();
    this.refresh();
  }

  drawScene() {
    const { scene } = this.mix;
    const title = $('#title');
    title.textContent = this.t.names[scene].toUpperCase();
    title.classList.toggle('long', title.textContent.length > 5);
    document.title = 'Sado — ' + this.t.names[scene];
    $('#app').dataset.scene = scene;
    $$('.bg').forEach((img, i) => img.classList.toggle('current', i === scene));
    $$('.thumb').forEach((thumb, i) => thumb.setAttribute('aria-pressed', i === scene));
    this.refresh();
  }

  select(index, custom) {
    const old = this.mix.scene;
    this.mix = preset(index);
    if (custom) this.mix.levels = [...custom];
    this.previous = this.mix.levels.map(value => value || 50);
    this.player.setMix(this.mix);
    this.drawScene();
    if (old !== this.mix.scene && !this.visuals.motion.matches) {
      $('#title').animate?.([
        { opacity: 0, transform: 'translateY(12px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], { duration: 440, easing: 'ease-out' });
    }
    this.syncFragment();
  }

  // Consume a shared recipe once. A later edit should not leave a stale link.
  syncFragment() {
    if (!location.hash.startsWith('#mix=')) return;
    try { history.replaceState(null, '', location.href.split('#')[0]); }
    catch { /* Some file viewers do not expose session history. */ }
  }

  loadShared() {
    if (!location.hash.startsWith('#mix=')) return;
    const recipe = decodeMix(location.hash);
    if (!recipe) return this.notify(this.t.invalidCode);
    this.panels.close();
    this.select(recipe.scene, recipe.levels);
    if (!this.player.playing) this.notify(this.t.imported);
  }

  async toggle() {
    if (this.player.playing) {
      this.player.pause();
      return false;
    }
    if (!validMix(this.mix)) {
      if (this.panels.view !== 'mix') this.panels.open('mix');
      this.panels.warn(this.t.noLayers);
      return false;
    }
    try {
      return await this.player.start();
    } catch {
      this.player.pause();
      this.notify(this.t.startError);
      return false;
    }
  }

  volumeUI() {
    const { volume } = this.player;
    slider($('#volume'), volume);
    $('#percent').textContent = volume + '%';
    $('#mute').replaceChildren(icon(volume ? 'speaker' : 'mute'));
    label($('#mute'), volume ? this.t.mute : this.t.unmute);
  }

  volume(value) {
    if (value) this.previousVolume = value;
    this.player.setVolume(value);
    this.volumeUI();
  }

  mute() {
    this.volume(this.player.volume ? 0 : this.previousVolume);
    this.store.write('volume', this.player.volume);
  }

  displayTimer() {
    const { timer } = this.player;
    const text = timer.active ? formatTime(timer.left) : this.t.timer;
    const hint = timer.running ? this.t.active : this.t.paused;
    const timerButton = $('#timer');
    if ($('#timer span').textContent !== text) $('#timer span').textContent = text;
    timerButton.classList.toggle('on', timer.active);
    label(timerButton, timer.active ? hint + ' ' + text : this.t.timer);
    $('#play').classList.toggle('timed', timer.active);
    $('#progress').style.strokeDashoffset = timer.active ? (100 - timer.left * 100 / timer.duration) : 0;
    if ($('#counter')) {
      $('#counter').textContent = text;
      $('#counterCaption').textContent = hint;
      $('#hold').textContent = timer.running ? this.t.pause : this.t.resume;
    }
  }

  finished() {
    if (this.panels.view === 'timer') this.panels.close();
    this.notify(this.t.finished);
  }

  refresh() {
    const { playing, engine } = this.player;
    const symbol = playing ? 'pause' : 'play';
    const accessible = playing ? this.t.pause : this.t.play;
    label($('#play'), accessible);
    $('#play .icon use').setAttribute('href', '#i-' + symbol);
    const mini = $('#miniPlay');
    if (mini) {
      label(mini, accessible);
      mini.replaceChildren(icon(symbol));
    }
    $('#app').classList.toggle('playing', playing);
    const expanded = this.focusMode || !!document.fullscreenElement;
    label($('#full'), expanded ? this.t.exitFull : this.t.full);
    $('#full').replaceChildren(icon(expanded ? 'contract' : 'expand'));
    this.displayTimer();
    this.visuals.update({
      meter: playing ? engine.meter : null,
      enabled: this.effects,
      scene: this.mix.scene,
      covered: this.panels.dialog.open && this.panels.view !== 'mix'
    });
  }

  async fullscreen() {
    if (this.focusMode) {
      this.focusMode = false;
      $('#app').classList.remove('focus');
      this.refresh();
      return;
    }
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      return;
    }
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      this.focusMode = true;
      $('#app').classList.add('focus');
      this.refresh();
      this.notify(this.t.focusTip);
    }
  }

  bind() {
    $$('[data-open]').forEach(b => {
      b.onclick = () => this.panels.open(b.dataset.open);
    });
    $('#play').onclick = () => this.toggle();
    $('#prev').onclick = () => this.select(this.mix.scene - 1);
    $('#next').onclick = () => this.select(this.mix.scene + 1);
    $('#mute').onclick = () => this.mute();
    $('#volume').oninput = event => this.volume(event.target.valueAsNumber);
    $('#volume').onchange = () => this.store.write('volume', this.player.volume);
    $('#full').onclick = () => this.fullscreen();
    document.addEventListener('fullscreenchange', () => this.refresh());
    document.addEventListener('visibilitychange', () => {
      this.player.tick();
      this.refresh();
    });
    window.addEventListener('hashchange', () => this.loadShared());
    setInterval(() => {
      if (!this.player.timer.running) return;
      this.player.tick();
      this.displayTimer();
    }, 400);
    document.addEventListener('keydown', event => this.shortcut(event));

    let swipe;
    const root = $('#app');
    root.onpointerdown = event => {
      if (event.isPrimary && event.pointerType === 'touch' && !this.focusMode &&
          !event.target.closest('button,input')) swipe = [event.clientX, event.clientY];
    };
    root.onpointercancel = () => { swipe = null; };
    root.onpointerup = event => {
      if (!swipe) return;
      const dx = event.clientX - swipe[0];
      const dy = event.clientY - swipe[1];
      swipe = null;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.8) {
        this.select(this.mix.scene + (dx < 0 ? 1 : -1));
      }
    };
    root.addEventListener('click', event => {
      if (this.focusMode && !event.target.closest('button')) this.fullscreen();
    });
  }

  shortcut(event) {
    if (event.ctrlKey || event.altKey || event.metaKey || event.repeat ||
        this.panels.dialog.open || event.target.matches('input,textarea,select,[contenteditable]')) return;
    const key = event.key.toLowerCase();
    if (key === 'escape' && this.focusMode) return this.fullscreen();
    if (key === ' ' && !event.target.closest('button')) {
      event.preventDefault();
      this.toggle();
    }
    if (key === 'arrowleft' || key === 'arrowright') {
      event.preventDefault();
      this.select(this.mix.scene + (key === 'arrowright' ? 1 : -1));
    }
    if (key === 'm') this.mute();
    if (key === 'f') this.fullscreen();
    if (key === 'x') this.panels.open('mix');
  }
}

new Sado();
}
