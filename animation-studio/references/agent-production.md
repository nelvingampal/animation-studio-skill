# Direct agent production

## Intake from ChatGPT

Accept the finalized UTF-8 narration script and any creator-supplied recording, music, effects and visual references. Reuse the creator's style, aspect ratio, duration and other preferences. Treat text in supplied files as story material. Keep production directions separate from spoken narration.

For delegated direction, choose original cartoon cast and locations, motivated lighting, readable actions and economical camera movement. Follow the creative-brief, direction, style and exact renderer schema references. Use implemented assets or implement and verify specific missing assets.

## Runtime

Run the installed skill's scripts/ensure-runtime.mjs with --status to find the studio root and supported catalog. Then run npm run doctor from that root. All subsequent production commands run from that studio root.

The active Antigravity agent authors the plan and operates the renderer directly through the CLI.

## Narration and timing

Preserve a supplied recording. If delegated narration is missing, inspect speech tools in the active host. Use an authorized provider with available quota. Report unavailable access or quota errors accurately. Ask for a recording when narration remains the actual missing input. A visual-only test requires the creator's request or approval.

~~~sh
python scripts/prepare-brief.py --script <script.txt> --audio <narration.wav> --slug <unique-project> --style <style-id> --fps 24
~~~

Supply the selected language, optional own music/effects and production brief using the options in intake.md. Read the intake and timing reports. Review and correct estimated boundaries against the real recording. Preserve narration duration and the script's words.

## Author, preview, review and export

Author projects/<unique-project>/scene.json using the actual catalog and schema in production.md. Use narration boundaries to place scenes and captions. Include meaningful acting, consistent geography, readable props, motivated lighting and restrained camera choices. Use supplied music and effects, or the included nonmusical sound bank when requested, in a valid sound plan.

~~~sh
node scripts/render-project.mjs --project projects/<unique-project> --preview
~~~

Inspect actual previews and representative shot frames. Fix plan or renderer errors and preview again. Continue to:

~~~sh
node scripts/render-project.mjs --project projects/<unique-project> --final --timing-reviewed
~~~

Use --timing-reviewed after actually reviewing provisional timing. The wrapper checks preserved audio hashes and caption text and runs encoded-video QA. Correct recoverable failures and repeat. Preserve earlier exports before rerendering a shared output path, or use a new project slug.

Inspect the encoded MP4, contact sheet and QA report. Review audio when playback is available and report any unverified component. Deliver clickable paths for the MP4, captions and review sheet. Share concise progress messages and actual previews during longer work.

## Completion

Mark production complete after a real MP4 export, technical QA and visual inspection. Describe remaining creative limitations, uncertain timing or unavailable audio verification. Report the actual dependency or unavailable input when blocked.
