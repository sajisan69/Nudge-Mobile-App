// Builds the release APK (not debuggable): web build -> copy into android/ -> Gradle release build.
// Output: apk/nudge.apk (install it over the old one; your data stays).
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const env = { ...process.env };

// Use the portable JDK 21 in %LOCALAPPDATA%\Programs if JAVA_HOME isn't set.
if (!env.JAVA_HOME && env.LOCALAPPDATA) {
  const dir = path.join(env.LOCALAPPDATA, 'Programs');
  const jdk = fs.existsSync(dir) && fs.readdirSync(dir).find(d => d.startsWith('jdk-21'));
  if (jdk) env.JAVA_HOME = path.join(dir, jdk);
}
if (!env.JAVA_HOME) throw new Error('JAVA_HOME is not set. Install JDK 21 and try again.');

const run = (cmd, cwd = root) => execSync(cmd, { cwd, env, stdio: 'inherit' });
run('npm run build');
run('npx cap sync android');
const gradlew = path.join(root, 'android', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
run(`"${gradlew}" assembleRelease`, path.join(root, 'android'));

fs.mkdirSync(path.join(root, 'apk'), { recursive: true });
const out = path.join(root, 'apk', 'nudge.apk');
fs.copyFileSync(path.join(root, 'android/app/build/outputs/apk/release/app-release.apk'), out);
const sha = (await import('node:crypto')).createHash('sha256').update(fs.readFileSync(out)).digest('hex');
fs.writeFileSync(out + '.sha256', `${sha}  nudge.apk\n`);
console.log(`\nAPK ready: ${out}\nSHA-256: ${sha}`);
