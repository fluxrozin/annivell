const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { IOSConfig, withXcodeProject } = require('expo/config-plugins');

// Siri への言い方。英語は TodayShortcut.swift に書いたものがそのまま使われる。
const PHRASES = {
  ja: {
    'Today’s milestones in ${applicationName}': '${applicationName}で今日の節目',
    'What’s today in ${applicationName}': '${applicationName}の今日の節目',
  },
};

// ショートカットは、アプリ本体の対象に入れないと iOS に見つけてもらえない。
const withSource = (config) => IOSConfig.XcodeProjectFile.withBuildSourceFile(config, {
  filePath: 'TodayShortcut.swift',
  contents: readFileSync(join(__dirname, 'TodayShortcut.swift'), 'utf8'),
  overwrite: true,
});

// Expo の locales は AppShortcuts.strings を作らない。
const withPhrases = (config) => withXcodeProject(config, async (mod) => {
  const { projectRoot } = mod.modRequest;
  const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
  mod.modResults = await IOSConfig.Locales.writeStringsFile({
    localesMap: PHRASES, fileName: 'AppShortcuts.strings', projectName, project: mod.modResults,
    supportingDirectory: join(projectRoot, 'ios', projectName, 'Supporting'),
  });
  for (const language of Object.keys(PHRASES)) mod.modResults.addKnownRegion(language);
  return mod;
});

module.exports = (config) => withPhrases(withSource(config));
