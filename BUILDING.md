# Building CaseShelf from source

    npm install
    npm start                 # run it
    npm run dist:win          # on Windows -> dist/CaseShelf-Setup-<version>.exe

## Windows installer

`npm run dist:win` builds an NSIS installer: it lets you choose the install folder, adds Start menu and desktop shortcuts, starts CaseShelf when it finishes, and uninstalls cleanly (your settings and library in `%APPDATA%` are kept).
If RetroArch is not found on the PC, it also offers to open the RetroArch download page.
Build it on a Windows PC (Node 20 or newer), or let GitHub build it: the workflow in `.github/workflows/build-windows.yml` builds the installer on a Windows runner (Actions tab > *Build Windows installer* > Run workflow) and attaches `CaseShelf-Setup-*.exe` to the run.
The installer is not code-signed, so Windows SmartScreen may show "Windows protected your PC" the first time: click *More info*, then *Run anyway*.

The app icon is in `build/` (`icon.png`, `icon.ico`) and is picked up automatically.
