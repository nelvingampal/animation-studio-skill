# Production options — one skill, one workflow

The user can supply script, narration, music and SFX, then choose a duration and visual approach via the [production choice card](creative-brief.md). Preserve all explicit preferences, and make visual decisions yourself when they delegate them. A style, lighting choice or camera request selects real implemented renderer capabilities; it does not create a separate workflow or require the user to operate controls. Pick options per shot when narrative needs change. See `src/catalog.js`, the production schema and the style guide for exact IDs and constraints.

## Style menu

| Requested look | Plan `style` |
|---|---|
| Simple stick figure | `stick-2d` |
| 2D illustrated/paper puppet | `cutout-2d` |
| Authored frame-by-frame 2D drawings | `frame-sequence-2d` |
| Illustrated puppets in 3D locations, emotional story | `illustrated-25d` |
| Faceted geometric 3D | `low-poly` |
| Original blocky game-inspired 3D | `blocky` |
| Cubic/pixelated volume world | `voxel` |
| Outline and toon-shaded volume | `cel-shaded` |
| Matte clay-inspired cartoon | `clay` |
| Soft rounded cartoon 3D | `rounded` |

Default to `illustrated-25d` for Pinoy emotional stories if no style is requested. For an economical explainer, `cutout-2d` or `low-poly` may fit. Frame sequence is a renderer for actual registered drawings; create additional original frames as needed. True realistic people, movie-studio fidelity and automatic phoneme alignment are not implemented by these presets.

## Lighting and shadows

| Field | Choices |
|---|---|
| `lighting` (plan or per shot) | `day`, `golden`, `night`, `interior`, `drama` |
| `shadowQuality` (plan) | `draft` 512, `standard` 1024, `high` 2048 |

Choose based on scene mood, location and time. `golden` gives warm directional light, `night` uses cooler surrounding light and warm window accents, `interior` supports warm rooms, `drama` uses a stronger directional contrast, `day` is neutral daylight. Inspect the actual face exposure and coherent key/fill/rim, cast/contact shadows, feet and background depth. Flat 2D styles use stylized shadows. Don't claim volumetric lighting or physically accurate ambient occlusion without implementation. For a custom light rig, update the renderer and verify a preview.

## Camera direction

- Shot: `establishing`, `wide`, `medium`, `close`, `extreme-close`, `low-angle`, `high-angle`, `over-shoulder`, `insert`, `orbit`.
- Movement: `static`, `push`, `pull`, `slide-left`, `slide-right`, `follow`, `orbit`.
- Framing controls: focus actor, optional `frameActors` ensemble, `cameraDistance`, `cameraTargetY`, `cameraAngle`.

Use a readable opening, motivated camera size and eye line, establishing shots for geography, medium shots for action, close-ups for emotion, an insert for story-relevant props. The flat and illustrated profiles have viewpoint restrictions. Validate the selected subject framing and inspect actual foreground occlusion; do not orbit a flat puppet beyond its authored viewpoint.

## Acting and art assets

- Worlds: `street`, `room`, `court`, `school`, `market`, `office`, `terminal`. Terminal supports `vehicle-pass`.
- Actions: `idle`, `walk`, `wave`, `point`, `talk`, `react`, `sad`, `celebrate`, `offer`, `receive`, `hold`, `read`, `sit`, `run`, `nod`, `listen`, `cry`, `think`.
- Expressions: `neutral`, `happy`, `surprised`, `sad`, `angry`, `worried`, `tired`, `determined`, `laughing`.
- Props: `paper`, `book`, `bag`, `phone`, `basket`, `cup`, `ball`, `umbrella`.
- Hairstyles: `short`, `side-part`, `bun`, `long`, `elder`, `cap`; outfits: `casual`, `school`, `apron`, `hoodie`, `work`; accessories: `glasses`, `backpack`.
- Up to four rigged characters with distinctive scale, clothing, hair, color and identity; within-shot acting beats, gaze, manually timed mouth shapes, planted-foot walking and a single-prop handoff where both actors can reach. Frame-sequence characters use their actual drawn frames rather than the articulated rig.

## Audio, captions and delivery

Keep the supplied narration as timing master, use local ASR word timing or a reviewed transcript/cue map, preserve the script text, and export visible subtitles plus SRT. Caption styling: `outline` or `card`, position `top`, `middle`, `bottom`. Multiple separately supplied music and SFX are mixed locally from the timed sound-plan, with gains, fades, loops and narration-driven music ducking. Target duration can match narration or add an opening/outro without altering the speech. Default vertical format, preview resolution 270×480, normal final 720×1280 or user-requested resolution, typically 24 fps. `--gpu` is optional and should be benchmarked on the local device. Every final render needs preflight, actual encoded QA and visual review; if audio was not heard, report that honestly.

Example request: “Create this script + audio as blocky 3D, golden-to-night lighting, close-ups for emotional beats and a wide establishing shot. You decide the rest.” The agent handles the entire production. Do not request manual preset selections as a prerequisite for ordinary production.
