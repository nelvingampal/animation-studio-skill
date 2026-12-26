# Cartoon Animation Studio

Narration quota failures show the provider-reported daily allowance and retry delay. Completed speech clips are cached per project, script line and voice settings so retrying after a quota reset reuses finished scenes.


## AI Studio workspace

The local launcher opens Projects. Create a project, edit its scenes in Content Studio, and choose Send to Video Studio. The timeline supports your own images, narration, music, captions, transforms and a real-time video export. Projects and imported media persist in this browser profile. Select Audio for Gemini narrators or a consent-verified personal voice. Usage displays provider-reported account windows and a link to the API project dashboard. In Video Studio choose AI Gen to direct and render a real cartoon. Production activity shows timestamped events, cast/render previews, shot decisions, sound placements and the finished MP4. Audio offers all 30 prebuilt Google TTS voices, tone search and a spoken sample. Content Studio uses the built-in v34 workflow. Request ten topics or enter your own, compare three treatments and select one to write the timed script and visual directions. Choose Prepare narration when ready. Generate the voice scene by scene or upload a recording, listen, then continue to Video Studio. Generated scene durations come from the audio samples. Uploaded recordings use estimated scene boundaries. Script changes require renewed narration confirmation. AI Gen has illustrated style choices, camera and lighting controls and up to 1080p output.

## Production on your laptop

Open Animation Studio and paste a script or finalize one in Content Studio. The production form selects Antigravity and Codex cut review when the Google CLI is installed. Start sends the timed story to your signed-in Google plan for direction and Smart FX. AI credit overages are disabled on that CLI invocation. Review uses the local Codex CLI after checking included allowance. With spendable credits or unavailable quota information, Studio skips the model call. Local direction and uploaded recordings also work offline. Choose a sound cue in the Audio inspector to listen, replace, move or remove it before rendering a new version.

For optional narration, open **Generate narration with Gemini**, confirm that the API project has billing disabled, enter the key, and generate the track. Windows protects the saved key for your OS account. Only the speech request uses this key. Final pricing and quota eligibility are controlled by Google.


## Your topic or 10 suggestions • v0.14.3

Choose **May topic ako** to type your own idea. Or choose **AI ang mag-suggest** and click **Suggest 10 topics**. Leave category and theme blank for a mixed list. Pick a numbered card to fill the editable topic. Return to the saved list anytime in the same draft. Only the topic request goes to Codex when you click Suggest. Writing a script is a separate opt-in. The offline story angles use local templates.

## Script ko and the live editor · v0.10

1. Open **Content Studio → Script ko**. Select any of the 160 v34 categories or use your topic. Choose the duration, language, format and style. Full Mode guides you through channel identity, category, length, language, style, topic, format and review. The 10 offline story angles are writing prompts. Enable AI assistance only for explicit model requests.
2. Set **Story flow**. Choose a preset, or use **Custom** and enter one section per line, optionally with start times such as 00:00 Hook, 00:03 Flashback, 00:18 Twist and 00:26 Ending for a 30-second reel. Choose **Apply timing** when changing an existing draft. Type, paste or import your own spoken lines, then finalize. Use **Copy writing brief** to bring your plan to another editor. A manual draft and local timing incur zero AI writing calls.
3. Watch the production desk as frames render. Click or scrub the ruler, choose a shot, and adjust staging, camera, expression or text. Zoom the timeline or drag an SFX or music clip to change its start. The mix waveform reflects the last rendered track. Play cut plays the encoded MP4. Pending edits apply on **Render new version**. Previous exports are available from the version picker.

## Write and animate

1. Open **Start Animation Studio.cmd** on the laptop. Choose **Content Studio** for the v34 script editor. Try the sample, paste your narration, or use Quick Mode or Full Mode with 160 categories. Try “30 seconds | Taglish | May kumatok sa pinto ng batang mag-isa sa bahay”. Edit the timestamped lines. Post copy, hashtags and research stay in the script workspace. Drafts are saved in the current browser and local address.
2. Choose **Finalize & animate** to transfer the title, narration, duration and available scene directions. Scripts over five minutes are split into selectable parts. You can also open Animation Studio and paste a script directly. Pick a cartoon style, attach your recording and upload your own music if desired. **Smart SFX** uses a local phrase classifier and 12 AI-generated effects. Listen, mute matches or place cues by time. **Manual** uses custom placements and your effects files. **Off** skips separate effects and preserves an uploaded mix. A voice recording takes priority over draft timecodes.
3. Click **Start production** once. Watch the character portraits, storyboard stills, shot thumbnails, real rendered frames, encoding and checks. Open **Cast** to customize supported characters. Click a shot to edit its location, camera, action and lighting. **Audio** edits cue timing and levels. **Script** edits caption text.
4. Get the MP4 and optional SRT in the same page. **Render new version** saves another cut and keeps earlier exports. Reopen a saved production via **Projects** after refreshing the browser.

The browser talks to the renderer on this computer over loopback. Keep the laptop awake and the local service running during production. Rendering and audio uploads stay local. Project records live in `projects/web-<id>/` and exports in `output/web-<id>/v<version>/`. One production runs at a time, up to 5 minutes and 96 MB of uploads. The local storyboard uses script cues, timed phrases and the existing rigs and sets. It can misinterpret a line, so use the inspector to adjust staging. When voice alignment is estimated, listen through the cut before publishing. The technical checks cover the encoded file. Web rendering runs in a desktop browser on the computer with the local engine installed.

**Writing connection.** AI generation, ideas, scenes and revisions send the brief and relevant draft text to OpenAI using your signed-in Codex CLI on request. Research is optional. See the [Codex CLI guide](https://developers.openai.com/codex/noninteractive/). The manual editor and local effects work without a writing account.

## Agent chat

Invoke `animation-studio` and send **Start** for a guided chat workflow. Use the web form directly when you prefer to paste a script and watch the local render.

## Windows local installer

Extract the installer ZIP and double-click `Install Animation Studio.cmd`. It installs the app in `Documents/Animation Studio` under your Windows profile, copies Agent Skills into the local skill folders, creates an optional Animation Studio desktop shortcut, and checks the local engine. The viewer can be opened on demand. Choose a project and use **Preview stills** or **Render MP4**. No GitHub clone is required. `Repair Animation Studio.cmd` checks and repairs missing libraries. The installer builder is `python scripts/build-local-release.py --out <filename.zip>`; run `npm ci` before bundling dependencies.

## Normal chat production

Attach your script and audio in an AI conversation and say: **Use animation-studio. Make a complete original cartoon from this script and narration.** The agent measures the narration and offers a [production choice card](.agents/skills/animation-studio/references/creative-brief.md) for duration, cartoon style, directing, lighting/shadows, sound treatment and delivery, unless choices are already supplied. It then prepares the local job, authors the scene and multi-track sound plan, renders and delivers the video. You do not need to open the viewer or choose settings. The agent uses the [intake workflow](.agents/skills/animation-studio/references/intake.md).

## Start from source

Requires Node.js, Python 3 with Pillow, FFmpeg/FFprobe and Chromium for Playwright. Run from the checkout:

```sh
npm ci
npx playwright install chromium
npm start
```

Open http://127.0.0.1:5200 and select a cartoon style. Inspect reusable cast, sets, poses, expressions, shot, camera movement and lighting. Use the desktop export panel to render a saved silent project, view the completed video and open the actual QA report. The original demo is preserved. On Windows, set `PLAYWRIGHT_SKIP_BROWSER_GC=1` when installing Chromium if you need to preserve other versions. Set `STUDIO_PYTHON` if your Python executable has a nonstandard name.

## Cartoon styles

- 2D stick and illustrated cutout using orthographic sets.
- 2D registered frame-sequence animation with artist-authored image support and 60 original demo drawings.
- 2.5D illustrated puppets in 3D sets, with directional cast shadows.
- Faceted low-poly, original game-inspired blocky and voxel 3D.
- Cel-shaded, clay-inspired and rounded 3D prototypes.

Seven reusable sets (street, room, court, school, market, office, terminal), up to four characters, 18 actions, nine expressions, eight carried props, five lighting presets, ten camera presets and seven camera moves. Rigged styles include within-shot acting beats, planted-foot IK, single-prop handoffs, outfits, hairstyles, and manual mouth cues. Close shots and inserts check the intended subject. Detailed studio-quality rigs, cloth physics, realistic people and automatic phoneme lip sync are outside these procedural prototypes.

[Research and references](RESEARCH.md) · [Canonical Agent Skill](.agents/skills/animation-studio/SKILL.md) · [Style reference](.agents/skills/animation-studio/references/styles.md) · [Scene schema](.agents/skills/animation-studio/references/production.md).

## Agent compatibility

The same `animation-studio` Agent Skill includes the [unified options](.agents/skills/animation-studio/references/options.md) for all styles, lighting, shadows, camera, acting and outputs. A self-contained portable package can be built with `python scripts/build-agent-skill.py --out animation-studio.zip`. Extract the skill folder into the target agent's supported skill location, then invoke the skill with script and narration. Its `scripts/ensure-runtime.mjs` locates or installs the included engine without a GitHub clone. See [portable setup](.agents/skills/animation-studio/references/portability.md).

- Codex and Google Antigravity: `.agents/skills/animation-studio/SKILL.md`, with `AGENTS.md` for repository routing.
- Claude Code: `.claude/skills/animation-studio/SKILL.md` links to the canonical workflow; `CLAUDE.md` supplies repository routing.
- Other agents: explicitly read the canonical `SKILL.md` and use the same CLI. A compatible runtime, dependencies, and tool permissions are required. The renderer is independent of the agent vendor.

Keep the canonical manifest and references together. From the checkout run `node scripts/install-skill.mjs all` to install shared global `.agents`, Codex and Claude skill copies with an installation-local checkout locator. Use `codex`, `agents` or `claude` to select one target. Re-run it after updating the repository. Alternatively open the repository directly, or set `STUDIO_ROOT`. The HTTP server binds to loopback.

## Render and review

```sh
npm run check
node src/verify-styles.mjs
node src/verify-production.mjs
node src/render-all-styles.mjs --width 270 --height 480
node src/render.mjs --plan projects/styles/illustrated-25d/scene.json --out output/style-demo --width 270 --height 480 --stills-only
node src/render.mjs --plan projects/styles/illustrated-25d/scene.json --out output/style-demo --repair
```

For production use `projects/<slug>/scene.json` and a unique output. `--voice path/to/audio.wav` is required for voiceover mode and must match scene duration. Default resolution is 540×960; use `--width 1080 --height 1920` for full vertical. Try `--gpu` for the normal Chromium backend and benchmark before long renders. Output stages create preview, technical reports, H.264 MP4, AAC if provided, visible captions and timed SRT if enabled, and an encoded contact sheet. Original demo remains compatible with `npm run preview` and `node src/render.mjs --repair`.

Inspect actual visuals and motion alongside technical QA. Optional `--music` and `--sfx` mix supplied tracks with the narration. Speech generation and automatic phoneme alignment require external tools.

Dependencies are locked. [Three.js](https://threejs.org/docs/) · [Playwright](https://playwright.dev/docs/library) · [Agent Skills standard](https://agentskills.io/home).

## Preview galleries

[Style gallery](docs/style-gallery.jpg), [camera/lighting gallery](docs/direction-gallery.jpg), [story gallery](docs/story-gallery.jpg), and [actual demo MP4s](docs/demos/) show local renderer output. The original demo clips are silent.


[Verification report](docs/verification.md) records actual tests, visual findings and cross-agent limits.

The original [Ang Munting Liham](projects/story-demo/brief.md) plan demonstrates the story workflow. Preview it with `node src/render.mjs --plan projects/story-demo/scene.json --out output/story-demo --width 360 --height 640 --stills-only`.

Google quota messages show the reported allowance, not successful output counts. The narration panel estimates new requests using local scene caches and honors provider retry waits across reloads.
