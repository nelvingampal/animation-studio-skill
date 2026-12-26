---
name: animation-studio
description: Start a cartoon project with an interactive style and duration menu, even before files are attached. Use for Start, Simulan, new animation, or script and audio to cartoon MP4 requests. Handle camera, lighting, shadows, sound, captions and rendering.
---

# Cartoon Animation Studio — script + audio to finished cartoon

## Direct production in Antigravity

The creator's current workflow is script development in ChatGPT using AI Content Studio, followed by production in Antigravity. On receiving a finalized script, follow [direct agent production](references/agent-production.md). Run the local preparation and render commands yourself. The project files, measured narration, scene plan and exported MP4 are the production state.

Read supplied creative choices before asking questions. Reuse explicit choices and delegated decisions. Preserve the finalized narration text. Handle cast, staging, camera, lighting, shadows, sound cue placement, captions, preview review, fixes and final export in the active agent session. Follow the Automatic agent workflow below.

Resolve narration before the final animation. Use a supplied recording as the timing master. When only a script is supplied, inspect the host's actual speech capabilities and authorized accounts. Explain the specific missing voice input or quota when necessary. Keep the script and production plan ready for the recording. A model subscription alone is insufficient evidence of speech API access.

## Web production on the user's computer

When the user requests the browser app or wants to watch character design, editing or rendering, resolve the installed studio and run `node scripts/start-local.mjs --no-browser` from it. Share its local Projects URL. In the dashboard use Content Studio for scene scripts and Prepare narration, then Continue to Video Studio for the same project timeline. The narration page generates measured speech per scene or accepts an uploaded recording with estimated scene timings. Require updated narration when the script changes. Video Studio > Audio offers narrator selection and optional consent-verified personal voice. Usage shows available Codex and Antigravity quota windows. For the full cartoon renderer open Video Studio > Effects > Open cartoon renderer, or /src/start.html. The renderer accepts a script plus optional supplied narration, music and effects and runs the complete local production when Start production is pressed. No copy-to-chat step is necessary. The planner uses timed phrase and keyword matching with the local styles and sets. For a request to direct a bespoke story yourself, use the agent workflow below. Keep any user-supplied files local. User projects and outputs are excluded from portable archives.

## Website production providers

Select Antigravity under Production director to direct shots, lighting and optional Smart FX using a signed-in Google plan with credit overages disabled. Local direction also works offline. In Audio, inspect each automatic cue's reason, listen, replace, move, remove or mute, then render a new version. Optional Codex cut review reads the contact sheet and timed plan after technical QA. For Gemini narration, save a key from a billing-disabled Google AI Studio project in the Windows-encrypted local vault and explicitly generate a narration track. Uploading a recording requires no key.

## Topic intake

Ask first whether the creator already has a topic or wants AI to suggest 10. In Content Studio these are independent of script-writing preferences. For suggestions, accept an optional category or theme, offer ten separate choices following the v34 topic phase, and wait for selection. The creator may write their own narration even after using AI for ideas. Generate a script only when requested.

## Content Studio and sound choices

For creator-led scripts use Script ko (the default) with the v34 brief, duration, story flow and optional direction. Keep the creator's words and language. Accept a full paste, TXT or typed narration, group it to the requested timing and show the offline copyable brief. Full Mode guides one phase at a time. AI writing and research are opt-in and consume the creator's account only on explicit requests. The timeline shows staged shots, spoken lines and placed sound cues. Follow the real local render, scrub or edit the shots and drag separate audio cues. Use Render new version to publish those edits into a new local export.

For creating or revising a story in the explicitly requested web app, open /src/content.html on the running local studio. The included AI Content Studio v34 workflow lives in .agents/skills/ai-content-studio/SKILL.md under the runtime. Use Quick Mode for a topic or Full Mode for guided setup. AI writing uses a signed-in Codex CLI on explicit requests. The manual editor, saved drafts and example work offline. Finalize & animate transfers the selected episode with timecodes and available scene hints. Keep post copy out of spoken lines. Review each cut up to five minutes.

Use only the creator's own music files. Smart SFX places short AI-generated clips from a 12-effect local bank using narration and scene cues. Preview and mute matches or add custom cues. Manual uses placed cues and user effects. Off skips separate effects, including uploads, while keeping supplied music and voice. For a finished mix choose Off to avoid doubling. Follow the user's choice. For agent-authored plans, use supplied files or included nonmusical effects when requested and check the resulting audio.

## Start here on invocation

When the user selects this skill, sends Start, /animation-studio, Simulan, or asks for a new cartoon, immediately open the initial choices in chat. A bare invocation is enough. This takes priority over the default settings and file intake below. Skip this setup for installation checks, existing-project tasks, or fully delegated jobs.

- With no files, ask for cartoon style and total duration FIRST. Use the agent's question picker when available, otherwise show the card below in the very first reply. Do not run setup, require files, or start a sample before offering choices. Include the other choices in the same card or as optional groups. Use the user's language.
- With files, measure accessible audio first when possible, show the same card with actual timing, and prefill explicit choices. Ask only for missing selections. If a desktop brief is pasted, treat its fields as answers.
- Wait for the user's choices or delegation. Accept plain speech, numbers, or “ikaw na bahala”. Carry choices across turns. A target over 300 seconds needs contiguous sections with the chosen total length. Next request only missing script, voice or other required sources. Once ready, follow the production workflow. If the audio exceeds the chosen duration, offer to extend or use an approved shorter recording before rendering. Do not trim or accelerate narration silently.

**Start • Sample menu for Tagalog chat**

1. Anong cartoon style? 2D (stick, cutout, frame sequence), illustrated 2.5D, low-poly, blocky, voxel, cel-shaded, clay, rounded 3D, o ikaw na bahala?
2. Gaano kahaba? Sundan ang audio, 15s, 30s, 45s, 1 min, 2 min, 3 min, o custom minutes at seconds?
3. Anong dating at camera? Emotional, comedy, suspense, explainer, o base sa reference. Steady, slow push, tracking, o automatic.
4. Anong ilaw at shadows? Day, golden hour, night, interior, dramatic, o automatic per scene. Draft, standard o high shadows.
5. Audio at output? Finished mix, voice + separate music/SFX, voice only, o silent demo. Vertical, horizontal o square. Captions on/off.

Puwedeng sagot: “Low-poly, 1 minute, golden hour, ikaw na sa iba.” Offer to handle all remaining choices. Reference files are optional.

## User input and ownership

After setup, the expected request is **script text or a script file + narration/audio file, optionally music, multiple SFX, and visual references**. When both are supplied, take ownership of the whole production. The user may choose a short creative setup before production; they do not need to launch the studio, edit JSON, micromanage shots, click render, prepare timestamps, install assets, or operate any animation UI. The local desktop viewer is an optional inspection tool for the agent and user. Produce an original, reviewable final MP4 and SRT directly in the conversation. Keep working until the actual encoded video is checked. Offer the compact production choices when the user has not already specified/delegated them. Ask only when a material input is inaccessible or a real creative decision remains.

For an unspecified cartoon style, use `illustrated-25d` for Pinoy emotional storytelling, choose original cast/settings, 9:16 vertical, and preserve the user's supplied narration as the timing master. Choose practical frame rate/resolution for the computer (24 fps and 720×1280 final are reasonable starting points). Use visible phrase subtitles, preserving the script's spoken words and punctuation. Follow any explicit user preference. A test fixture with silence is a prototype, not the preference for a real script + audio request.

## Initial production choices

The user prefers a choice card at intake: measured narration duration and feasible total lengths, cartoon type, directing mood, lighting/shadows, audio mix treatment, delivery format and captions. Read [production choices and sound design](references/creative-brief.md). Inspect and inventory the supplied music and SFX using `prepare-brief.py --inspect` when files are available. If references are supplied, analyze their actual lighting, shadows, staging, shot sizes, camera movement, pacing, acting and sound. Present evidence-based recommendations. The supplied script and voice remain the master; improve visual direction unless the user explicitly requests script changes. Once selections or delegated decisions are known, record `production-brief.json` and proceed without repeated approval.

## Unified options

Read [production options](references/options.md) for all selectable cartoon types, lighting, shadows, camera shots/movement, character acting, props, costumes, sets, subtitles and output choices. The user may specify any combination, or delegate all choices; use the same script + narration workflow for every implemented style. Select style and lighting based on the story and evidence, not a random preset.

## Find the actual local studio

Use the installed Animation Studio folder or repository checkout with `package.json` and `src/render.mjs`. Resolve `STUDIO_ROOT` if provided, the `studio-root.txt` next to this installed manifest, the active studio working directory, or the user's local installed folder. Prefer the installed folder on this computer. GitHub is optional version control. For a portable skill on another agent or computer, run `node <animation-studio-skill-directory>/scripts/ensure-runtime.mjs` to resolve or install the packaged local studio and see the actual supported catalog. Follow [portable setup](references/portability.md) when needed. Use `npm run doctor` to check local dependencies, repairing only what is missing. The local renderer requires no external AI video service. Standard CLI commands work with any capable agent. Desktop startup/repair is documented in [production](references/production.md) if actually needed; do not hand off a script+audio job through the desktop UI.

## Automatic agent workflow

1. Capture the supplied script verbatim as a UTF-8 file and locate the actual supplied audio attachment/path. Resolve uploaded files with available attachment tools; do not ask the user to find a file already accessible. If the audio is supplied, preserve it and do not generate a replacement, stretch it, or assume silence. For factual scripts verify claims when the user requests fact checking or the content requires it.
2. Prepare the job: run `python scripts/prepare-brief.py --script <script-file> --audio <audio-file> --slug <unique-story-slug> --fps 24` from the studio. Add the selected `--style`, `--duration`, `--lead`, `--tail`, repeated `--music`/`--sfx`, and `--brief` when available. It copies the inputs, measures duration, creates a new local project under `projects/`, records source hashes and aligns words against a locally cached multilingual ASR model when available. Read `intake.json` and `intake/timing.json`. The timing file flags provisional estimates or weak matches. Inspect the actual audio and correct phrase boundaries for uncertain words or pauses; never treat estimated timings as verified. The user does not need to upload an SRT. See [intake and audio timing](references/intake.md).
3. Author `projects/<slug>/scene.json` from the script, audio timing, and visual direction. Make a scene for each narrative beat: describe specific visible actions, interaction, emotional expression, props, shot size, lighting, camera movement, shot continuity, and readable caption placement. Reuse actual implemented assets; implement missing original characters, props, rigs, locations or effects and test them when needed rather than inventing asset IDs. Consult [style catalog](references/styles.md), [direction guide](references/direction.md), and [exact renderer schema](references/production.md). Source images/footage supply visual inspiration only; create original art. Audio duration and FPS must match intake. Copy corrected `subtitles` into the scene plan. Author a `sound-plan.json` for supplied music and SFX: select appropriate tracks, set timed placements, levels, fades, music ducking and optional loops to support actions and emotion. Use references for schema.
4. Run `node scripts/render-project.mjs --project projects/<slug> --preview`. Open and visually inspect the actual preview stills, shot starts/middles/ends, poses, framing, shadows, captions, and important transitions. Fix the plan or engine as necessary. Share a concise progress update/contact sheet for long projects, then continue the authorized production. Do not require approval just to render. After three unsuccessful passes for a repeated distinct visual issue, disclose the remaining limitation instead of looping.
5. Run `node scripts/render-project.mjs --project projects/<slug> --final` (use `--timing-reviewed` only after correcting provisional timing). The runner automatically constructs a synchronized sound mix from the project `sound-plan.json` and supplied files when needed. This reuses the ingested audio rather than asking the user to configure anything. Use `--repair` for bounded camera-distance adjustment when evidence warrants it; general errors require the agent to correct the cause. If narration is longer than a single supported scene, split at natural phrase boundaries and render/stitch aligned segments with the original audio master.
6. Inspect the encoded MP4, technical QA report, contact sheet, representative motion and audio when supported. Record visual findings and audio verification in `visual-review.md`. A technical pass does not prove artistic or caption quality. Report any material limitation that remains.
7. Deliver the actual final `video.mp4`, `captions.srt` if captions are on, and relevant review artifacts as clickable local paths. State the audio mode, resolution and actual status. Preserve all user projects and original inputs. Nothing needs to be done by the user in the Studio web viewer.

If only a script is provided, create the independent visual plan while resolving real narration. Use an available authorized audio service when the user delegated narration; otherwise ask for the narration file if they have one. If a script and audio are both provided, never replace the supplied narrator or require the user to operate the desktop studio. The agent runs this process while its chat/runtime is active.
