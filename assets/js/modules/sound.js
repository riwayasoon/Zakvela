/* ── SOUND ENGINE: WATER ── */
export const zvSound = (() => {
  let ctx = null;
  let bubbleNodes = null;

  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function makeNoiseBuffer(c, seconds) {
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function startWaterLoop() {
    const c = getCtx();
    if (!c || bubbleNodes) return;

    const noiseBuf = makeNoiseBuffer(c, 2);
    const noise = c.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;

    const bandpass = c.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 900;
    bandpass.Q.value = 0.7;

    const gain = c.createGain();
    gain.gain.value = 0;

    const lfo = c.createOscillator();
    lfo.frequency.value = 0.35;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 350;
    lfo.connect(lfoGain);
    lfoGain.connect(bandpass.frequency);

    noise.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(c.destination);

    noise.start();
    lfo.start();
    gain.gain.linearRampToValueAtTime(0.05, c.currentTime + 0.6);

    const bubbleTimer = setInterval(() => {
      if (!bubbleNodes) return;
      const t = c.currentTime;
      const osc = c.createOscillator();
      const og = c.createGain();
      osc.type = 'sine';
      const freq = 220 + Math.random() * 480;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.8, t + 0.09);
      og.gain.setValueAtTime(0, t);
      og.gain.linearRampToValueAtTime(0.04, t + 0.015);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(og);
      og.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    }, 260);

    bubbleNodes = { noise, bandpass, gain, lfo, lfoGain, bubbleTimer };
  }

  function stopWaterLoop() {
    if (!bubbleNodes || !ctx) return;
    const t = ctx.currentTime;
    bubbleNodes.gain.gain.cancelScheduledValues(t);
    bubbleNodes.gain.gain.linearRampToValueAtTime(0, t + 0.35);
    clearInterval(bubbleNodes.bubbleTimer);
    const nodes = bubbleNodes;
    bubbleNodes = null;
    setTimeout(() => {
      try { nodes.noise.stop(); } catch {}
      try { nodes.lfo.stop(); } catch {}
    }, 400);
  }

  function playWaveCrash() {
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime;

    const noiseBuf = makeNoiseBuffer(c, 1.2);
    const noise = c.createBufferSource();
    noise.buffer = noiseBuf;

    const lowpass = c.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(2400, t);
    lowpass.frequency.exponentialRampToValueAtTime(220, t + 0.8);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.5, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);

    noise.connect(lowpass);
    lowpass.connect(gain);
    gain.connect(c.destination);
    noise.start(t);
    noise.stop(t + 1.0);

    const thump = c.createOscillator();
    const thumpGain = c.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(140, t);
    thump.frequency.exponentialRampToValueAtTime(45, t + 0.3);
    thumpGain.gain.setValueAtTime(0.35, t);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    thump.connect(thumpGain);
    thumpGain.connect(c.destination);
    thump.start(t);
    thump.stop(t + 0.4);
  }

  return { startWaterLoop, stopWaterLoop, playWaveCrash };
})();
