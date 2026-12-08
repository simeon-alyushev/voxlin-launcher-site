// Общее ядро Voxlin Mobile (чистая Java, без Android): компиляция javac + проверки. Нет JDK — тест пропускается честно.
const { spawnSync } = require('child_process'), path = require('path');
const has = spawnSync('javac', ['-version']); if (has.error) { console.log('SKIP mobile core: javac not found'); process.exit(0); }
const r = spawnSync('sh', [path.join(__dirname, '..', '..', 'mobile', 'core', 'run-tests.sh')], { encoding: 'utf8' });
const out = (r.stdout || '') + (r.stderr || ''); if (r.status !== 0 || !/mobile core OK/.test(out)) { console.log(out); process.exit(1); }
console.log('mobile core OK');
