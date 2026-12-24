# Implemented cartoon styles

The style catalog (`src/catalog.js`) and six-second demos (`projects/styles/<id>/scene.json`) are the source for selectable IDs. All use the same deterministic scene timeline, camera/lighting, captions, export and QA. Every preset is a procedural prototype, to be extended for the demands of a real story. See `RESEARCH.md` for observational evidence and limits.

| ID | Rendering approach | Relative work / appropriate use |
|---|---|---|
| `stick-2d` | Thin 2D cutout puppet, orthographic flat scene | Lowest geometry; simple explainer/story |
| `cutout-2d` | Colored outlined paper puppet, articulated limbs | Fast dialogue/comedy and illustration |
| `frame-sequence-2d` | Actual registered PNG/JPG/WebP animation frames, one sequence per action per actor | Traditional or digitally drawn frame-by-frame animation; reuse cycles and author more drawings for expression changes |
| `illustrated-25d` | Layered illustrated puppet in a perspective 3D set with lighting, alpha-tested cast shadow | Emotional storytelling, modest geometry. Keep frontal camera or make new turnaround drawings. |
| `low-poly` | Faceted volume shapes | Graphic 3D shorts, depth and angles |
| `blocky` | Rigid block proportions and poseable limb groups | Game-inspired original worlds and characters |
| `voxel` | Cubic head/outfit and stepped cubic hair | Block worlds and stylized game/cartoon stories |
| `cel-shaded` | Rounded geometry with toon materials and outlines | Illustrated look with volume |
| `clay` | Rounded matte shapes with highly rough material | Clay-inspired procedural look, not photographed clay or true stop-motion |
| `rounded` | Smooth simple volume geometry and matte surfaces | Soft expressive cartoon scenes |

Do not copy a recognizable proprietary avatar or mascot. Generic blocky and voxel characters can be original. Techniques overlap: cel-shading is a rendering look; low-poly and voxel refer to geometry; 2.5D refers to layers/placement. The separate profiles keep the asset and lighting rules explicit.

The frame-sequence renderer plays supplied registered drawings; the included 60 original procedural drawings are a small demonstration, not a hand-drawn anime production. Detailed movie-quality rigs, cloth simulation, realistic humans, true volumetric effects and automatic phoneme lip sync are outside the current implementation. Create and verify new assets or a separate renderer adapter when needed; never represent those features as ready from the preset's label.

For cost testing, use the same 6–12 s story/shot, resolution and frame rate in candidate presets. Record setup time, render wall time, memory if measurable, artifact fidelity and cleanup effort. Local previews at 270×480 or 540×960 are appropriate; final resolution depends on the requested delivery. Use the real device rather than promising time from style alone.

For rigged styles choose an original hairstyle, outfit, scale and optional accessories. Use the same reusable world library and carryable props with pose cues. Sequence-art characters instead use prerecorded expressions and poses in their drawings; provide artist-authored sequences for every action used.
