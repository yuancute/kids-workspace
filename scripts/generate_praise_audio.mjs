// 批量生成打卡完成真实中文人声鼓励语音（微软神经语音 zh-CN-XiaoxiaoNeural + 响度均衡）
// 用法：node scripts/generate_praise_audio.mjs [--force]

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_PRAISE_AUDIO_CLIPS } from '../server/catalog.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const VOICE = process.env.PRAISE_TTS_VOICE || 'zh-CN-XiaoxiaoNeural';
const RATE = process.env.PRAISE_TTS_RATE || '+0%';
const PITCH = process.env.PRAISE_TTS_PITCH || '+2Hz';
const force = process.argv.includes('--force');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kids-praise-tts-'));

let generated = 0;
let skipped = 0;

try {
  for (const clip of ALL_PRAISE_AUDIO_CLIPS) {
    const relPath = clip.audio.replace(/^\/+/, '');
    const outPath = path.join(PUBLIC_DIR, relPath);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });

    if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 2048) {
      skipped += 1;
      continue;
    }

    const rawTmp = path.join(tmpDir, `${clip.id}.raw.mp3`);
    console.log(`[生成] ${clip.id} -> ${clip.text}`);

    execFileSync(
      'uvx',
      [
        'edge-tts',
        '--voice', VOICE,
        `--rate=${RATE}`,
        `--pitch=${PITCH}`,
        '--text', clip.text,
        '--write-media', rawTmp
      ],
      { stdio: 'pipe' }
    );

    // 使用 ffmpeg 统一响度、切除首尾多余静音并压缩为清晰小体积 MP3（24kHz 单声道 48kbps）
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-i', rawTmp,
        '-af', 'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB,loudnorm=I=-16:TP=-1.5:LRA=11',
        '-ar', '24000',
        '-ac', '1',
        '-b:a', '48k',
        outPath
      ],
      { stdio: 'pipe' }
    );

    generated += 1;
  }

  let totalBytes = 0;
  for (const clip of ALL_PRAISE_AUDIO_CLIPS) {
    const outPath = path.join(PUBLIC_DIR, clip.audio.replace(/^\/+/, ''));
    totalBytes += fs.statSync(outPath).size;
  }

  console.log(
    `完成！本次生成 ${generated} 条，跳过 ${skipped} 条，共 ${ALL_PRAISE_AUDIO_CLIPS.length} 条鼓励语音，` +
    `总体积 ${(totalBytes / 1024).toFixed(1)} KB。`
  );
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
