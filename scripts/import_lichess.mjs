// 命令行一键导入官方题库工具
// 用法：node scripts/import_lichess.mjs [online|本地文件路径] [数量] [最低分] [最高分]

import fs from 'node:fs';
import path from 'node:path';
import { getDb, IMPORTS_DIR } from '../server/db.mjs';
import { getImportStatus, startImportTask } from '../server/importer.mjs';

async function main() {
  const fileArg = process.argv[2];
  const maxCount = Number(process.argv[3]) || 3000;
  const minRating = Number(process.argv[4]) || 350;
  const maxRating = Number(process.argv[5]) || 1600;

  getDb();
  let mode = 'online';
  let fileName = '';

  if (fileArg && fileArg !== 'online') {
    const absPath = path.resolve(fileArg);
    if (!fs.existsSync(absPath)) {
      console.error(`未找到指定文件：${absPath}`);
      process.exit(1);
    }
    fileName = path.basename(absPath);
    const targetPath = path.join(IMPORTS_DIR, fileName);
    if (absPath !== targetPath) fs.copyFileSync(absPath, targetPath);
    mode = 'local';
  }

  const res = startImportTask({ mode, fileName, maxCount, minRating, maxRating });
  if (!res.ok) {
    console.error(res.error);
    process.exit(1);
  }

  const timer = setInterval(() => {
    const st = getImportStatus();
    console.log(st.message);
    if (!st.running) {
      clearInterval(timer);
      if (st.error) process.exit(1);
    }
  }, 1500);
}

main();
