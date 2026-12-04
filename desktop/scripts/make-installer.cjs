const fs = require('node:fs');
const path = require('node:path');
const { build } = require('electron-builder');

const projectDir = path.resolve(__dirname, '..');
const outputDir = path.join(projectDir, 'out', 'installer');
const appDir = path.join(projectDir, 'out', 'FaithStream Studio-win32-x64');
const icon = path.join(projectDir, 'src', 'assets', 'icons', 'win', 'faithstream-studio.ico');
const version = require(path.join(projectDir, 'package.json')).version;
if (!fs.existsSync(appDir)) {
  throw new Error(`Packaged app was not found at ${appDir}. Run the packaging step before making the installer.`);
}
if (!fs.existsSync(icon)) {
  throw new Error(`FaithStream Studio installer icon was not found at ${icon}.`);
}

const appUpdateConfigPath = path.join(appDir, 'resources', 'app-update.yml');
fs.mkdirSync(path.dirname(appUpdateConfigPath), { recursive: true });
fs.writeFileSync(appUpdateConfigPath, [
  'provider: github',
  'owner: m4rsu-code',
  'repo: faithstream',
  'releaseType: release',
  '',
].join('\n'));

build({
  projectDir,
  publish: 'never',
  prepackaged: appDir,
  config: {
    appId: 'com.faithstream.studio',
    productName: 'FaithStream Studio',
    // electron-updater's GitHub provider converts spaces to hyphens in asset URLs.
    // Keep the published setup and blockmap names aligned with those URLs.
    artifactName: 'FaithStream-Studio-Setup-${version}.${ext}',
    directories: { output: outputDir },
    win: { target: ['nsis'], icon },
    nsis: {
      oneClick: false,
      perMachine: false,
      allowToChangeInstallationDirectory: true,
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      shortcutName: 'FaithStream Studio',
      installerIcon: icon,
      uninstallerIcon: icon,
      deleteAppDataOnUninstall: false,
    },
    publish: [{ provider: 'github', owner: 'm4rsu-code', repo: 'faithstream', releaseType: 'release' }],
  },
}).then((artifacts) => {
  for (const artifact of artifacts) console.log(`Created ${artifact}`);
  const installerPath = artifacts.find((artifact) => artifact.endsWith('.exe') && !artifact.endsWith('.blockmap'));
  if (!installerPath || !fs.existsSync(installerPath)) throw new Error('The setup installer was built, but its update manifest could not be created.');
  const installerName = path.basename(installerPath);
  const installerBytes = fs.readFileSync(installerPath);
  const sha512 = require('node:crypto').createHash('sha512').update(installerBytes).digest('base64');
  const latestYml = [
    `version: ${JSON.stringify(version)}`,
    'files:',
    `  - url: ${JSON.stringify(installerName)}`,
    `    sha512: ${JSON.stringify(sha512)}`,
    `    size: ${installerBytes.length}`,
    `path: ${JSON.stringify(installerName)}`,
    `sha512: ${JSON.stringify(sha512)}`,
    `releaseDate: ${JSON.stringify(new Date().toISOString())}`,
    '',
  ].join('\n');
  const manifestPath = path.join(outputDir, 'latest.yml');
  fs.writeFileSync(manifestPath, latestYml);
  console.log(`Created ${manifestPath}`);
  console.log('Attach the setup .exe, its .blockmap, and latest.yml to a published GitHub Release (not a draft).');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
