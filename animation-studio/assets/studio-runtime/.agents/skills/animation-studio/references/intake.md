# Script + narration intake

The user supplies a script, narration, optional music and SFX. [Production choices](creative-brief.md) defines the initial menu, reference/direction study, and sound-plan format. The user selects preferences or delegates them; the agent handles file creation, production and final delivery.

## Prepare a local project

```sh
python scripts/prepare-brief.py --script path/to/script.txt --audio path/to/narration.mp3 --slug my-original-story --fps 24 --language auto
```

Use `--inspect` to inventory durations without writing a project. Pass repeated `--music <file>` and `--sfx <file>`, and optional `--duration <seconds>`, `--lead <seconds>`, `--tail <seconds>`, `--brief <choices.json>`. A requested duration cannot shorten the given narration; extra time is padded, and subtitle cues shift by the intro lead. Choose `--language tl` for Filipino when known, or let the multilingual model identify the language. The command creates a new unique `projects/<slug>/intake/`, copies the input script and narration without modifying the supplied files, measures duration through FFprobe, and writes `intake.json` with master timing and SHA-256 hashes. `intake/transcription.json` contains actual word timestamps if local ASR ran, and `intake/timing.json` contains original script phrases aligned to recognized words. The input text is the caption source; ASR supplies timing rather than replacing spelling and wording. `--transcript` accepts an existing local Whisper-style JSON with segments and words. `--skip-asr` deliberately produces provisional estimates. Existing project slugs are rejected to preserve work.

The optional faster-whisper package and a cached multilingual model (`base` by default) are used locally with CPU int8. No narration upload or model download happens automatically. When this dependency/model is absent, ASR fails, or script recognition coverage is weak, the command writes provisional timing and an explicit review note. The agent must inspect the audio and correct phrase boundaries before final export. It may use an available audio/video analysis tool or another permitted transcription method. Do not claim automatic lip synchronization from ASR timestamps.

## Author and render

Use `intake.json` duration/FPS, original script, `timing.json` cues and the selected style to author the actual `scene.json`. The intake does not make artistic decisions or invent scene assets. The active agent plans and creates them based on the story. Use valid contiguous shot times ending at the audio-quantized duration. Choose enough variations of action, composition, setting, emotion and cinematography to support the narration. Review the timings and edit the plan's subtitle list if needed, preserving the spoken text. For unusually long narration beyond the single-scene limit, split into aligned contiguous sections and preserve the master track.

```sh
node scripts/render-project.mjs --project projects/my-original-story --preview
node scripts/render-project.mjs --project projects/my-original-story --final
```

The runner finds `intake.json`, verifies the script/audio hashes, validates that scene duration and FPS match the master, checks caption words against the original script, and supplies the stored voice file automatically to the local renderer. `--preview` defaults to 270×480 stills and `--final` to 720×1280 MP4; both use the saved narration. Set `--width` and `--height` when the user has a different resolution preference. Prepared sound assets are automatically mixed from the project `sound-plan.json` when needed (see [production choices](creative-brief.md)); final render uses the synchronized WAV and preserves the original source input. Optional one-track legacy `--music`/`--sfx` flags are still supported for narration-only projects. `--repair` and `--gpu` are forwarded. If `timing.json` flags provisional cues, use `--timing-reviewed` only after the agent actually reviews/corrects timing. `--allow-caption-edit` is reserved for user-requested caption edits, translation, or other intentional deviation from the script. It is not a shortcut around an alignment mistake.

The agent inspects the preview, fixes evident defects, renders the final and checks the actual encoded MP4, QA report, audio and SRT. Deliver `output/<slug>/video.mp4` and `captions.srt` directly to the user. No opening or manipulation of a graphical application is required. Audio synthesis, automatic phoneme-level mouth shapes and detailed custom animation assets still require corresponding tools or authoring work; the agent does that work as needed and states any remaining production limit honestly.
