const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { IOSConfig } = require('expo/config-plugins');

// ショートカットは、アプリ本体の対象に入れないと iOS に見つけてもらえない。
module.exports = (config) => IOSConfig.XcodeProjectFile.withBuildSourceFile(config, {
  filePath: 'TrialShortcut.swift',
  contents: readFileSync(join(__dirname, 'TrialShortcut.swift'), 'utf8'),
  overwrite: true,
});
