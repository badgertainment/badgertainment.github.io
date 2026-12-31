'use strict';

const CUES = [
  ['A33F', 'A33_Cafe_Far.ogg', 48, 2],
  ['A33M', 'A33_Cafe_Middle.ogg', 48, 2],
  ['A33N', 'A33_Cafe_Near.ogg', 48, 2],
  ['E33a', 'E33a_Cup_and_Saucer.ogg', .27175, 1],
  ['E33b', 'E33b_Cup_and_Saucer.ogg', .324, 1]
];
const SEATS = [[95, 40, 15], [60, 75, 40], [30, 85, 95]];
const SECONDS = CUES[0][2];

class CafePlayer {
  constructor({ createContext, loadBytes, update, notify }) {
    this.createContext = createContext;
    this.loadBytes = loadBytes;
    this.update = update;
    this.notify = notify;
    this.state = 'idle';
    this.master = 50;
    this.levels = [...SEATS[1]];
    this.muted = [false, false, false];
    this.offset = 0;
    this.pending = 0;
    this.spotSerial = 0;
    this.cache = new Map();
    this.spot = null;
    this.effect = null;
    this.group = null;
    this.context = null;
  }

  async enableAudio() {
    // Called only by the Play and Take buttons. No sound or audio loading on page open.
    if (!this.context || this.context.state === 'closed') {
      this.context = this.createContext();
      this.cache.clear();
      this.bus = this.context.createGain();
      this.bus.gain.value = this.master * .006;
      this.bus.connect(this.context.destination);
    }
    if (this.context.state !== 'running') await this.context.resume();
    if (this.context.state !== 'running') throw Error('Audio was paused by the browser.');
  }

  cue(index) {
    if (!this.cache.has(index)) {
      const [, name, seconds, channels] = CUES[index];
      const loading = this.loadBytes('audio/' + name)
        .then(bytes => this.context.decodeAudioData(bytes))
        .then(buffer => {
          if (buffer.numberOfChannels !== channels || Math.abs(buffer.duration - seconds) > .003) {
            throw Error('This browser could not decode all the audio frames.');
          }
          return buffer;
        }).catch(error => {
          this.cache.delete(index);
          throw error;
        });
      this.cache.set(index, loading);
    }
    return this.cache.get(index);
  }

  position() {
    if (this.state !== 'playing' || !this.group) return this.offset;
    const time = Math.max(0, this.context.currentTime - this.group.when);
    return (time + this.offset) % SECONDS;
  }

  changeLevel(i, value) {
    this.levels[i] = Math.min(100, Math.max(0, value));
    this.muted[i] = false;
    this.applyMix();
  }

  mute(i) {
    this.muted[i] = !this.muted[i];
    this.applyMix();
  }

  seat(i) {
    this.levels = [...SEATS[i]];
    this.muted.fill(false);
    this.applyMix();
  }

  volume(value) {
    this.master = Math.min(100, Math.max(0, value));
    if (this.bus) this.bus.gain.setTargetAtTime(this.master * .006, this.context.currentTime, .018);
    this.update();
  }

  level(i) { return this.muted[i] ? 0 : this.levels[i] / 100; }

  applyMix() {
    if (this.group) {
      const now = this.context.currentTime;
      this.group.layers.forEach(({ gain }, i) => gain.gain.setTargetAtTime(this.level(i), now, .035));
    }
    this.update();
  }

  async play() {
    if (this.state === 'playing' || this.state === 'loading') return;
    const request = ++this.pending;
    const previous = this.state;
    this.state = 'loading';
    this.notify('Loading the three layers…');
    this.update();
    try {
      await this.enableAudio();
      if (request !== this.pending) return;
      const buffers = await Promise.all([this.cue(0), this.cue(1), this.cue(2)]);
      if (request !== this.pending) return;
      // All stems share the same sample clock, start offset and exact loop bounds.
      if (buffers.some(b => b.length !== buffers[0].length || b.sampleRate !== buffers[0].sampleRate)) {
        throw Error('The loop lengths do not match.');
      }
      const ctx = this.context;
      const envelope = ctx.createGain();
      envelope.connect(this.bus);
      const layers = buffers.map((buffer, index) => {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = 0;
        source.loopEnd = SECONDS;
        gain.gain.value = this.level(index);
        source.connect(gain);
        gain.connect(envelope);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        return { source, gain };
      });
      const when = ctx.currentTime + .055;
      this.group = { when, layers, envelope };
      envelope.gain.setValueAtTime(0, when);
      envelope.gain.linearRampToValueAtTime(1, when + .035);
      for (const layer of layers) layer.source.start(when, this.offset);
      this.state = 'playing';
      this.notify('');
    } catch (error) {
      if (request !== this.pending) return;
      this.endGroup(true);
      this.state = previous;
      this.notify('Audio could not start. Try another current browser or download the five OGG files below.', true);
    }
    this.update();
  }

  endGroup(instant) {
    const g = this.group;
    if (!g) return;
    this.group = null;
    const now = this.context.currentTime;
    const end = instant ? now : now + .025;
    g.envelope.gain.cancelScheduledValues(now);
    g.envelope.gain.setValueAtTime(instant ? 0 : g.envelope.gain.value, now);
    g.envelope.gain.linearRampToValueAtTime(0, end);
    for (const layer of g.layers) {
      try { layer.source.stop(end); } catch { layer.source.disconnect(); }
    }
  }

  silenceSpot() {
    this.spotSerial++;
    if (this.effect) {
      this.effect.stop();
      this.effect = null;
    }
    this.spot = null;
  }

  stop(reset = true, instant = false) {
    this.pending++;
    const old = this.state;
    this.offset = reset ? 0 : this.position();
    this.endGroup(instant);
    this.silenceSpot();
    this.state = reset || old === 'idle' ? 'idle' : 'paused';
    this.notify('');
    this.update();
  }

  async trigger(i) {
    if (i !== 0 && i !== 1) return;
    this.silenceSpot();
    const request = this.spotSerial;
    this.spot = i;
    this.notify('');
    this.update();
    try {
      await this.enableAudio();
      if (request !== this.spotSerial) return;
      const buffer = await this.cue(i + 3);
      if (request !== this.spotSerial) return;
      const node = this.context.createBufferSource();
      const gain = this.context.createGain();
      node.buffer = buffer;
      node.loop = false;
      gain.gain.value = .56;
      node.connect(gain);
      gain.connect(this.bus);
      node.onended = () => {
        node.disconnect();
        gain.disconnect();
        if (request !== this.spotSerial) return;
        this.spot = null;
        this.effect = null;
        this.update();
      };
      this.effect = node;
      node.start(this.context.currentTime + .008);
    } catch (error) {
      if (request !== this.spotSerial) return;
      this.effect = null;
      this.spot = null;
      this.notify('This take could not play. Try again or download the original files below.', true);
      this.update();
    }
  }
}

function mountCafe() {
  const one = id => document.getElementById(id);
  const play = one('play'), stop = one('stop'), volume = one('master'), msg = one('notice');
  const inputs = [...document.querySelectorAll('[data-layer]')];
  const mute = [...document.querySelectorAll('[data-mute]')];
  const seats = [...document.querySelectorAll('[data-seat]')];
  const takes = [...document.querySelectorAll('[data-take]')];
  const scene = new CafePlayer({
    createContext: () => {
      const Context = window.AudioContext || window.webkitAudioContext;
      return new Context({ latencyHint: 'interactive' });
    },
    loadBytes: async src => {
      const result = await fetch(src, { credentials: 'omit' });
      if (!result.ok) throw Error('Could not open a cue.');
      return result.arrayBuffer();
    },
    update: draw,
    notify: (message, error = false) => {
      msg.textContent = message;
      msg.hidden = !message;
      msg.classList.toggle('error', error);
    }
  });
  let timer = 0;
  function tick() {
    const t = scene.position();
    one('time').textContent = '0:' + Math.floor(t).toString().padStart(2, '0');
    one('elapsed').style.width = (100 * t / SECONDS).toFixed(2) + '%';
  }
  function draw() {
    document.body.dataset.state = scene.state;
    const isPlaying = scene.state === 'playing', loading = scene.state === 'loading';
    const text = isPlaying ? 'Pause' : loading ? 'Cancel' : scene.state === 'paused' ? 'Resume' : 'Play scene';
    one('playLabel').textContent = text;
    play.setAttribute('aria-label', text);
    stop.disabled = scene.state === 'idle' && scene.spot === null;
    volume.value = scene.master;
    volume.style.setProperty('--level', scene.master + '%');
    volume.setAttribute('aria-valuetext', scene.master + '%');
    one('volumeLabel').textContent = scene.master + '%';
    const activePreset = SEATS.findIndex(levels => levels.every((v,i) => scene.levels[i] === v && !scene.muted[i]));
    seats.forEach((el,i) => el.setAttribute('aria-pressed',String(activePreset === i)));
    inputs.forEach((el,i) => {
      const v = scene.levels[i];
      el.value = v;
      el.style.setProperty('--level', v + '%');
      el.setAttribute('aria-valuetext', (scene.muted[i] ? 'Muted, ' : '') + v + '%');
      one('v' + i).textContent = scene.muted[i] ? 'Off' : v + '%';
      mute[i].setAttribute('aria-pressed', String(scene.muted[i]));
      mute[i].title = (scene.muted[i] ? 'Unmute ' : 'Mute ') + mute[i].dataset.name;
      one('strip' + i).classList.toggle('muted',scene.muted[i]);
    });
    takes.forEach((button,i) => button.classList.toggle('active',scene.spot === i));
    tick();
    if (isPlaying && !timer) timer = window.setInterval(tick,100);
    if (!isPlaying && timer) { window.clearInterval(timer); timer = 0; }
  }
  play.addEventListener('click', () => {
    if (scene.state === 'playing') scene.stop(false);
    else if (scene.state === 'loading') scene.stop();
    else scene.play();
  });
  stop.addEventListener('click', () => scene.stop());
  inputs.forEach((el,i) => el.addEventListener('input', () => scene.changeLevel(i,Number(el.value))));
  mute.forEach((el,i) => el.addEventListener('click', () => scene.mute(i)));
  seats.forEach((el,i) => el.addEventListener('click', () => scene.seat(i)));
  takes.forEach((el,i) => el.addEventListener('click', () => scene.trigger(i)));
  volume.addEventListener('input', () => scene.volume(Number(volume.value)));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (scene.group || scene.spot !== null || scene.state === 'loading')) scene.stop(false, true);
  });
  window.addEventListener('pagehide', () => scene.stop(true, true));
  draw();
}

if (typeof document !== 'undefined') mountCafe();
