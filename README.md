# Animation Studio Skill

Google narration errors show daily request limits and the advised retry time. Finished scene recordings are cached locally and reused after retries and reloads.


Prepare narration after script approval, then continue to Video Studio. Generated speech is measured scene by scene, saved with the project, and used as the timing master. Script changes reopen narration preparation. Uploading an existing recording uses estimated scene boundaries.


Content Studio now suggests topics, analyzes your choice and writes a timed script when you select a treatment. Send to Video Studio starts the handoff. AI Gen includes visual style previews, camera moves, lighting and Full HD 1080p cartoon rendering.


## AI Studio workspace

The local launcher opens Projects. Create a project, edit its scenes in Content Studio, and choose Send to Video Studio. The timeline supports your own images, narration, music, captions, transforms and a real-time video export. Projects and imported media persist in this browser profile. Select Audio for Gemini narrators or a consent-verified personal voice. Usage displays provider-reported account windows and a link to the API project dashboard. Video Studio can run an Antigravity-directed cartoon and show live production events, shot decisions and sound placements. Choose from 30 Google prebuilt voices and audition a line in Audio.

## Production on your laptop

Open Animation Studio and paste a script or finalize one in Content Studio. The production form selects Antigravity and Codex cut review when the Google CLI is installed. Start sends the timed story to your signed-in Google plan for direction and Smart FX. AI credit overages are disabled on that CLI invocation. Review uses the local Codex CLI after checking included allowance. With spendable credits or unavailable quota information, Studio skips the model call. Local direction and uploaded recordings also work offline. Choose a sound cue in the Audio inspector to listen, replace, move or remove it before rendering a new version.

For optional narration, open **Generate narration with Gemini**, confirm that the API project has billing disabled, enter the key, and generate the track. Windows protects the saved key for your OS account. Only the speech request uses this key. Final pricing and quota eligibility are controlled by Google.




## Your topic or 10 suggestions • v0.10.1

Choose **May topic ako** to type your own idea. Or choose **AI ang mag-suggest** and click **Suggest 10 topics**. Leave category and theme blank for a mixed list. Pick a numbered card to fill the editable topic. Return to the saved list anytime in the same draft. Only the topic request goes to Codex when you click Suggest. Writing a script is a separate opt-in. The offline story angles use local templates.

## Script ko and the live editor · v0.10

1. Open **Content Studio → Script ko**. Select any of the 160 v34 categories or use your topic. Choose the duration, language, format and style. Full Mode guides you through channel identity, category, length, language, style, topic, format and review. The 10 offline story angles are writing prompts. Enable AI assistance only for explicit model requests.
2. Set **Story flow**. Choose a preset, or use **Custom** and enter one section per line, optionally with start times such as 00:00 Hook, 00:03 Flashback, 00:18 Twist and 00:26 Ending for a 30-second reel. Choose **Apply timing** when changing an existing draft. Type, paste or import your own spoken lines, then finalize. Use **Copy writing brief** to bring your plan to another editor. A manual draft and local timing incur zero AI writing calls.
3. Watch the production desk as frames render. Click or scrub the ruler, choose a shot, and adjust staging, camera, expression or text. Zoom the timeline or drag an SFX or music clip to change its start. The mix waveform reflects the last rendered track. Play cut plays the encoded MP4. Pending edits apply on **Render new version**. Previous exports are available from the version picker.

## Write and animate

1. Open **Start Animation Studio.cmd** on the laptop. Choose **Content Studio** for the v34 script editor. Try the sample, paste your narration, or use Quick Mode or Full Mode with 160 categories. Try “30 seconds | Taglish | May kumatok sa pinto ng batang mag-isa sa bahay”. Edit the timestamped lines. Post copy, hashtags and research stay in the script workspace. Drafts are saved in the current browser and local address.
2. Choose **Finalize & animate** to transfer the title, narration, duration and available scene directions. Scripts over five minutes are split into selectable parts. You can also open Animation Studio and paste a script directly. Pick a cartoon style, attach your recording and upload your own music if desired. **Smart SFX** uses the selected director and a bank of 12 effects. Listen, mute matches or place cues by time. **Manual** uses custom placements and your effects files. **Off** skips separate effects and preserves an uploaded mix. A voice recording takes priority over draft timecodes.
3. Click **Start production** once. Watch the character portraits, storyboard stills, shot thumbnails, real rendered frames, encoding and checks. Open **Cast** to customize supported characters. Click a shot to edit its location, camera, action and lighting. **Audio** edits cue timing and levels. **Script** edits caption text.
4. Get the MP4 and optional SRT in the same page. **Render new version** saves another cut and keeps earlier exports. Reopen a saved production via **Projects** after refreshing the browser.

The browser talks to the renderer on this computer over loopback. Keep the laptop awake and the local service running during production. Rendering and audio uploads stay local. Project records live in `projects/web-<id>/` and exports in `output/web-<id>/v<version>/`. One production runs at a time, up to 5 minutes and 96 MB of uploads. The local storyboard uses script cues, timed phrases and the existing rigs and sets. It can misinterpret a line, so use the inspector to adjust staging. When voice alignment is estimated, listen through the cut before publishing. The technical checks cover the encoded file. Web rendering runs in a desktop browser on the computer with the local engine installed.

**Writing connection.** AI generation, ideas, scenes and revisions send the brief and relevant draft text to OpenAI using your signed-in Codex CLI on request. Research is optional. See the [Codex CLI guide](https://developers.openai.com/codex/noninteractive/). The manual editor and local effects work without a writing account.

## Agent chat

Invoke `animation-studio` and send **Start** for a guided chat workflow. Use the web form directly when you prefer to paste a script and watch the local render.

[Download the portable skill](https://github.com/nelvingampal/animation-studio-skill/releases/latest/download/animation-studio.zip) · [Watch Sulat ni Milo](sample/Sulat%20ni%20Milo.mp4) · [Read the skill](animation-studio/SKILL.md)

![Cartoon style examples from Animation Studio](animation-studio/assets/studio-runtime/docs/style-gallery.jpg)

## Windows installation

1. Click **Code → Download ZIP**, then **Extract All**.
2. Double-click **Install Animation Studio.cmd** in the extracted folder. It installs the studio in your Documents folder, registers the skill for Codex, Antigravity's shared skills directory and Claude Code, and checks the renderer.
3. Open a fresh agent chat with local file and terminal access. Attach your script and narration, plus any separate sound files or your finished mix.

> Gamitin ang animation-studio skill. Sukatin muna ang audio at ipakita ang duration choices. Mag-recommend ng cartoon style, camera, lighting, shadows at audio mix para sa script ko. Hintayin ang pili ko bago mag-render.

The local engine requires Node.js 20+, npm, Python with Pillow, FFmpeg, FFprobe and Chromium. Setup can download missing libraries and Chromium. Local word alignment benefits from a cached multilingual faster-whisper model. Each agent needs its own sign-in.

## Install for one agent

Extract the [portable release](https://github.com/nelvingampal/animation-studio-skill/releases/latest/download/animation-studio.zip) and copy the complete `animation-studio` folder into the chosen skills directory. The release includes JavaScript libraries. The Git checkout uses the lockfile during setup.

| Agent | Windows skills directory |
| --- | --- |
| Codex | `%USERPROFILE%\.codex\skills` |
| Antigravity | `%USERPROFILE%\.agents\skills` |
| Claude Code | `%USERPROFILE%\.claude\skills` |

For a local agent with terminal access, run `node animation-studio/scripts/ensure-runtime.mjs` from the directory containing the skill. For other platforms see the [setup guide](animation-studio/references/portability.md).

## Try a six-second example

Open the [sample folder](sample/) in your agent. It includes the original silent blocky cartoon, Tagalog script, subtitles and shot plan. Paste this prompt to try another style.

> Use animation-studio. Read script.txt and scene.json in this sample. Create a separate six-second vertical clay cartoon with the same dialogue. Start outdoors at golden hour and push in on Nanay’s reaction in a warm interior. Keep the captions. Silent preview only. Save the new MP4 under a fresh name.

For a full production, the agent synchronizes your voice, places supplied music and effects, checks the encoded video, and delivers MP4 and SRT when captions are enabled.

[10 styles and camera options](animation-studio/references/options.md) · [Production choices](animation-studio/references/creative-brief.md) · [Source studio](https://github.com/nelvingampal/animation-studio)

Version 0.14.2
