# Production choices — script, narration, music and effects

The user already owns the script and audio. Preserve the supplied spoken script and narration. Improve visual storytelling, acting, direction, shot choices, pacing, lighting, location detail, shadows and sound design. Do not rewrite or re-record the script merely because you could improve its wording; if the user explicitly wants a script edit, resolve the corresponding narration change first. The goal is a finished cartoon using the given material.

## Before committing to a production

Use the Start menu in SKILL.md immediately, even when there are no files. Treat durations picked before audio arrives as targets. An agent can accept the copied desktop brief or ask the questions directly. Preserve answers and use the following inspection steps as soon as the files are accessible. Use the selected style ID and FPS, convert minutes to seconds, and apply only the selected visual and audio treatments. For a delegated choice, decide from the story. Ask again only on actual conflicts or missing essential information.

1. Identify the script, narration/master, music files, SFX files and optional reference footage. Measure the actual audio durations without altering any source. The helper is read-only in inspection mode:

```sh
python scripts/prepare-brief.py --inspect --script script.txt --audio narration.wav --music music-a.mp3 --music music-b.wav --sfx effect-a.wav --sfx effect-b.wav
```

If the file is already a finished voice + music + effects mix, treat that one file as the timing master. Preserve its internal balance and cue positions. Offer only whole-mix changes or extra tracks the user requests. For separate files, identify whether each is a pre-timed stem or an independent cue. Preserve start alignment for stems. If unclear, include a single master-versus-stems question on the choice card.

2. If the user provides reference footage or images, inspect real frames and representative motion where accessible. Summarize its visual language: character dimensionality and outline/silhouette, proportions/materials, foreground/background depth, composition, shot sizes and camera moves, cuts/pacing, practical key/fill/rim colors, shadow softness and direction, acting and prop staging, captions and audible music/SFX. Distinguish observed evidence from inference; ask for an accessible video/file only if no relevant view is available. Use the analysis to inspire original designs and scene direction, not copy recognizable characters or exact creator artwork. For trend claims record source, date and sample limits. Save a short visual direction note in the project's `production-brief.json` or `direction-notes.md`.

Before presenting choices, connect recommendations to the script. Pick the hook, turning point and payoff. For each beat, record the words or action, proposed framing/movement, lighting direction and shadow detail, plus a sound cue or intentional silence. Give one concrete example in the card, such as a slow push on a reaction as the room falls quiet. Carry these notes into the shot plan. Recommend a camera approach (steady compositions, gentle pushes and reaction close-ups, energetic tracking and cuts, or reference-guided), independently selectable from mood.

3. Present an initial compact **production choice card** in the user's natural language. Use the agent's multiple-choice question UI when available, or a short numbered menu in chat. Use the actual measured narration length and reference analysis. Offer a recommended option, a small set of alternatives, and the ability to delegate all. If the user explicitly specified choices, do not ask those fields again. When choices are pending, hold the visual/duration choices pending while preparing independent reference, source inventory and timing work. Once they pick or say “ikaw na bahala,” proceed directly through the final MP4. No repeated approval for each scene or button. Example format (values must be computed from the actual input):

| Choice | Show available options |
|---|---|
| Total duration | Match narration exactly to a frame; add 2 seconds for the opening/ending; add 5 seconds for visual holds; custom total >= narration plus requested margins. A shorter cut requires intentionally edited/re-recorded narration (or explicit approved trimming), not secretly speeding speech. |
| Cartoon type | Recommended style + two relevant alternatives; full menu: 2D stick/cutout/frame sequence, 2.5D illustrated, low-poly, blocky, voxel, cel-shaded, clay, rounded 3D. |
| Directing style | Emotional/cinematic (motivated holds and reaction close-ups), fast comedy (expressive timing and quick cuts), suspense (delayed reveals), explainer (clear staged actions), or reference-guided original direction. |
| Lighting & shadows | Scene-motivated varying lighting (recommended), mostly warm/golden, cool night, soft interior, bright day, or dramatic contrast; draft/standard/high shadow detail. Use the five actual engine lights and deliberate shot-specific combinations, adding custom lighting only when implemented and verified. |
| Sound design | Auto-place supplied music/SFX with narration priority and music ducking (recommended); follow the user's exact cue notes; sparse sound; use only selected assets. Treat files as source material and review where/how each sound belongs. |
| Delivery | Vertical 9:16 720×1280 at 24 fps (practical default), 1080×1920 high quality, horizontal 16:9 or square; visible subtitles + SRT or captions off; user-selected fps/resolution. |

Example user prompt: “Style: 2.5D, director ikaw na bahala, 60 seconds if kasya, golden to night, 1080p vertical, supplied music and SFX. Keep the script.” Measure audio before agreeing to a runtime. User selections are creative direction, not obligations for them to edit a scene or mix audio.

## Record the approved creative brief

Prepare a small JSON file with the user's choices or delegated decisions, for example:

```json
{
  "direction": "Emotional short: establishing wide, motivated close-ups and original visual narrative",
  "lighting": "Golden exterior to warmer interior, coherent shadows",
  "shadowQuality": "standard",
  "scriptPolicy": "preserve-spoken-script",
  "captionStyle": "outline",
  "soundTreatment": "music ducked under narration, SFX at motivated actions",
  "delivery": {"width": 720, "height": 1280, "fps": 24},
  "referenceNotes": "Observed or explicitly stated visual direction; own original art."
}
```

Pass this via `--brief`. The intake program saves actual selected duration, FPS, style, narration, audio inventory and choices in `production-brief.json`. The agent interprets narrative direction and selects exact supported per-shot fields. If a reference suggests an unimplemented action or lighting/texture feature, create or adapt and test the actual original asset/code rather than falsely naming the capability.

## Prepare, sound-design and render

```sh
python scripts/prepare-brief.py --script script.txt --audio narration.wav --music music-a.mp3 --music music-b.wav --sfx effect-a.wav --sfx effect-b.wav --slug my-story --fps 24 --duration 60 --lead 0.5 --style illustrated-25d --brief choices.json
```

Only use a duration that preserves the measured narration. For an added 2 seconds, suggest 0.5s opening and 1.5s ending. For 5 seconds, suggest 1s opening and 4s ending. Adjust to the script and the user’s cues. Optional `--tail` reserves an explicit visual outro; extra target time is held at the end. The intake keeps the original audio bytes and adds only selected leading/trailing silence in the mixed master. Subtitle timings are shifted by the selected narration lead. `--duration` is frame-quantized, so actual duration may be up to one frame longer. No speech compression/retiming or automatic script rewrite happens.

Write `sound-plan.json` in the prepared project using actual measured durations/IDs in `intake.json`. Example with multiple tracks and timed cues (adapt actual durations):

```json
{
  "voiceGain": 1,
  "musicDucking": true,
  "cues": [
    {"asset":"music-01","start":0,"end":12,"gain":0.15,"loop":true,"fadeIn":0.5,"fadeOut":1},
    {"asset":"music-02","start":11.5,"end":24,"gain":0.12,"loop":true,"fadeIn":1,"fadeOut":1},
    {"asset":"sfx-01","start":5.25,"end":5.65,"gain":0.25},
    {"asset":"sfx-02","start":14.1,"end":14.7,"gain":0.22,"offset":0.1}
  ]
}
```

`start`/`end` are absolute final timeline seconds, `offset` is the source clip offset (default 0), `gain` 0–1 for music/SFX, optional explicit loop, fades in seconds. Reuse a file in multiple cue entries. Voice gain defaults to 1 and each source's hash is checked. The mixer places all cues, ducks the music against narration when enabled, uses peak limiting, and writes one synchronized `mixed-audio.wav` and `sound-mix.json` in output. It lists any unused supplied assets; use what supports the story, or explain an omitted asset if the user required it. This is actual local mixing, not a prompt-only soundtrack. Inspect the audio and choose gain by evidence; QA can check peak and duration, not subjective balance. The agent owns selecting and timing each effect.

Render preview first to confirm style, camera, framing and lighting, then final via `scripts/render-project.mjs` as usual. It automatically finds the prepared sound plan and makes the mixed soundtrack if required. The user sees the finished cartoon video and subtitle file, not a JSON-editing task.
