# Portable Agent Skill

This is one standard Agent Skill, with one canonical manifest, shared direction, style/options and production references, and a local script/audio renderer. It is cross-agent, independent of any vendor's chat UI. Requires an agent that can access the supplied files and execute commands, plus supported local runtime dependencies. The agent's own authentication and access are separate.

## Open the skill on the current laptop

The usual installation already creates the same manifest and `studio-root.txt` in `~/.codex/skills/animation-studio`, `~/.agents/skills/animation-studio` and `~/.claude/skills/animation-studio`. Codex, Antigravity and other compatible agents can use the shared folder. Claude Code uses its own skill directory. Start a chat with the particular agent, attach/paste the script and narration, and invoke `animation-studio` or explicitly ask it to read this SKILL.md. No project viewer is required.

For an agent using the skill from a different working directory, automatically resolve the studio with:

```sh
node <animation-studio-skill-directory>/scripts/ensure-runtime.mjs
```

The command prints the actual studio root and options from its implemented catalog, validates the local dependencies, and repairs missing runtime libraries when supported.

## Transfer to another computer or agent

The portable skill ZIP contains an `animation-studio/` folder with `SKILL.md`, supporting references, a setup script, and the bundled runtime under `assets/studio-runtime/`. Extract it. Copy or install that one folder into the target agent's supported skill directory (for example `.agents/skills/` for compatible agents or `.claude/skills/` for Claude Code), or have the agent read its manifest directly. Use the full folder, not only `SKILL.md`, so the references and engine stay available. If a product supports importing a standard skill ZIP, use the archive or its extracted skill folder as that product requires.

The setup script chooses the existing local engine via `STUDIO_ROOT`, its installation-local locator, the active studio checkout or a recognized home installation. For releases earlier than 0.6 the complete archive updates runtime files while retaining custom projects and output. If no engine is present, it copies the packaged engine to `Documents/Animation Studio` on Windows (or `~/Animation Studio` elsewhere), with no repository access needed. It preserves existing authored work and will reject an unrelated nonempty destination. For a restricted environment, pass `--workspace /absolute/path/to/empty-studio` within the writable workspace. Do not set an install location to an unrelated nonempty project. This is an agent action, not a user prerequisite.

The engine includes locked JavaScript dependencies; Node.js 20+, Python/Pillow, FFmpeg/FFprobe and a compatible Chromium are still required. The setup command attempts to repair supported missing libraries and reports other missing prerequisites; agent-side local speech alignment requires a cached multilingual faster-whisper model, or another accessible timing method. Do not promise that web-only agents without filesystem and shell execution can render locally. Do not expose personal source scripts/audio in portable archives; the bundled assets and sample videos are original demos.

All ten styles, five light presets, ten camera presets, seven camera movements, eighteen acting actions, seven reusable worlds, eight props and phrase subtitles belong to this one skill. It may be loaded on demand, with the relevant references read only as needed, to minimize context cost.
