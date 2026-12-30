// 間接的に入ったものも含め、ネイティブ部品が Expo SDK の想定する版かを確かめる。
// expo-doctor は直接の依存しか見ないため、版のずれが macOS でのビルドまで見つからないことがある。
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const expected = require('expo/bundledNativeModules.json');
const semver = require('semver');
const { packages } = require('../package-lock.json');

const mismatches = Object.entries(packages).flatMap(([path, { version }]) => {
  const name = path.split('node_modules/').pop();
  const range = expected[name];
  return range && !semver.satisfies(version, range) ? [`${path}: ${version} (expected ${range})`] : [];
});

if (mismatches.length > 0) {
  console.error(`Native package versions differ from the Expo SDK. Run "npx expo install <package>":\n${mismatches.join('\n')}`);
  process.exit(1);
}
console.log('Native package versions match the Expo SDK.');
