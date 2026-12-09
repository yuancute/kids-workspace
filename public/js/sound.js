// 纯本地合成音效 + 中文语音表扬双保险引擎（兼容各类安卓平板浏览器，零外网音频依赖）

let audioCtx = null;
let soundEnabled = true;
let voiceEnabled = true;

export function setAudioConfig({ sound, voice }) {
  if (sound !== undefined) soundEnabled = Boolean(sound);
  if (voice !== undefined) voiceEnabled = Boolean(voice);
}

export function getAudioConfig() {
  return { soundEnabled, voiceEnabled };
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

// 打卡获得勋章：闪亮清脆的欢呼旋律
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

// 本周大满贯超级庆典旋律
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

// 播报中文表扬语音（优先调用安卓平板内置中文语音合成，安全容错）
export function speakPraise(text, { delayMs = 260 } = {}) {
  if (!voiceEnabled || !text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    const doSpeak = () => {
      try {
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(String(text));
        utter.lang = 'zh-CN';
        utter.rate = 1.03;
        utter.pitch = 1.12;
        utter.volume = 1;

        const voices = synth.getVoices() || [];
        const zhVoice =
          voices.find((v) => /zh[-_]CN/i.test(v.lang) && /xiaoxiao|tingting|mei|female|中文|普通话/i.test(v.name)) ||
          voices.find((v) => /zh[-_]CN/i.test(v.lang)) ||
          voices.find((v) => /^zh/i.test(v.lang));
        if (zhVoice) utter.voice = zhVoice;

        synth.speak(utter);
      } catch {
        // 部分精简浏览器不支持朗读时静默忽略，仍有欢快音效托底
      }
    };

    if (delayMs > 0) {
      setTimeout(doSpeak, delayMs);
    } else {
      doSpeak();
    }
    return true;
  } catch {
    return false;
  }
}

// 提前唤醒语音列表（安卓部分浏览器首次需预读一次 voices）
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
  } catch {
    // 忽略
  }
}
