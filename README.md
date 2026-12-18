# Chess Review Studio

A static, browser-only chess review and video recap app built with React 19, Vite, Tailwind CSS 4, chess.js, react-chessboard 5, and Stockfish 18 lite-single.

## Quick start

Requires Node.js 20.19+ (Node 22 LTS recommended), npm, and internet access during installation. Run:

```sh
npm install
npm run dev
```

Open the Vite URL printed in the terminal. The Opera Game is preloaded; click **Analyze game**. Import your own PGN via **Import PGN**. Choose depth 12 for a quick first run or 14 (default), 15, 18 for deeper analysis. Use the navigation controls, move list or left/right keyboard arrows. Click the evaluation graph to jump. When all positions have been evaluated, **Create video** offers landscape and vertical 1080p recording, preview and download.

`npm install` automatically copies the two lite-single assets out of the installed Stockfish package and downloads the five CC0 Lichess opening TSV files, converting them into a local JSON FEN index. No engine CDN is used at runtime. The opening database uses upstream master at install time and is cached in `public/openings.json`. If asset preparation is interrupted, retry `npm run assets`. GitHub raw access is required on first preparation. The npm Stockfish distribution includes other builds and may be large. Only the lite-single engine is copied to the app.

```sh
npm test        # logic / worker mock tests
npm run build   # static production output in dist/
npm run preview # local production preview
```

Host the contents of `dist/` on any static HTTP(S) host; no backend API or COOP/COEP headers are needed. Serve `.wasm` as `application/wasm`. Do not open index.html using `file://` (browser module/worker restrictions). Once the static assets have loaded, no PGN, moves or engine output are transmitted. This is not an offline-installable PWA.

## Deploy free on GitHub Pages

1. Create a public repository at https://github.com/new (suggested name: `chess-review`). Do not initialize with a README if you intend to push this folder using Git.
2. Extract the ZIP and upload the contents of the `chess-review` directory to the root of the repository on its `main` branch, including `.github/workflows/deploy.yml`. Using Git or GitHub Desktop is recommended because hidden folders may be omitted when uploading through the browser. Do not upload the ZIP itself, `node_modules`, or `dist`.
3. Open the repository's **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
4. Open **Actions → Deploy Chess Review Studio to GitHub Pages → Run workflow** (branch `main`). The provided workflow installs dependencies, downloads the opening dataset, copies the engine and WASM, runs tests, builds the Vite app with the correct Pages base path, verifies assets and publishes only `dist`.
5. After a successful run, use the URL in the deployment job or Settings → Pages, usually `https://YOUR_USERNAME.github.io/chess-review/`. Subsequent pushes to `main` deploy automatically.

If using the command line, run the following from this extracted directory (replace `YOUR_USERNAME` with your GitHub username):

```sh
git init
git add .
git commit -m "Initial Chess Review Studio"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/chess-review.git
git push -u origin main
```

If the repository uses a different name, change the remote URL; the workflow detects the Pages base path automatically, including root user sites and custom domains. The browser loads the engine and openings from the same site. No GitHub secret, backend, VPS, or special cross-origin isolation headers are needed. Public source and deployed engine files are visible to anyone; comply with the Stockfish GPL corresponding-source requirements described below before distributing the site.

If a workflow fails, open its failed step in the Actions tab and inspect its log. This project has no npm lockfile yet, so the workflow uses `npm install` instead of `npm ci`. Once a local install succeeds, commit the generated `package-lock.json` and optionally switch the workflow to `npm ci` for reproducible builds. The GitHub Actions workflow is supplied but has not been executed by the authoring environment.

## Design and method

- `scripts/prepare-assets.mjs`: npm postinstall, WASM copy, Lichess FEN opening index preparation.
- `src/game.js`: PGN validation, starting FEN, ply positions, SAN principal variation conversion, opening lookup. Uses four FEN fields (includes legal en-passant rights) to avoid false matches. Latest match is carried forward; only exact position hits get Book classification. Header fallback does not make a move a Book move.
- `src/engine.js`: dedicated classic Worker, UCI initialization, readiness, serialized requests, MultiPV 3, score normalization and timeouts. Uses initial FEN plus move history for repetition awareness. Terminal positions are handled locally where detectable. Closing the Worker cancels active and queued requests. No engine on the main UI thread.
- `src/review.js`: move classification using user-provided thresholds (Best if top move or loss ≤0.15; Book takes priority). Pawn loss is clamped at zero and scores are normalized to the mover's perspective. Mate scores use a ±100-pawn sentinel with a small distance adjustment; forced-mate swings are approximate. Accuracy = mean of `100 × exp(-0.35 × pawn loss)` for the player's moves, including opening moves. This is a transparent custom estimate, not Chess.com or Lichess accuracy. Tactical coaching is a heuristic using board changes, pseudo-legal attack maps and opponent PV; pinned pieces, sacrifice compensation and long-term strategy can require human verification.
- `src/video.js`: detached 1080p HTML canvas, original inline SVG piece art decoded to images, 30fps capture, Web Audio cues, MediaRecorder, abort handling, preview blob cleanup. WebM preferred; MP4 fallback when supported. Recording runs in real time, so keep the tab visible and device awake. Browser/device support varies; modern desktop Chromium is recommended. A long game can create a large file. Castling rook moves and promotion change immediately during the moving-piece animation. No speech synthesis or server-side encoding.
- `src/main.jsx`: responsive review UI, navigation, opening banner, move list, evaluation graph, feedback, summary and export modal.
- `tests/review.test.js`: Node tests for PGN, FEN opening lookup, UCI normalization/queue, SAN, thresholds and mover-relative scoring.

## Verification checklist after installation

1. Run `npm test` and `npm run build`.
2. Analyze the sample at depth 12, check the last move is Rd8# (White mate), and inspect arrows and three PV lines at earlier positions.
3. Import an illegal PGN and check the error message. Import a FEN-start game and a normal game; navigate, flip, cancel and restart analysis.
4. Export both ratios. Check video preview, download, audio, aspect ratio and captions. Keep the tab visible.
5. Open production preview and confirm requests are same-origin, engine and WASM load, and no COOP/COEP headers are needed.

**Verification limitation:** the authoring environment had no npm network access, so dependencies could not be installed here and browser/engine integration and video recording could not be executed. Tests are supplied for local verification; source-only checks are not equivalent to a passing production build.

## Sources and licensing

- chess.js: https://github.com/jhlywa/chess.js (BSD-2-Clause)
- react-chessboard: https://github.com/Clariity/react-chessboard (MIT)
- Stockfish.js: https://github.com/nmrugg/stockfish.js (GPL-3.0; source and build instructions; version 18.0.8). Stockfish upstream: https://github.com/official-stockfish/Stockfish. When redistributing Stockfish binaries, meet GPL corresponding-source obligations; see the upstream project and copied notices.
- Opening data: https://github.com/lichess-org/chess-openings (CC0-1.0)
- Workflow inspiration: https://github.com/GuillaumeSD/Chesskit; no code copied.
- Original app code and SVG video pieces are supplied for use and modification. Third-party packages retain their own licenses.

## Version 2.0

Destination-square move badges on the board and video. Brilliant and Great are conservative custom heuristics: a sound accepted piece sacrifice shown in the PV, or a significant gap to the second-best equal-depth candidate. They are not Chess.com scores. Coaching adds geometric pin/skewer and king-pressure detection; these are motifs, not proof of a forced win. Video includes synthesized wooden-style impacts, event chimes, original procedural ambient audio, animated caption cards and independent volume controls. Optional Kokoro narration generates PCM in the browser; the first use downloads model assets from Hugging Face, may require substantial memory, and is disabled by default. Key moves hold longer to fit narration. Disable narration if your browser cannot load the model. No API key or backend. Existing GitHub Actions workflow builds and deploys main.

## Version 2.1
Manual Play branches from the selected position while keeping the imported game available with Back to PGN. New Game starts a standard board. Tap legal moves or drag pieces, choose promotion, review both sides automatically, and export your branch as PGN or video. Stockfish reviews pending positions while you play. Draw Attack uses two taps to annotate a position with a colored arrow, independently of engine recommendations; annotations clear on navigation and are not exported. Four original SVG classification styles and per-category symbol choices are saved in the browser and used in the board, move list, summary and video. These are original chess-review-style artwork, not Chess.com assets.

## Version 2.2
Classic Cburnett piece art is now the default; Chessnut is also available in Chess piece style. The same locally served SVG assets render both interactive board and exported video. Assets are prepared at install time from a pinned upstream revision. Choice persists locally. Artwork credits and licensing: public/pieces/ATTRIBUTION.txt. Neither set uses proprietary Chess.com assets.

## Version 2.3
Settings centralizes live audio, volume, classification sounds, selection sounds, arrow sounds, legal move markers, engine arrow visibility, piece and icon styles, and premove choices. Settings persist locally. Premove queues one move for a selected side while the other side is to move; the opponent still moves manually, then the queued move is revalidated with chess.js and executed only if legal. Remove Arrow deletes one annotation by endpoints; Remove Move asks confirmation before truncating the manual branch. Live audio is generated independently of video audio. Fixed prior piece-license download timeout by switching to GitHub's SPDX license text.

## Version 2.4
No automatic page scroll on move changes. Optional follow-current-move scrolls only the move list. Stable analysis status above the board, compact portrait and landscape layouts, current move/eval/loss strip, nearby coach feedback, collapsible arrow tools and centralized settings. Refined shared SVG badges with compact/default, standard and large sizes. Production workflow includes Chromium responsive smoke tests at five viewport sizes and a touch manual move/Stockfish badge test.

## Version 2.4.1
Start directly with a fresh manual chess game, no preloaded PGN or moves. The optional sample remains under PGN import. Browser smoke tests verify the empty move list and a legal first touch move from the default position.

## Version 2.4.2
Draw attack is directly accessible above the board. Swipe between squares using touch or mouse, see the arrow preview during the drag, and release to commit. Two-tap annotation and swipe-to-remove remain available. The annotation layer prevents board scrolling and piece movement only while drawing/removing. Browser smoke test covers touch swipe and preview.

## Version 2.4.3
Video audio uses the running Web Audio clock with scheduled move cues, a live signal check, an explicit recorder audio bitrate, and a mobile-friendly MP4/AAC preference with WebM/Opus fallback. Users can choose a format. The browser smoke test downloads real video files, verifies both streams with ffprobe and decodes the move-sound track with ffmpeg to detect silent output.

## Version 2.5
Select a move and use Analyze this move or Deep analysis (at least depth 20). Load PGN without automatic analysis or disable automatic manual analysis in Settings. Full game review fills missing moves. Improved engine-supported sacrifice detection considers near-best moves and delayed acceptance, and no longer penalizes known best/book moves for score noise. Brilliant remains an independent estimate, not the proprietary Chess.com algorithm.

## Version 2.6
Stockfish.js 19.0.1, single-threaded Lite (default) and Full (~94 MB, loaded on demand). Deep analysis uses Full at depth 22+ with targeted searchmoves for plausible sacrifices. Position-aware classification uses the public Lichess logistic win-chance curve and move-accuracy equation, with an independent arithmetic/harmonic game average and approximate rating-dependent sacrifice tolerance (PGN Elo, fallback 1500). This is not Chess.com CAPS2 or its proprietary rating model. Engine evidence and legal PVs are required; Brilliant is not guaranteed to match another platform. GPL source: https://github.com/nmrugg/stockfish.js/tree/v19.0.1.

## Version 2.6.1
Fix the evaluation heading overflow: only the chart SVG is full-width, not the heading icon. Perspective text wraps within the panel. Mobile toolbar, engine selection and dialog width constraints improved without disabling user zoom. Smoke tests measure the heading icon, perspective bounds, and viewport scale after actual analysis. Explicit video-format accessibility label repairs the prior browser test selector.

## Version 2.6.2
Multi-premove queue, up to 10 moves, with purple arrows, ordered chips, undo last and clear. Tap a projected future square to chain moves of the same piece. Only one move executes after each opposing move; illegal next move clears the remaining queue. This is manual analysis, not an online opponent or bot.

## Version 2.7
FEN import and export, custom position editor, all six FEN fields, validation, analysis and continuation from a custom starting position. PGN export includes the original FEN and SetUp tags. Tap an empty square when no move is selected to cancel queued premoves. Future projected piece squares remain selectable for chained premoves.

## Version 2.7.1
Chess.com-inspired premove state machine (independent implementation): five queued moves, red highlights, speculative recapture onto a friendly occupied destination, geometry validation and full legality revalidation after each opponent move. Tap queued origin or empty square to cancel, tap projected destination to chain, right-click board to clear. No chess clock is implemented. Source behavior: https://support.chess.com/en/articles/8562432-what-are-pre-moves-and-how-do-they-work.

## Version 2.7.2
Continue premoves from a projected future square. Select the original queued piece to revise its destination; choosing a different valid target replaces the full queue, repeating an existing pair cancels it, and an invalid destination clears it. A sixth valid premove is rejected without losing the existing five. Mobile tests cover recapture onto a friendly square, chaining, repeat cancellation and replacement.

## Version 2.7.3
Visual premove projection: pieces occupy future squares immediately, allowing tap or drag chains. Unlimited multi-premove count (no fixed cap). Repeated paths from projected positions remain valid chains; explicit revision from a vacated original square still supports repeat cancellation or replacing the queue. Opponent move switches to the true position for manual opposing moves. Preview is never sent to the engine or saved as PGN/FEN. Queue chips scroll to keep long lists compact.

## Version 2.8
Play vs local Stockfish 19 Lite: approximate target Elo 300–3200, White/Black/random, fresh game or current position. Reads native UCI Elo bounds at runtime and clamps strength; weaker beginner levels mix in randomized legal moves. Separate search worker and no live engine review during active bot play. Stop or finish, then analyze the game. Multi-premove queue works for the human side. Estimated game Elo per side uses an independent uncalibrated move-quality heuristic, omitting book/forced and most already decided positions; minimum eight eligible moves, broad illustrative range, separate imported PGN ratings. Not actual player Elo, not Chess.com Game Rating, and not a calibrated statistical estimate.

## Version 2.9
Cinematic Shorts is an independent 9:16 Canvas template alongside Clean Review. Grayscale board, smooth camera focus, cyan Brilliant glow and piece pop-out/rotation, Great/Blunder/Mate effects, particles, animated move captions, tactical intro and ending hold. Automatic highlights selects a contiguous window of up to 16 plies around the strongest classified event, or export full game. Speed, intensity, title, watermark, captions, 30/60 FPS target. Actual FPS depends on device and browser. Existing optional synthesized sound effects; music and narration default off on selecting cinematic. All rendering stays local. No copied reference footage, music, watermark or AI video API. Tests cover timeline and drawing paths and a real portrait muxed file.

## Version 2.10
Smart Highlight Selector (default Cinematic Shorts clip scope): Brilliant, Great, Sacrifice candidates and Checkmate selected by default, five individual half-moves (plies) of context on either side, optional Blunder/Mistake. Uses actual review/engine evidence, merges overlapping/adjacent ranges, preserves game order, no duplicate moves. Event checkboxes, clip start/end selectors, add/remove/merge, selected-range timeline, board preview and estimated runtime. Multiple separated clips receive a 600 ms jump transition and correctly indexed audio/narration. Empty selection blocks export; manual clips and previous Quick highlight and Full game modes remain available. Sacrifice recognition is heuristic, not guaranteed. Changes to automatic filters rebuild manual edits, clearly noted in the UI. Unit and portrait export tests cover selection and merging.

## Version 2.10.1
Video downloads use the rendered title (custom or automatic) and the device-local download timestamp, formatted Title_YYYY-MM-DD_HH-mm-ss.ext. Unsafe filename characters are sanitized; repeat downloads with the same title and extension in the same second receive a numeric suffix in the current page. Clean Review now has an optional editable intro title. Original export codec determines extension.

## Version 2.10.2
Blank video titles are resolved locally from actual exported moves, Stockfish review classifications, legal positions and sacrifice evidence. Titles include piece/action and SAN. Custom titles override suggestions. Both templates show the resolved title before recording and store that same title for timestamped downloads. No LLM, external generative AI API or additional model for title generation. Existing Stockfish uses NNUE; optional Kokoro narration remains an on-device speech model.

## Version 3.0
Cinematic Impact Engine: Viral Edit is the default visual preset; Aggressive, Cinematic Impact and Original Cinematic are alternatives. Actual legal board positions determine attacks, checks and potential forks. Fast setup, anticipation hold, accelerated piece motion, ghost trails, knight hop, camera punch/tilt, impact particles/rings, tactical target lines and synchronized optional original bass hits. Smart highlights and title-based downloads retained. Effects are procedural and bounded; no external video or music, no beat-sync yet. Fork/sacrifice recognition is heuristic. Device frame rate varies.

## Version 3.1
Cinematic Animation & Music Studio: original synthesized Dark Phonk (140 BPM) at 40% by default, plus Epic Battle, Suspense, Trap, Cyberpunk, Brazilian Funk-inspired, Emotional Cinematic and Ambient. Optional local music upload (30 MB, 10-minute decoded limit), 8-second preview, manual BPM and offset for uploaded audio. Beat grid aligns impact landing times (half beats for setup), independent mix and bass drop on brilliant/mate. Optional deterministic piece/action variation: shatter, slash, rail streak, lightning, orbit, x-ray targeting, knight hop and symbolic king collapse. Original Cinematic retains old visual motion; clean template retains its own audio controls. No samples or external music API. Copyright claims are not guaranteed against; user uploads require rights. Audio decode, actual FPS and synchronization depend on device/browser. Tests include procedural tracks and real muxed SFX-only, music-only and uploaded audio exports.

## Version 3.2
Smart Threat Visualization: red opponent attacks, gold opportunities, cyan brilliant-side candidates, green existing engine suggestion. Direct attacks, check, fork candidates, absolute pins, discovered attacks. Board arrows capped at four and suppressed in bot games, projected premoves, drawing and piece selection. Legal-move preview and up to 12 Stockfish PV plies in an independent mini board; no game mutation. Cinematic export has independent threat toggle and up to three position-derived arrows per move. These are heuristic geometric threats, not engine-certified wins; opponent-side pseudo-attacks are filtered for absolute pins but not a full legal search. Video retains music and original presets.

## Version 3.3
Compact Smart Analysis / Threats opens an independent interactive board, with correctly cased piece asset filenames and SVG overlay arrows on both boards. Play a hypothetical legal move, then a separate local Stockfish MultiPV engine returns up to three distinct replies. Auto-play, pause, replay, individual plies, final position, and reset. Training Elo suggests 4/6/8/12 reply plies and search depth 12/14/16/18; override playback length. These are teaching presets, not calibrated player strength. Actual PV may be shorter. Evaluation is for the engine line, not an assured game outcome. Original game stays unchanged. Terminal positions end immediately.

## Version 3.4
Adaptive Beat Sync (default) adjusts only the travel duration of nearby tactical impacts within strict bounds; quiet moves are not quantized and music never inserts additional waiting or stretches the video. Strong beats preferred for major moments when reachable, otherwise retain natural timing. Legacy strict synchronization remains selectable. Smooth motion uses continuous ease-in/out and major-move speed ramps, shorter anticipation holds, and smooth camera transitions. Frame rendering is paced to selected FPS, progress updates only on percentage change, static board and gradients cached, piece assets rasterized once, reduced trail/particle work in 720p/60 FPS. Optional 720×1280 mobile export retains 1080×1920 default. Real-time browser capture can still drop frames on slow hardware; 60 FPS is a target, not a guarantee. Prior Smart Analysis and audio presets preserved.

## Version 3.5
On-demand Why Brilliant/Great/Best/Excellent/Blunder/Mistake/Inaccuracy under the main board. Uses the recorded move and saved evaluations from before/after, including sacrifice evidence when available, and compares up to three distinct legal variations (played continuation, best defense/punishment, alternative). No preview board or extra engine worker is mounted until opened; only searches missing lines, closes on unmount. Playback, arrows, Elo-based continuation horizon and final material/mate/draw summary. Book and Good excluded. Lines and move classifications remain heuristic, not guaranteed outcomes. Includes V3.4 renderer initialization fix and all prior features.

## Version 3.6 — Advanced Creator Studio (free beta)
Quick Generate keeps automatic settings; Advanced Editor for Cinematic Shorts enables five board themes, custom colors, caption and headline size/position, visibility controls, camera styles, global and per-move effects, trails, clip transitions, intro/outro/clip gaps, bitrate, move duration/freeze/caption/mute controls, a beat-grid timeline and silent low-resolution interactive Canvas draft. Same timeline/renderer used for draft and export; audio/narration in final recording. Local saved presets store reusable global visual/audio settings (not uploads or per-game edits). Per-move overrides keyed by actual legal position and move, cleared on game change. No paid gating, account or additional backend. Original Clean Review and Quick mode remain. Advanced effects are 2D simulations. Frame-by-frame encoding, automatic BPM detection, full waveform trimming, additional aspect ratios and puzzle/educational templates are future work.

## Version 3.7 — Action & Learning Motion
Cinematic Shorts with Quick Generate and a quick highlight clip is the default editor; Clean Review and Smart Highlight Selector remain available. Full action animation default: continuous board drift/tilt/recoil, lifted piece movement, contact shadows, capture knockback or shatter, expanding square pulses, energy arcs, existing lightning/king-collapse and synthesized impact audio. Independent piece speeds Very Slow (950/1350ms), Slow (650/900ms default), Normal (360/600ms), Fast (220/350ms) for quiet/tactical moves. Learning hold defaults to 350ms, adjustable 0–2s. Scene duration extends when necessary; explicit per-move duration overrides. Adaptive beat sync can adjust tactical travel within bounds without adding waiting and reserves landing study time when possible. Strict sync retains its legacy timing. All 2D effects are illustrative, not changed chess moves. Mobile rendering remains real-time; slower devices can use 720p/30fps. Existing advanced controls and local presets retained, including new speed settings.

## Version 3.8 — Broadcast Video Layout
Video orientation independent of main board: White at bottom (default), Black at bottom, or Match main board. Both templates and cinematic draft/highlight previews use the selected orientation. Portrait broadcast layout: persistent title, dynamic event heading, color-labeled player cards with PGN rating when available, active side marker, centered board in a reserved portrait safe frame, move SAN/classification, White-relative evaluation with explicit leader and horizontal balance bar, caption/progress/credits. Full board framing limits camera scale and tilt to preserve visible squares; optional Dynamic close-ups retains stronger cropping within the board area. Player label visibility and other creator options preserved. Orientation/framing saved in reusable presets. No invented ratings or evaluations. Clean review retains separate intro and existing board layout with side-labeled names.

### 3.8.1 — Symmetric edge-to-edge portrait
Full board mode uses the exact 1080px canvas width and center x=540, without camera translation, rotation or scaling that would create unequal margins or crop squares. Piece animation, impact overlays and audio remain; Dynamic close-ups retains camera motion. Player cards have equal 32px side margins, with reserved vertical space for title, SAN, evaluation and captions.

## 3.9 — Classification Studio
Original Studio Prism SVG badges, ten classifications, visibly distinct Excellent/Good, optional previous icon styles. New Miss classification uses a conservative independent heuristic (non-best, engine-supported winning position or forced mate lost, substantial estimated chance loss, without falling into a clearly losing position); not Chess.com's proprietary rules. Miss participates in summaries, explanation, sound, highlights and video. Official brand assets are reference only; no third-party logo or artwork copied.

## V4.0 — Smart Effects Studio (Free Beta)
Selective Cinematic is the default: ordinary captures/checks/moves use smooth travel and wooden sound; dramatic effects only for Brilliant, Great, Blunder, mate and engine-supported tactical candidates. Per-trigger configurable effects, zoom, duration, shake, slow motion, freeze and intensity; Minimal, Selective, Tactical, Full and Custom profiles; reusable local presets. Motifs: new fork, discovered attack, absolute pin, skewer, double check, evidence-backed sacrifice and strong promotion, with saved Stockfish score gates and a limited PV-matched setup tag. Geometric motifs are candidates, not mathematical proof; no invented moves. Temporary selected camera zoom returns to edge-to-edge board. Individual move effect overrides remain. Audio impacts follow selected rules. Existing real-time encoder remains; offline rendering/file integrity work is separate.

### 4.0.2 — Supported Node runtime
CI build and local development target Node.js 24 LTS (`nvm use` with the included `.nvmrc`). Checkout, setup-node, configure-pages, upload-pages-artifact and deploy-pages use updated releases. Existing functional and UI tests remain required before publishing. Transitive package deprecation warnings are separate from the GitHub Actions Node runtime.

### 4.0.3 — Balanced default video movement
Default piece speed is Normal (360ms quiet / 600ms tactical base travel), with Balanced scene pacing and 350ms learning hold. Slower speeds remain selectable. Selected smart effects, explicit duration overrides and beat synchronization can adjust the actual timing.

## V4.1 — Performance & Appearance
Lazy-load video rendering, advanced editor, highlight selector, FEN editor and move explanations; lightweight clip selection for titles; memoized move rows/summary and icon context; bounded exact-history engine cache (256 in-memory entries, engine/depth/search-specific, cloned); cached tactical geometry and music, binary timeline lookup. No changes to default analysis depth or video quality. Light/Dark app switch in header and Settings, stored locally; video palette remains separate. Browser rendering remains real-time; performance improvement must be verified through actual measurements.

### 4.1.3 — Recording metadata validation
Finalize MP4/WebM recordings using lazy-loaded Mediabunny container conversion and verify track timestamps and finite metadata duration before exposing the download. Reject interrupted/missing-track outputs instead of fabricating duration. Existing browser real-time capture remains; finalization uses browser memory and may be constrained on low-memory devices. UI smoke tests independently compare ffprobe container duration against encoded packet timestamps and check decoded audio. Correct theme smoke test to wait for the actual dataset state rather than document-root element visibility.

## V4.2 Precision rendering
Fixed 30/60 FPS offline canvas encoding and offline audio mix; MP4/AVC/AAC or WebM/VP8 or VP9/Opus. Every encoded timestamp, frame count, audio/video track duration and metadata checked before download. No real-time fallback. Ten-minute clip limit bounds memory. Existing video effects retained. CI verifies actual exported video packet spacing and audio with ffprobe/FFmpeg. Browser codec support required.

## V5.0 — Local Chess Academy (Free Beta)
Lazy-loaded Academy. Build-time streaming import of 50,000 popular Lichess CC0 puzzles, legal sequence validation, 250-puzzle packs, five rating bands, adaptive selection, rated/practice, themed middlegame/endgame drills, six curated opening lines, hint/solution, local Elo-style rating and XP/levels, IndexedDB history and pack cache, JSON backup. No accounts or cloud database. Progress per browser. Rating is independent, not official. Starter trainers are not full strategic coaching or endgame tablebases. Build requires the public Lichess puzzle dataset. CI checks library and persistence before publication.

## V5.1 — Guided Academy
Puzzle setup and opponent replies are separate legal plies with adjustable delay (normal 950ms, slow 1500ms, fast 400ms), input locked until reply. Last move SAN, checked king red, optional geometric tactical overlays for actual played moves (fork, pin, discovered attack, attack); no future solution arrows. Opening trainer defaults to guided step-by-step lessons for both sides, previous/next/restart, then unlocks practice after complete walkthrough. No rating or XP for simply viewing lessons; clean practice earns mastery XP.

## Version 5.2.0 — Opening Coach Update

- Expanded six opening lessons with 53 original move-by-move annotations for both sides, strategic plans and common mistakes.
- Learn mode explains the repertoire before practice; includes Wikibooks Chess Opening Theory as further reading.
- Coaching is bundled locally, without a paid AI API. Automated coverage tests verify alignment of annotations and legal lesson frames.

## Version 5.3.0 — Universal Tactical Lines

- Shared geometric pin and skewer metadata includes attacker, primary target and rear target. Rear targets are conditional, not direct captures.
- Manual analysis, Smart Analysis, Academy, clean and cinematic video overlays draw the full line and highlight the involved squares. Existing video effect rules and board settings still apply.
- Regression tests reproduce the 28...Bg6 queen-to-knight skewer and relative pins.

## Version 5.4.0 — Super Video Action Pack

- Dedicated Super Video tab with automatic Action Highlights (up to three chronological tactical clips) and Full Gameplay (every ply).
- Original Canvas action effects: 360-degree attacking-piece spins, neon trails, capture shatter, impact camera, full tactical lines, highlights, legal engine reply ideas and contextual captions. Tactical rays are shown after camera returns to full board.
- Mobile default 720p/30 fps; optional 1080p/30 and 1080p/60. Local rendering still depends on hardware, memory and browser codec support. Existing Clean and Cinematic styles remain available.
- Concept references: Pawnimation, Chess Animator, Manim Chess and Chessmen; no third-party project code copied into this release.

## Version 5.4.1 — King-first checkmate visualization

- Shared actual check arrows take priority over geometric threats; all checking pieces are shown in double check. At checkmate, suppress secondary threat and engine follow-up arrows.
- Cinematic and Super Video draw checker-to-king arrows independently of optional action effects; Clean Video and Academy also use actual checking rays.
- Recognize classical back-rank mate with own pieces blocking all forward escape squares. Regression position: 21...Rxe1# with black rook e1 and white king g1.

## Version 5.5.0 — Professional Responsive Workspace

- Desktop: collapsible module sidebar, larger adaptive board, adjustable board/inspector proportions, board focus mode and tabbed analysis inspector.
- Mobile: board-first portrait layout, adjacent move navigation, larger touch controls, compact header and organized Moves / Engine / Accuracy panels. Landscape retains a two-column board and review layout.
- Move coach and evaluation graph stay accessible, existing game, academy and video features remain intact. Light and dark themes supported.
- Responsive smoke checks cover phone, landscape and desktop sizes through 1920×1080, inspector switching, sidebar collapse and board resizing.

## Version 5.8.0 — Advanced Annotation Engine

- Independent rating-sensitive expected-score model, inspired by Chess.com's published Classification V2 criteria; proprietary coefficients and CAPS2 are not reproduced. PGN ratings take precedence over configurable unrated Elo (default 1500).
- Contextual Great Find reasons: saving move, winning opportunity after an opponent error, or only good move. Miss uses the prior position when available. Brilliant requires evidence of a material offer that survives engine scrutiny; endgame sacrifices require clear alternative separation.
- Selective Stockfish verification is enabled by default for plausible special annotations: at most two deeper position searches and one targeted capture search per candidate, with up to three candidate captures. Automatic added search depth is capped at 22; explicit higher analysis depths are preserved. Normal positions remain at selected depth. Disable verification in Settings on slow devices.
- Manual game, imported PGN and single-move analysis use the same annotation logic; deeper evidence is retained for Move Coach and Why Move, and labels feed video exports. The overview graph can retain its original shallower evaluations.
- Accuracy aggregation remains the existing independent formula; no claim of matching Chess.com annotations or ratings exactly. New automated tests use synthetic engine scores to validate decision rules; empirical calibration against annotated game data is still needed.

### Adaptive soundtrack (v5.9.0)

Video audio now defaults to Adaptive Cinematic, an original four-layer score (melody, bass, drums and tension). Intensity follows the rendered game’s annotations, captures, checks, attacking signals and evaluation swings. Key moments get a pre-landing build; instrument transitions follow the beat with smooth fades and a cooldown between accents. Narration ducks the score; the ending fades out. This is separate from move/beat synchronization. It applies to Clean, Cinematic and Super Video exports.

In Video format & audio, toggle **Adaptive soundtrack** or use **Preview gameplay score (20s)** to hear the beginning of the selected video timeline (without narration). Older presets and single-track uploads use adaptive volume; select **Upload layered music stems** for actual recorded instrument layers. Supply four aligned loops from the same track (melody, bass, drums and tension), with matching length, 1–120 seconds each, at most 60 MB combined, and enter the track BPM. Only use recordings you have permission to use. Uploads stay on the device and are excluded from saved creator presets. Built-in audio remains original synthesis; no commercial recordings are bundled.

### Recorded EDM and feedback-directed edits (v5.10.0)

Festival EDM is the new default: a bundled, recorded CC0 excerpt of Fupi’s “Espelhar”, with native melody, drums and bass. The build phrase leads into the drop at the strongest eligible feedback in the rendered timeline. Brilliant ranks above Mate and Great; blunders and mistakes are not chosen as celebratory drop targets. A 20-second preview centers on the chosen move. Original playback and +3/+6 dB bass options are available. Credits and original source are in `public/music/CREDITS.md`. This is not an NCS release.

For uploaded recordings, enable drop matching and enter the drop timestamp (0 estimates an energy transition; audition and adjust). Respect the track’s own use and modification terms; NCS discovery and policy links are in the editor. Built-in synthetic presets and stem uploads remain available.

Animation variation now selects treatments by feedback first. Ordinary feedback stays restrained; Brilliant and Great get distinct reveals; Inaccuracy/Mistake show warnings; Blunder/Miss show warning/alternative-line treatments; Mate gets a finale. Recent treatments are avoided. Custom rules and explicit move effects remain authoritative, and disabling variation restores the legacy selection. Super Video no longer spins every attacking piece or stacks all shockwave layers on each move. The intro shows the starting position instead of replaying the peak move before its actual occurrence.
