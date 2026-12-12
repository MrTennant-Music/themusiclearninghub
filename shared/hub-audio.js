(function () {
  const MLH = window.MLH || {};
  const NATURAL_PIANO_RELEASE_SECONDS = 0.45;
  const NATURAL_PLAYBACK_TAIL_MS = 650;
  const naturalPlaybackTailMs = () => NATURAL_PLAYBACK_TAIL_MS;
  const pianoBuffersByContext = new WeakMap();
  const metronomeBuffersByContext = new WeakMap();
  const preparedContexts = new WeakSet();
  let pianoMapPromise = null;
  const METRONOME_SAMPLE_URLS = {
    accented: "./audio/Metronome%20-%201st%20beat.ogg",
    regular: "./audio/Metronome%20-%202nd%20beat.ogg",
  };
  const metronomeSampleData = Object.fromEntries(Object.entries(METRONOME_SAMPLE_URLS).map(([key, url]) => [key, fetch(url).then((response) => {
    if (!response.ok) throw new Error(`Could not load ${url}`);
    return response.arrayBuffer();
  }).catch(() => null)]));

  function ensurePianoMap() {
    if (window.MLH_PIANO_SAMPLE_MAP) return Promise.resolve(window.MLH_PIANO_SAMPLE_MAP);
    if (pianoMapPromise) return pianoMapPromise;
    pianoMapPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "./audio/piano/salamander-browser-map.js";
      script.onload = () => resolve(window.MLH_PIANO_SAMPLE_MAP);
      script.onerror = reject;
      document.head.appendChild(script);
    });
    return pianoMapPromise;
  }

  function midiFromFrequency(frequency) {
    return Math.max(21, Math.min(108, Math.round(69 + 12 * Math.log2(frequency / 440))));
  }

  function pianoLayerForFrequency(frequency, velocity = 96) {
    const midi = midiFromFrequency(frequency);
    const layers = window.MLH_PIANO_SAMPLE_MAP?.notes?.[String(midi)] || [];
    return layers.find((layer) => velocity >= layer.loVel && velocity <= layer.hiVel) || layers[layers.length - 1] || null;
  }

  function pianoBufferCache(context) {
    if (!pianoBuffersByContext.has(context)) pianoBuffersByContext.set(context, new Map());
    return pianoBuffersByContext.get(context);
  }

  async function loadPianoLayer(context, layer) {
    if (!layer) return null;
    const cache = pianoBufferCache(context);
    if (cache.has(layer.sample)) return cache.get(layer.sample);
    const request = fetch(`./audio/piano/${encodeURIComponent(layer.sample)}`)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load ${layer.sample}`);
        return response.arrayBuffer();
      })
      .then((data) => context.decodeAudioData(data));
    cache.set(layer.sample, request);
    try {
      const buffer = await request;
      cache.set(layer.sample, buffer);
      return buffer;
    } catch (error) {
      cache.delete(layer.sample);
      throw error;
    }
  }

  async function prepareAudioPlayback(context, { piano = [], metronome = false } = {}) {
    if (!context || context.state === "closed") return false;
    // Resume within the Play gesture, then load every required sound before
    // callers choose their start time or start score-following timers.
    const resumed = context.resume().then(() => true).catch(() => false);
    const samples = ensurePianoMap().then(() => {
      const layers = new Map();
      piano.forEach((note) => {
        const frequency = typeof note === "number" ? note : note?.frequency;
        if (!Number.isFinite(frequency) || frequency <= 0) return;
        const layer = pianoLayerForFrequency(frequency, note?.velocity ?? 96);
        if (layer) layers.set(layer.sample, layer);
      });
      return Promise.allSettled([...layers.values()].map((layer) => loadPianoLayer(context, layer)));
    }).catch(() => {});
    const clicks = metronome
      ? Promise.allSettled([metronomeBuffer(context, true), metronomeBuffer(context, false)])
      : Promise.resolve();
    const [ready] = await Promise.all([resumed, samples, clicks]);
    if (!ready || context.state !== "running") return false;
    preparedContexts.add(context);
    return true;
  }

  function synthesisedPiano(context, destination, frequency, start, duration, volume) {
    [
      { ratio: 1, gain: 1, type: "triangle" },
      { ratio: 2, gain: 0.28, type: "sine" },
      { ratio: 3, gain: 0.11, type: "sine" },
    ].forEach((partial) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = partial.type;
      oscillator.frequency.setValueAtTime(frequency * partial.ratio, start);
      const peak = Math.max(0.0002, volume * partial.gain);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak * 0.32), start + Math.min(0.28, duration * 0.42));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration + NATURAL_PIANO_RELEASE_SECONDS);
      oscillator.connect(gain);
      gain.connect(destination);
      oscillator.start(start);
      oscillator.stop(start + duration + NATURAL_PIANO_RELEASE_SECONDS + 0.05);
    });
  }

  function playPianoFrequency(context, destination, frequency, start, duration, volume = 0.08, velocity = 96) {
    if (context && destination === context.destination) destination = MLH.audioOutput?.(context) || destination;
    if (!context || !destination || !Number.isFinite(frequency) || !Number.isFinite(start) || !Number.isFinite(duration)) return;
    const layer = pianoLayerForFrequency(frequency, velocity);
    const cached = layer ? pianoBufferCache(context).get(layer.sample) : null;
    if (!cached || typeof cached.duration !== "number") {
      if (preparedContexts.has(context)) {
        // If a sample was unavailable, keep the note on time with the fallback.
        synthesisedPiano(context, destination, frequency, start, duration, volume);
        return;
      }
      ensurePianoMap()
        .then(() => {
          const loadedLayer = pianoLayerForFrequency(frequency, velocity);
          return loadPianoLayer(context, loadedLayer).then((buffer) => ({ buffer, layer: loadedLayer }));
        })
        .then(({ buffer, layer: loadedLayer }) => {
          if (!buffer || context.state === "closed") return;
          const actualStart = Math.max(start, context.currentTime + 0.005);
          const source = context.createBufferSource();
          const gain = context.createGain();
          source.buffer = buffer;
          source.playbackRate.setValueAtTime(loadedLayer.rate || 1, actualStart);
          const peak = Math.max(0.0002, Math.min(0.55, volume * 4 * (loadedLayer.gain || 1)));
          gain.gain.setValueAtTime(0.0001, actualStart);
          gain.gain.exponentialRampToValueAtTime(peak, actualStart + 0.012);
          gain.gain.setValueAtTime(peak * 0.94, actualStart + Math.max(0.04, duration));
          gain.gain.exponentialRampToValueAtTime(0.0001, actualStart + duration + NATURAL_PIANO_RELEASE_SECONDS);
          source.connect(gain);
          gain.connect(destination);
          source.start(actualStart);
          source.stop(actualStart + duration + NATURAL_PIANO_RELEASE_SECONDS + 0.05);
        })
        .catch(() => {
          if (context.state !== "closed") synthesisedPiano(context, destination, frequency, Math.max(start, context.currentTime + 0.005), duration, volume);
        });
      return;
    }
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = cached;
    source.playbackRate.setValueAtTime(layer.rate || 1, start);
    const peak = Math.max(0.0002, Math.min(0.55, volume * 4 * (layer.gain || 1)));
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
    gain.gain.setValueAtTime(peak * 0.94, start + Math.max(0.04, duration));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration + NATURAL_PIANO_RELEASE_SECONDS);
    source.connect(gain);
    gain.connect(destination);
    source.start(start);
    source.stop(start + duration + NATURAL_PIANO_RELEASE_SECONDS + 0.05);
  }

  // The map is small and contains no audio. Loading it early means the first
  // press of Play can immediately request only the samples that are needed.
  ensurePianoMap().catch(() => {});

  let feedbackContext = null;
  let feedbackResume = null;
  async function prepareFeedbackSound() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      if (!feedbackContext || feedbackContext.state === "closed") {
        feedbackContext = new AudioContextClass({ latencyHint: "interactive" });
        feedbackResume = null;
      }
      const context = feedbackContext;
      if (context.state !== "running") {
        if (!feedbackResume) feedbackResume = context.resume().finally(() => { feedbackResume = null; });
        await feedbackResume;
      }
      return context;
    } catch { return null; }
  }

  // Prepare during the press, without submitting until the completed click.
  document.addEventListener?.("pointerdown", event => {
    const button = event.target.closest?.("button");
    if (button && !button.disabled && (button.classList.contains("hub-confirm-button") || /^(confirm|submit|check(?: answer)?)$/i.test(button.textContent.trim()))) {
      prepareFeedbackSound();
    }
  }, { capture: true, passive: true });
  function stopFeedbackSound() {
    const context = feedbackContext;
    feedbackContext = null;
    feedbackResume = null;
    if (context && context.state !== "closed") (globalThis.MLH?.closeAudioContext?.(context) || context.close()).catch(() => {});
  }
  window.addEventListener?.("pagehide", stopFeedbackSound);

  async function playFeedbackSound(correct, celebration = false, medal = null, options = {}) {
    const context = await prepareFeedbackSound();
    if (!context || context.state === "closed") return;
    const master = context.createGain();
    master.gain.value = 0.18;
    master.connect((globalThis.MLH?.audioOutput?.(context) || context.destination));
    const now = context.currentTime + 0.005;
    const maxDurationMs = Number(options.maxDurationMs);
    if (Number.isFinite(maxDurationMs) && maxDurationMs > 0) {
      const duration = maxDurationMs / 1000;
      master.gain.setValueAtTime(0.18, now + Math.max(0, duration - 0.16));
      master.gain.linearRampToValueAtTime(0, now + duration);
    }


    function tone(freq, start, duration, type = "triangle", volume = 0.12) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    }

    function trumpet(freq, start, duration, volume = 0.1) {
      tone(freq, start, duration, "sawtooth", volume);
      tone(freq * 1.002, start, duration * 0.96, "square", volume * 0.32);
      tone(freq * 2, start, duration * 0.75, "triangle", volume * 0.16);
    }

    function medalPhrase(root, chord, start, beats = 4) {
      const beat = 0.6;
      const triplet = 0.13;
      const finalDuration = beats === 2 ? 0.72 : 1.95;
      chord.forEach((freq) => trumpet(freq, start, beats * beat, 0.045));
      trumpet(root, start, triplet, 0.11);
      trumpet(root, start + triplet, triplet, 0.11);
      trumpet(root, start + triplet * 2, triplet, 0.11);
      trumpet(root, start + 0.42, finalDuration, 0.13);
    }

    if (!correct) {
      tone(180, now, 0.55, "sawtooth", 0.075);
    } else if (celebration) {
      if (medal === "bronze") medalPhrase(659.25, [329.63, 415.3, 493.88], now);
      if (medal === "silver") medalPhrase(739.99, [369.99, 466.16, 554.37], now);
      if (medal === "gold") medalPhrase(830.61, [415.3, 523.25, 622.25], now);
      if (medal === "platinum") {
        medalPhrase(739.99, [369.99, 466.16, 554.37], now, 2);
        medalPhrase(830.61, [415.3, 523.25, 622.25], now + 0.82, 2);
        medalPhrase(932.33, [466.16, 587.33, 698.46], now + 1.64, 4);
      }
    } else {
      tone(740, now, 0.16, "triangle", 0.08);
      tone(988, now + 0.12, 0.34, "triangle", 0.1);
    }

    window.setTimeout(() => {
      try { master.disconnect(); } catch {}
    }, Math.min(Number.isFinite(maxDurationMs) && maxDurationMs > 0 ? maxDurationMs : Infinity, medal === "platinum" ? 9000 : celebration ? 3500 : 900));
  }

  function getStreakMedal(streak) {
    const medals = {
      platinum: {
        tier: "diamond",
        icon: "./ui-icons/diamond.svg",
        bg: "bg-cyan-400/25",
        text: "text-cyan-500",
        sound: "platinum",
      },
      gold: {
        tier: "gold",
        icon: "./ui-icons/gold.svg",
        bg: "bg-yellow-400/25",
        text: "text-yellow-500",
        sound: "gold",
      },
      silver: {
        tier: "silver",
        icon: "./ui-icons/silver.svg",
        bg: "bg-slate-300/30",
        text: "text-slate-500",
        sound: "silver",
      },
      bronze: {
        tier: "bronze",
        icon: "./ui-icons/bronze.svg",
        bg: "bg-amber-700/20",
        text: "text-amber-700",
        sound: "bronze",
      },
    };

    if (streak >= 30) return medals.platinum;
    if (streak >= 20) return medals.gold;
    if (streak >= 15) return medals.silver;
    if (streak >= 10) return medals.bronze;
    return null;
  }

  function metronomeBuffer(context, accented) {
    if (!metronomeBuffersByContext.has(context)) metronomeBuffersByContext.set(context, new Map());
    const cache = metronomeBuffersByContext.get(context);
    const key = accented ? "accented" : "regular";
    if (cache.has(key)) return cache.get(key);
    const request = metronomeSampleData[key]
      .then((data) => {
        if (!data) throw new Error(`Could not load the ${key} metronome sample`);
        return context.decodeAudioData(data.slice(0));
      })
      .then((buffer) => { cache.set(key, buffer); return buffer; })
      .catch((error) => { cache.delete(key); throw error; });
    cache.set(key, request);
    return request;
  }

  function scheduleMetronomeSample(context, destination, start, buffer) {
    if (!buffer || context.state === "closed") return;
    const actualStart = Math.max(start, context.currentTime + 0.005);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(destination);
    source.start(actualStart);
    source.stop(actualStart + buffer.duration);
  }

  function playMetronomeClick(context, destination, start, accented = false) {
    if (context && destination === context.destination) destination = MLH.audioOutput?.(context) || destination;
    if (!context || !destination || !Number.isFinite(start)) return;
    const key = accented ? "accented" : "regular";
    const readyBuffer = metronomeBuffersByContext.get(context)?.get(key);
    if (preparedContexts.has(context) && (!readyBuffer || typeof readyBuffer.duration !== "number")) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.setValueAtTime(accented ? 1500 : 1000, start);
      gain.gain.setValueAtTime(0.16, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.045);
      oscillator.connect(gain);
      gain.connect(destination);
      oscillator.start(start);
      oscillator.stop(start + 0.05);
      return;
    }
    const cached = metronomeBuffer(context, accented);
    if (cached && typeof cached.duration === "number") {
      scheduleMetronomeSample(context, destination, start, cached);
      return;
    }
    Promise.resolve(cached)
      .then((buffer) => scheduleMetronomeSample(context, destination, start, buffer))
      .catch(() => {});
  }

  function metronomePulseOffsets(timeSignature) {
    const signatureParts = String(timeSignature?.id ?? "").split("/");
    const numerator = Number(timeSignature?.top ?? signatureParts[0]);
    const denominator = Number(timeSignature?.bottom ?? signatureParts[1]);
    if (denominator === 8 && numerator >= 6 && numerator % 3 === 0) {
      return Array.from({ length: numerator / 3 }, (_, index) => index * 1.5);
    }
    const beats = Math.max(1, Math.round(Number(timeSignature?.beats ?? numerator ?? 4)));
    return Array.from({ length: beats }, (_, index) => index);
  }

  // A few listening questions use part of a library recording. Keep the
  // bounds on the question so other activities can use the whole file.
  const excerptStarts = new WeakMap();
  MLH.playAudioExcerpt = function (audio) {
    const startExcerpt = excerptStarts.get(audio);
    return startExcerpt ? startExcerpt() : audio.play();
  };

  MLH.bindAudioExcerpt = function (audio, clip, onEnd) {
    const start = clip?.startSeconds ?? 0;
    const end = clip?.endSeconds;
    if (!(Number.isFinite(start) && Number.isFinite(end) && end > start && start >= 0)) return;
    const fadeIn = clip.fadeIn || 0, fadeOut = clip.fadeOut || 0;
    let timer, originalVolume, request, objectUrl, controller;
    function clear() {
      clearTimeout(timer);
      if (originalVolume != null) {
        audio.volume = originalVolume;
        originalVolume = null;
      }
    }
    function position() {
      if (audio.currentTime < start || audio.currentTime >= end || audio.ended) audio.currentTime = start;
    }
    async function playFromStart() {
      // Without byte ranges Chrome silently seeks to zero. Buffer only the
      // offset clips that need it, and reuse the same source on replay.
      if (!objectUrl && !(audio.seekable.length && audio.seekable.end(0) >= start)) {
        if (!request) {
          controller = new AbortController();
          request = fetch(audio.currentSrc || audio.src, { signal: controller.signal })
            .then(response => {
              if (!response.ok) throw new Error("The excerpt could not be loaded.");
              return response.blob();
            })
            .then(blob => {
              if (controller.signal.aborted) return;
              objectUrl = URL.createObjectURL(blob);
              audio.src = objectUrl;
            })
            .finally(() => { request = null; });
        }
        await request;
        if (controller.signal.aborted) return;
      }
      position();
      await audio.play();
    }
    function update() {
      clearTimeout(timer);
      if (audio.paused || audio.seeking || audio.ended) return;
      const time = audio.currentTime;
      const left = end - time;
      if (left <= 0) {
        audio.pause();
        clear();
        audio.currentTime = start;
        onEnd?.();
        return;
      }
      const gain = Math.max(0, Math.min(1, fadeIn ? (time - start) / fadeIn : 1, fadeOut ? left / fadeOut : 1));
      if (gain < 1) {
        originalVolume ??= audio.volume;
        audio.volume = originalVolume * gain;
      } else if (originalVolume != null) clear();
      // Sleep until the cut or release. Recalculate after seeks and buffering.
      const delay = left <= fadeOut || gain < 1 ? 8 : (left - fadeOut) * 1000 / (audio.playbackRate || 1);
      timer = setTimeout(update, Math.max(4, delay));
    }
    const listeners = {loadedmetadata: position, play: position, playing: update, timeupdate: update,
      seeked: update, ratechange: update, waiting: clear, pause: clear, ended: clear, error: clear};
    for (const [event, fn] of Object.entries(listeners)) audio.addEventListener(event, fn);
    if (start > 0) excerptStarts.set(audio, playFromStart);
    if (audio.readyState) position();
    return () => {
      clear();
      excerptStarts.delete(audio);
      controller?.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      for (const [event, fn] of Object.entries(listeners)) audio.removeEventListener(event, fn);
    };
  };

  MLH.audio = {
    ...(MLH.audio || {}),
    playFeedbackSound,
    getStreakMedal,
    playMetronomeClick,
    metronomePulseOffsets,
    playPianoFrequency,
    prepareAudioPlayback,
    naturalPlaybackTailMs,
  };
  MLH.playFeedbackSound = playFeedbackSound;
  MLH.prepareFeedbackSound = prepareFeedbackSound;
  MLH.stopFeedbackSound = stopFeedbackSound;
  MLH.getStreakMedal = getStreakMedal;
  MLH.playMetronomeClick = playMetronomeClick;
  MLH.metronomePulseOffsets = metronomePulseOffsets;
  MLH.playPianoFrequency = playPianoFrequency;
  MLH.prepareAudioPlayback = prepareAudioPlayback;
  MLH.naturalPlaybackTailMs = naturalPlaybackTailMs;
  window.MLH = MLH;
})();
