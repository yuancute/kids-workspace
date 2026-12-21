// 棋盘交互音效 + 打卡完成真实中文人声鼓励引擎（优先播放预录自然人声 MP3，浏览器内置语音兜底）

let audioCtx = null;
let soundEnabled = true;
let voiceEnabled = true;

// 复用的真实人声播放器（提前在用户手势中静音解锁，确保异步回调与自动打卡也能 100% 顺利出声）
let praiseAudioEl = null;
let praiseAudioUnlocked = false;
let praiseDelayTimer = null;

// 极短 1 帧静音 WAV（仅用于首次点击时静默解锁移动端/平板浏览器音频播放通道）
const SILENT_UNLOCK_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export function setAudioConfig({ sound, voice }) {
  if (sound !== undefined) soundEnabled = Boolean(sound);
  if (voice !== undefined) voiceEnabled = Boolean(voice);
}

export function getAudioConfig() {
  return { soundEnabled, voiceEnabled };
}

function getPraiseAudioElement() {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!praiseAudioEl) {
    praiseAudioEl = new Audio();
    praiseAudioEl.preload = 'auto';
  }
  return praiseAudioEl;
}

// 在点击按钮等同步用户手势中调用一次，彻底避免平板/手机浏览器拦截异步请求后的鼓励语音
export function unlockPraiseAudio() {
  if (praiseAudioUnlocked) return;
  const el = getPraiseAudioElement();
  if (!el) return;
  try {
    el.muted = true;
    el.src = SILENT_UNLOCK_WAV;
    const p = el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        el.pause();
        el.currentTime = 0;
        el.muted = false;
        praiseAudioUnlocked = true;
      }).catch(() => {
        el.muted = false;
      });
    } else {
      el.muted = false;
      praiseAudioUnlocked = true;
    }
  } catch {
    // 忽略解锁异常
  }
}

export function stopPraiseVoice() {
  if (praiseDelayTimer) {
    clearTimeout(praiseDelayTimer);
    praiseDelayTimer = null;
  }
  if (praiseAudioEl) {
    try {
      praiseAudioEl.pause();
      praiseAudioEl.currentTime = 0;
    } catch {
      // 忽略
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略
    }
  }
}

function getContext() {
  if (!soundEnabled || typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, type = 'sine', volume = 0.14, delay = 0) {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playMoveSound() {
  playTone(260, 0.08, 'triangle', 0.14);
  playTone(180, 0.06, 'sine', 0.1, 0.02);
}

export function playCaptureSound() {
  playTone(320, 0.09, 'triangle', 0.18);
  playTone(145, 0.11, 'sine', 0.15, 0.025);
}

export function playCheckSound() {
  playTone(523.25, 0.1, 'triangle', 0.14);
  playTone(659.25, 0.14, 'triangle', 0.14, 0.09);
}

export function playWrongSound() {
  playTone(290, 0.13, 'sine', 0.12);
  playTone(235, 0.18, 'sine', 0.11, 0.11);
}

export function playSuccessSound() {
  playTone(523.25, 0.11, 'triangle', 0.14, 0);
  playTone(659.25, 0.11, 'triangle', 0.14, 0.08);
  playTone(783.99, 0.2, 'triangle', 0.16, 0.16);
}

// 兼容保留导出（打卡完成现已改为直接播报温暖真实人声鼓励语，不再放合成音效）
export function playBadgeFanfare() {
  const seq = [
    [523.25, 0.12, 0],
    [659.25, 0.12, 0.09],
    [783.99, 0.12, 0.18],
    [1046.5, 0.32, 0.27],
    [1318.5, 0.26, 0.36]
  ];
  for (const [f, d, t] of seq) {
    playTone(f, d, 'triangle', 0.16, t);
  }
}

export function playGrandSlamFanfare() {
  const seq = [
    [523.25, 0.12, 0],
    [659.25, 0.12, 0.09],
    [783.99, 0.12, 0.18],
    [1046.5, 0.16, 0.27],
    [880.0, 0.12, 0.42],
    [1046.5, 0.14, 0.52],
    [1318.5, 0.45, 0.64]
  ];
  for (const [f, d, t] of seq) {
    playTone(f, d, 'triangle', 0.18, t);
  }
}

function speakWithBrowserFallback(text) {
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(String(text));
    utter.lang = 'zh-CN';
    utter.rate = 0.98;
    utter.pitch = 1.08;
    utter.volume = 1;

    const voices = synth.getVoices() || [];
    const zhVoice =
      voices.find((v) => /zh[-_]CN/i.test(v.lang) && /xiaoxiao|xiaoyi|tingting|mei|female|中文|普通话/i.test(v.name)) ||
      voices.find((v) => /zh[-_]CN/i.test(v.lang)) ||
      voices.find((v) => /^zh/i.test(v.lang));
    if (zhVoice) utter.voice = zhVoice;

    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}

// 播放真实中文鼓励语音：优先播放清晰温暖的预录 MP3，极端异常时回退到系统语音
export function playPraiseVoice({ audioUrl = '', text = '', delayMs = 80, force = false } = {}) {
  if (!force && !voiceEnabled) return false;
  if (!audioUrl && !text) return false;

  stopPraiseVoice();

  const runPlay = () => {
    praiseDelayTimer = null;
    if (audioUrl) {
      const el = getPraiseAudioElement();
      if (el) {
        try {
          el.muted = false;
          el.volume = 1;
          el.onerror = () => {
            if (text) speakWithBrowserFallback(text);
          };
          el.src = audioUrl;
          el.currentTime = 0;
          const playPromise = el.play();
          if (playPromise && typeof playPromise.then === 'function') {
            playPromise
              .then(() => {
                praiseAudioUnlocked = true;
              })
              .catch(() => {
                if (text) speakWithBrowserFallback(text);
              });
          }
          return;
        } catch {
          // 回退到浏览器内置语音
        }
      }
    }
    if (text) {
      speakWithBrowserFallback(text);
    }
  };

  if (delayMs > 0) {
    praiseDelayTimer = setTimeout(runPlay, delayMs);
  } else {
    runPlay();
  }
  return true;
}

// 兼容旧调用签名
export function speakPraise(text, { audioUrl = '', delayMs = 80, force = false } = {}) {
  return playPraiseVoice({ audioUrl, text, delayMs, force });
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
  } catch {
    // 忽略
  }
}
