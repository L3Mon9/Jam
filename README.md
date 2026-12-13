# JAM

A responsive, account-free lesson studio for Nursery through Grade 4. Built with HTML, CSS, and browser JavaScript, with an animated rainbow garden. **The recommended setup is online static hosting (Vercel) with offline storage on each device.** Original garden illustrations are embedded SVG; the frontend requires no production dependencies or database server.

## Vercel hosting + offline device storage

Run `npm run build` to create `dist/`. `vercel.json` configures Vercel to build and host only that frontend folder. In Vercel, import this project, keep Framework Preset **Other**, Build Command **npm run build**, and Output Directory **dist**. The configured install command skips development dependencies. A Vercel account connection is required to actually publish; preparing the build does not publish it.

The build includes an explicit allowlist of 13 frontend files. Private laptop databases, pairing keys, backend code, tests, and exports are excluded from both the output and the Vercel source upload. `npm run test:offline` verifies the deployment package, offline shell, and storage migration.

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

### Delete presentations or slides

Your saved presentation cards include **Delete presentation**, and the editor has the same labeled button in its header. The confirmation shows the presentation title and slide count, with an **Export backup** option before deleting. Confirmed deletion removes the presentation from the active storage library and returns the open editor to My lessons. Ready-to-teach samples remain available; duplicate a sample to create a personal presentation.

Each slide thumbnail has a trash button. A labeled **Delete slide** button is also below the canvas. The confirmation previews the exact slide. Cancel keeps it, and **Undo / Redo** restores/reapplies a confirmed slide deletion. Deleting another thumbnail keeps the current slide selected when possible. Removing the final slide replaces it with a fresh blank slide so the editor remains usable.

Deletion is saved to the selected device library or optional laptop API. Pending autosaves and earlier media uploads cannot recreate a presentation after successful deletion. A laptop version conflict leaves the presentation intact and shows an error. Confirmation controls lock while a deletion is in progress. Media records continue to follow the existing shared/retained-media behavior described below; deleting a presentation does not promise to free all of its media bytes immediately.

### Stickers, frames, backgrounds, and colorful navigation

- **Stickers** in the studio toolbar opens 56 stickers across Animals, Nature, Weather, School, Rewards, Space, and Food. Search or filter, choose a sticker, then drag/resize it like a picture. **Upload a sticker** supports your own image. Keyboard position/size controls remain available.
- **Frames** opens nine decorative slide frames plus No frame. Choose a rainbow ribbon, color pencils, flowers, stars, leafy corners, confetti, ocean waves, space, or bunting. Apply to one slide or every slide in the lesson. Select a picture, sticker, or video to choose one of the separate photo-frame styles in its tools.
- **Background** offers sixteen colors and twelve illustrated scenes, plus an uploaded picture up to 12 MB. It works for ordinary slides and every activity type. Choose **This slide / activity** or **Every slide in this lesson**. Adjust Picture strength for readable text, choose Fill the slide / Show the whole picture, or remove the image. Applying a design across the lesson also sets the default for newly added slides and authored activity slides.
- **Theme** on the dashboard opens **App pages**. A device-level color or wallpaper appears on the dashboard, lesson library, templates, studio surround, and presentation surround. Presentation controls retain a dark wash. App-page preferences stay on the current device; lesson slide backgrounds and frames are included in lesson exports.
- **Previous** and **Next** are labeled pink and mint buttons in both the editor and classroom view. Boundary buttons disable at the first/last slide. Keyboard/touch navigation is preserved. Slide-reordering actions are labeled **Move earlier** and **Move later**.

Uploaded slide backgrounds use binary IndexedDB image records. Applying a picture across many slides shares the same stored image, and a `.jam` backup includes it once. Frames, photo-frame styles, stickers, picture fit/strength, and lesson defaults survive refresh and export/import. App wallpapers use the same device media store, but do not enter lesson backups unless also used on a slide.

### Sentence blanks in Tagalog or English

Open **Activity templates → Fill in the blanks**, or select that activity type in the studio. The template includes a day-and-weather example similar to a classroom calendar activity. Choose Tagalog/Filipino or English for the instructions, and use **Load language example** for sample sentences.

Write each sentence on its own line, using `[[blank]]` for a blank. You can also keep the earlier `[[answer]]` notation to build a word bank automatically:

```text
Kahapon ay [[Lunes]].
Ang panahon ay [[maaraw]].
The cat says [[meow]].
```

Click **Build answer bank** for bracketed words, or use **Add word or picture** to create your own choices. **Words may be left empty when a picture is uploaded.** This works for sentence activities and ordinary picture quizzes; picture quizzes may also leave the question text empty. Choices must contain words, a picture, or an emoji. An optional image description provides an accessible label without placing visible words under the picture.

Under **Correct answers & student clues**, choose the exact correct word/picture for **each blank**. The teacher sees a numbered answer selector and a preview of the selected picture. Enter a **Placeholder / clue for the student** for every blank, such as *Araw ng linggo*, *Uri ng panahon*, or *Animal sound*. Examples include default day/weather hints; blank hints always get a fallback placeholder. Use **Refresh blanks** after changing the sentences; **Build answer bank** rebuilds choices from bracketed words. Correct answers are stored explicitly, so the same picture can answer multiple blanks and empty picture labels do not affect checking.

A slide supports up to six lines, eight blanks, and twelve answer-bank choices. Set encouraging feedback, an explanation, or an optional sound clue, and save. Rebuilding the bank preserves matching pictures and their empty labels using private authoring keys; it replaces unrelated distractor choices with the answers from the sentences.

In presentation, every empty blank displays its own clue. Word-only activities retain dropdowns. If choices include pictures without words, children tap a blank and then a picture below; the selected picture appears **inside the blank**, without requiring a word label. Picture choices retain accessible labels.

Each selection immediately shows a green **✓ Tama! / Correct!** or coral **✗ Subukan muli / Try again** beside the blank. Wrong answers keep that blank active for another attempt; correct answers advance to the next blank. Completing all answers shows success automatically. **Check answers** also reports the correct count; retry preserves correct answers while clearing incorrect ones. **Start again** restores all placeholders and clears feedback. The teacher's **Reveal answer** fills the correct words or pictures. Teacher answer selectors are hidden during presentation. Answer keys, picture-only choices, clues, and language settings survive save/reload and export/import; older word-based activities remain compatible.

### Teacher-uploaded classroom sounds

Use **Sounds** in the studio toolbar or presentation soundboard, then **Upload sound**. Enter a name and choose **Animals, Things, Nature, Voices, Music, or Other**. Upload supported audio up to 60 MB; the preview has manual playback controls. A lesson supports forty named sounds. Teachers can edit names/categories, replace audio, replay sounds, or remove them from a lesson. Removing a sound also clears activity clues that used it; undo can restore the lesson state.

Uploaded sounds appear alongside the built-in soundboard. Replay, volume, stop, and mute apply to custom sounds. Garden music pauses during a custom sound and resumes after it ends. Sounds start only after a user presses Play. Actual audio/codec support depends on the browser.

Select an uploaded sound in an activity's **Sound clue** menu, or use **Upload sound** while creating the activity. Uploaded audio saves offline with the lesson and is included in lesson backups. Exporting an activity with a custom clue packages that audio, too; importing the activity into another lesson adds the sound with a new ID to avoid library collisions. Class lists remain separate and are not exported.

1. Open a ready-to-teach lesson and preview its activities.
2. Duplicate it to make a personal copy.
3. Select canvas items to change their text, picture, caption, color, position, or size. Drag items and use the corner handle to resize. Position fields and arrow keys provide keyboard alternatives.
4. Upload pictures (up to 12 MB each), **videos up to 800 MB each in Offline storage**, or audio up to 60 MB each. Limits use 1,024 × 1,024 bytes per displayed MB. Use browser-playable formats such as PNG/JPG/WebP, MP4/WebM, and MP3/WAV/OGG. Available browser quota and device space may impose a lower practical limit.
5. Add a quiz, matching, sorting, sequence, sound, or scavenger-hunt activity. Questions support text or picture choices, answer keys, explanations, and encouraging feedback.
6. Present. Use arrow keys, swipes, touch controls, or the slide overview. Answer keys and notes remain hidden until the teacher reveals them.
7. Export a `.jam` file to take the complete lesson and embedded media to another computer. Import it there from the dashboard.

## Storage and audio

### Large offline videos

New offline video/audio uploads are saved as separate binary Blob records in the `media` IndexedDB store. Slides retain only a `jam-media:` reference; playback uses a temporary object URL. Autosave, undo, redo, and duplication copy small lesson metadata, rather than copying video bytes or encoding them as base64. The database upgrades existing version-1 libraries without deleting lessons. Existing data-URL media still works.

JAM checks the file limit, playback MIME support, and available browser quota before writing media. Actual capacity depends on the [browser's storage quota and device space](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). Keep the tab open while saving a large file. A playback format can still fail if its codec is unsupported by the browser; the limit is not a guarantee that every device can decode an 800 MB video.

Lessons with binary media export as **JAM v2** `.jam` backups: a small JSON manifest followed by raw binary attachments. Export composes Blob parts, and import reads only the header/manifest before slicing media. There is no 200 MB total-file restriction on these binary backups; each attached video must remain within 800 MB. JSON manifests/older JSON backups remain limited to 200 MB. The updated app can import existing v1 JSON backups. Open a v2 backup with this updated version of JAM.

Video/audio files are retained when replaced or removed from a slide so undo and other lessons can continue to use them. Duplicated lessons share media records. The storage usage shown under Storage includes retained media; clearing all browser site data removes both lessons and retained files, so export backups first.

The optional legacy laptop API still uses embedded JSON media and its earlier limits: 60 MB per uploaded video/audio file and 210 MB per JSON request. Use Offline storage for 500–800 MB videos. Large lesson files are saved on the device, not uploaded to Vercel.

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
npm run test:media
npm run test:classroom
npm run test:design
npm run test:delete
npm run test:picture-blanks
```

The test suite uses jsdom and fake-indexeddb to exercise the classroom journey, uploads, editing, all 18 sample activity answers, templates, history, class-name privacy, persistence, and export/import into fresh storage. Media fixtures test byte persistence; they do not test decoding or audible output.

The laptop-storage suite also tests a real HTTP server and SQLite database: paired access, secret-file protection, setup restrictions, origin checks, two independent devices, embedded media, server restarts, and conflict-safe saves/deletes. Test data is isolated under `test-output/`.

The binary-media suite checks the 500/800 MB policy boundaries without allocating those entire sizes. An actual 8 MB binary fixture exercises saving, byte preservation, object URL restoration, duplication, undo/redo, and binary export/import. Actual 800 MB ingestion and playback on a real phone/tablet/desktop remain unverified.

The classroom suite checks bilingual sentence authoring, picture answer banks, dropdown/tap interaction, retry and reveal, uploaded sound controls, named sound persistence, and complete lesson/activity export-import with custom audio. Audio playback is mocked for these code checks; real-browser appearance, touch behavior, and audible output remain manual checks.

The design suite checks sticker search/categories, picture and slide frames, all lesson/activity backgrounds, shared binary background storage, app wallpapers, inherited design defaults, export/import, undo, and Previous/Next controls. Real-browser appearance and pointer/touch interactions remain unverified.

The deletion suite uses isolated test libraries to check confirmations/cancellation, thumbnail and current-slide deletion, final-slide replacement, undo/redo, persistence, autosave/upload races, and laptop API conflicts. It does not delete any existing user presentations.

The picture-blank suite checks wordless picture choices, per-blank teacher answer selection, custom placeholders, immediate bilingual correctness feedback, picture insertion into blanks, retry/reset/reveal, persistence/export/import, and compatibility with word-only activities. Browser visuals and touch interaction remain unverified.

Real-browser visual checks, phone/tablet/desktop layout checks, actual full-screen behavior, media playback, sound quality, and pointer dragging remain manual checks. Browser verification was deliberately skipped at the user's request after automated browser access was unavailable.

Useful keyboard controls: Ctrl/Cmd+Z to undo, Ctrl/Cmd+Shift+Z to redo, Ctrl/Cmd+S to save, Delete to remove a selected item, arrows to move it, Shift+arrows for larger steps, and Escape to leave presentation. Dialogs trap focus and support Escape; the opening animation respects reduced motion.
#   J a m  
 
