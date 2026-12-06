# FaithStream Studio Windows installer and updates

`npm run make` creates the Windows setup wizard in `out/installer`. It asks where to install FaithStream Studio and creates Start menu and desktop shortcuts. It uses the FaithStream Studio application icon.

## Build a first installer

1. Copy `.env.example` to `.env` in this folder and set `VITE_FAITHSTREAM_API_URL` to the backend address users can reach.
2. Run `npm run make` from the `desktop` folder.
3. Give users `out/installer/FaithStream Studio Setup <version>.exe`.

## Publish in-app updates through GitHub

The updater checks the public GitHub Releases for `m4rsu-code/faithstream`. No update URL or GitHub token is embedded in the app. `npm run make` creates the setup installer, its blockmap, and `latest.yml` in `out/installer`.

For each update, increase `version` in `package.json`, run `npm run make`, then create a **published release** (not a draft or prerelease) and attach the three generated files: the versioned setup `.exe`, its `.exe.blockmap`, and `latest.yml`. Users check GitHub manually with **Check for updates** in the header. The app only adds an update result to the notification bell after that button is clicked. If an update exists, **Download update** appears; clicking it starts the download, then **Restart to update** installs it.

Keep the generated filenames unchanged when attaching the files. The updater's GitHub provider normalizes spaces in asset URLs, so the installer builder now uses the hyphenated `FaithStream-Studio-Setup-<version>.exe` name and matching blockmap.

## Existing Squirrel installations

This installer replaces the previous Squirrel installer. Existing Squirrel installations cannot be silently converted by the new NSIS installer or updater. For the first NSIS release, ask users with an older installation to uninstall it and then run the new setup wizard. Their FaithStream Studio user data is kept by default. Future NSIS releases can update through GitHub Releases.
