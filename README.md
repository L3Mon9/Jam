# JAM

A responsive, account-free lesson studio for Nursery through Grade 4. Built with HTML, CSS, and browser JavaScript, with an animated rainbow garden. **The recommended setup is online static hosting (Vercel) with offline storage on each device.** Original garden illustrations are embedded SVG; the frontend requires no production dependencies or database server.

## Vercel hosting + offline device storage

Run `npm run build` to create `dist/`. `vercel.json` configures Vercel to build and host only that frontend folder. In Vercel, import this project, keep Framework Preset **Other**, Build Command **npm run build**, and Output Directory **dist**. The configured install command skips development dependencies. A Vercel account connection is required to actually publish; preparing the build does not publish it.

The build includes an explicit allowlist of 11 frontend files. Private laptop databases, pairing keys, backend code, tests, and exports are excluded from both the output and the Vercel source upload. `npm run test:offline` verifies the deployment package, offline shell, and storage migration.

On each phone, tablet, or computer:

1. Visit the hosted JAM link while online. The service worker downloads the app shell after the page opens.
2. Open **Storage** and choose **Use offline storage**. This is already the default for new devices. JAM requests persistent storage where supported; the browser decides whether to grant it.
3. Wait for the Storage panel to show **Ready to reopen without internet** before relying on offline launch. Browser support and HTTPS (or localhost for development) are required.
4. Save lessons and uploaded media on that device. Revisit the same URL, or add JAM to the home screen, to use it offline. Google Fonts are optional; system fonts work offline.
5. Export a `.jam` file and import it on another device to transfer a lesson. Each device and browser has a separate library; automatic cross-device sync is not included.

**Your PC can be turned off after the app is published on Vercel.** XAMPP, a laptop server, and ngrok are not required for hosted offline mode. The hosted URL can be opened on any device; initial loading requires internet. Clearing browser/site data may remove local lessons, so keep exported backups. Storage on the earlier localhost or ngrok URL is separate from a new Vercel URL: export before switching URLs, then import on the new one.

The optional older laptop-server connection is under **Storage → Advanced**. It is never enabled automatically by an old pairing record. When switching an actively connected laptop library to offline mode, the default option copies the loaded lessons and media onto the device and preserves the laptop originals.

## Open locally

```sh
npm start
```

Visit **http://127.0.0.1:4173**. The default port can be changed with the `PORT` environment variable.

Use **Node.js 24 or newer** for the laptop storage server (it uses built-in SQLite).

With XAMPP Apache running, this folder also works at **http://localhost/Presentation/**. Use a local server rather than opening `index.html` directly because the app uses JavaScript modules and origin-specific browser storage.

## Classroom journey

1. Open a ready-to-teach lesson and preview its activities.
2. Duplicate it to make a personal copy.
3. Select canvas items to change their text, picture, caption, color, position, or size. Drag items and use the corner handle to resize. Position fields and arrow keys provide keyboard alternatives.
4. Upload pictures (up to 12 MB each), video, or audio (up to 60 MB each). Use browser-playable formats such as PNG/JPG/WebP, MP4/WebM, and MP3/WAV/OGG.
5. Add a quiz, matching, sorting, sequence, sound, or scavenger-hunt activity. Questions support text or picture choices, answer keys, explanations, and encouraging feedback.
6. Present. Use arrow keys, swipes, touch controls, or the slide overview. Answer keys and notes remain hidden until the teacher reveals them.
7. Export a `.jam` file to take the complete lesson and embedded media to another computer. Import it there from the dashboard.

## Storage and audio

### Optional legacy mode: online access with storage on your laptop

JAM now supports an authenticated laptop storage server as well as the original browser-only mode. The online link can run through an HTTPS tunnel to the laptop. No cloud database is used; the tunnel carries requests between your devices and the laptop.

1. In this folder, run `npm start` and leave it running.
2. On the laptop, open **http://127.0.0.1:4173/setup**. This private page displays the pairing key and cannot be opened through the tunnel.
3. For online access, in a second terminal run:

   ```sh
   ngrok http http://127.0.0.1:4173 --inspect=false
   ```

   This uses the ngrok installation and account already configured on the laptop. Use the HTTPS link it returns. Keep the tunnel running.

4. Open JAM on each device, select **Storage**, and enter the laptop’s HTTPS link and the private pairing key. On the laptop itself, the server address can be `http://127.0.0.1:4173`.
5. To transfer existing browser lessons, select **Copy this browser’s lessons and media to the laptop, too** before connecting. Existing browser copies are preserved; conflicting IDs become separate transferred copies.

In laptop mode, lessons and embedded picture/video/audio data are saved in **`.jam-storage/lessons.sqlite` on the laptop**, rather than written to the browser’s lesson database. Other paired devices read the same saved lessons when they connect or reload. Class lists remain private to each device and are not uploaded to the laptop API.

Keep the laptop awake, connected to the internet, and both server and tunnel running. A connection failure shows **Not saved · retry**; click the save status to retry or export the current lesson before closing the page. This mode has no offline upload queue. Simultaneous edits to the same lesson are checked using revisions; a stale save is rejected instead of overwriting another device’s changes. Export the unsaved version and reload to resolve it.

The pairing key grants access to the laptop’s lesson library. Keep it private. HTTPS tunnel traffic passes through ngrok; HTTP inspection is disabled by the command above. Only the app’s explicit frontend assets and authenticated API are served. Database and key files are excluded from Git and denied by Apache and the Node server. Stop JAM before backing up the entire `.jam-storage` folder. If the HTTPS tunnel address changes, update it under **Storage** on the paired devices.

Choose **Use browser storage** to return to that device’s separate local library. This never deletes laptop lessons. XAMPP’s `http://localhost/Presentation/` also continues to support browser storage and can connect to the running laptop API through the Storage dialog.

### Original browser-only mode

Lessons and media autosave in **IndexedDB on this device, in this browser and site origin**. A different browser, hostname, or port has separate storage. Export a backup before clearing browser data. There is no account, server database, or automatic cloud synchronization.

Class lists are stored separately in localStorage and are never included in exported lesson files. Call-a-name draws without repeats and displays first names only. Class names can be replaced using the class-list dialog.

Animal calls, the chime, and quiet garden music are synthesized with Web Audio. Color names use the browser's installed speech-synthesis voices. All audio begins after a teacher action. Music pauses for animal and spoken clues. Uploaded media uses native browser playback controls.

The app includes locally embedded artwork. Optional Google Fonts improve typography when online; system fonts are used when unavailable. Full screen requires browser support and a user click; presentation still occupies the browser when full screen is unavailable.

## Validation

```sh
npm install
npm run check
npm test
npm run test:storage
```

The test suite uses jsdom and fake-indexeddb to exercise the classroom journey, uploads, editing, all 18 sample activity answers, templates, history, class-name privacy, persistence, and export/import into fresh storage. Media fixtures test byte persistence; they do not test decoding or audible output.

The laptop-storage suite also tests a real HTTP server and SQLite database: paired access, secret-file protection, setup restrictions, origin checks, two independent devices, embedded media, server restarts, and conflict-safe saves/deletes. Test data is isolated under `test-output/`.

Real-browser visual checks, phone/tablet/desktop layout checks, actual full-screen behavior, media playback, sound quality, and pointer dragging remain manual checks. Browser verification was deliberately skipped at the user's request after automated browser access was unavailable.

Useful keyboard controls: Ctrl/Cmd+Z to undo, Ctrl/Cmd+Shift+Z to redo, Ctrl/Cmd+S to save, Delete to remove a selected item, arrows to move it, Shift+arrows for larger steps, and Escape to leave presentation. Dialogs trap focus and support Escape; the opening animation respects reduced motion.
#   J a m  
 