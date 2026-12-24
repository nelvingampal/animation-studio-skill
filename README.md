# Animation Studio Skill

## Start

Sa bagong chat, piliin ang **animation-studio** at i-send ang **Start**. Puwede ka nang pumili ng cartoon style, duration, camera, lighting, shadows at audio bago mag-attach ng script o narration. Halimbawa, “Low-poly, 1 minute, golden hour, ikaw na sa iba.”

Sa Windows, buksan ang **Start Animation Studio.cmd** para makita ang 10 cartoon previews. Piliin ang haba at i-click ang **Copy para sa agent**. I-paste sa chat kasama ng files mo. Para sa lumang preview at export controls, gamitin ang **Open viewer**.

**Ibigay ang script at narration.** Puwede ring magdagdag ng music, SFX at reference video. Susukatin ng agent ang audio, magrerekomenda ng duration, cartoon style, camera at lighting, at hihintayin ang pili mo. Puwede mo ring sabihin na “ikaw na bahala.”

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

Version 0.6.0 · Source revision cb544b0
