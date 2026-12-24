# Cartoon direction research — 2026-12-23

## TikTok field observations

Observed in Chrome, Dec 2026. Engagement counters are snapshots (likes, comments, saves) and are not comparable retention, views, or proof of causation. The personalized search `3d animated short story` is a convenience sample, not a market ranking. TikTok Creative Center's official Trends feature supports time filters and regional analytics; a current comparable Philippines ranking of cartoon styles was not available. Facebook was not sampled. Do not claim a style is guaranteed viral.

| Reference | Observed sample | Direction worth adapting |
|---|---|---|
| [Rom stories](https://www.tiktok.com/@romejerome5/video/7716721123777432852) | 2:33; 547K likes, 5,618 comments, 51.4K saves. Scenes from school, street, tricycle, market, office, graduation and emotional close-up. | Outlined expressive illustrated puppets in a 3D-looking textured set, warm sun, directional cast shadows, camera distance varies per beat. A recurring prop (tricycle) builds continuity. |
| [LolliClip](https://www.tiktok.com/@lolliclip/video/7717879306361277704) | 2:29; 613.7K likes, 68.5K shares seen. Night street with a rider and warmer interior. | 2.5D silhouettes and strong facial reads, contrasting daylight/night locations, simple character rig and recognizable environment. |
| [Kwentong Buhay](https://www.tiktok.com/@kwentong.buhay1/video/7716801893854481684) | 1:54; 360.1K likes, 1,441 comments, 25.6K saves. Exterior washing scene and a shop viewed over the character's shoulder. | Illustrated expressive puppet, believable cast shadow and surface contact, prop-led staging, shot-size changes and outlined captions. |
| [HUSS HERO](https://www.tiktok.com/@synelite1/video/7722447153435544871) | Blocky character and basketball court at night; visible text and lit windows. ~2.5K likes on the search snapshot. | Original blocky rig, distinct outfit, lit background openings, scene landmarks, readable simple poses. |
| [Istoryang Noypi](https://www.tiktok.com/@istoryang.noypi/video/7717818662111005960) | 1:20; 64.9K likes, 382 comments, 2,969 saves. Rounded little characters with thin limbs, warm interior, mat and TV. | Rounded stylized 3D, nostalgic props, warm lighting, cut between characters and object detail. |

Search thumbnails also showed faceted low-poly people, bright diorama environments, rounded fantasy/anthropomorphic cartoons and game-inspired avatars. Thumbnail observations do not establish motion quality. Highest engagement in this specific Pinoy-story sample was the 2.5D group. The engine will start with inexpensive, original variants of the visual techniques above.

## Direction decisions

- Start with a strong readable pose and visual question. Build shots around changing story beats and motivated prop interaction. A wide shot establishes context; a medium shows action; a close-up shows expression; a detail shot reveals a prop. Avoid unmotivated camera drift and constant cuts. Preserve screen direction and eyelines.
- Select a palette per story. Use warm key/cool fill for nostalgia, cool blue plus warm practical lights at night, a focused key and darker fill for tension. Avoid crushing faces; include depth cues and a rim/accent where needed. Cast shadows have a consistent direction and contact shadows ground the actors. Check shadow bias and edges rather than turning shadows off when they fail.
- Stage background elements for depth and cultural authenticity, with original designs. Character silhouette and expression must read at phone size. Use a deliberate emotional color change only when the story warrants it.
- Reuse one procedural rig across shots; cutout puppets need independent limb, head and face shapes, not a single static drawing. Use anticipation, a readable key pose, follow-through, a hold, eye movement/blinks and motivated movement. Test contact/occlusion at the start, middle and end of a shot. Full character rotation requires a volume rig or intentionally authored turnarounds.
- Preserve supplied narration timing; aim for mobile legible captions inside the safe area, cut at natural phrase and action beats. Measure actual retention/completion/shares on published original videos when available; likes alone do not explain virality.
- Intel UHD-class hardware favors modest geometry, few shadow-casting lights, reusable textures, bounded shadow map, and low-res previews followed by final export. Benchmark the same shot on the actual computer before promising render time. A low-poly silhouette can still be expensive if lighting or texture size is excessive.

## Technical / primary sources

- [TikTok Creative Center Trends](https://ads.tiktok.com/resources/help/article/how-to-use-trends) explains regional and time-filtered hashtag research. [TikTok creative best practices](https://ads.tiktok.com/resources/help/article/creative-best-practices) recommends early attention, vertical framing, sound and text; this is advertising guidance used as a hypothesis for organic cartoon production.
- [Pixar in a Box: art of lighting](https://www.khanacademy.org/computing/pixar/art-of-lighting?src=rss), [virtual cameras](https://www.khanacademy.org/computing/pixar/virtual-cameras), and [sets/staging](https://www.khanacademy.org/computing/computer-science/algorithms/sets/a/sets) support intentional lighting roles, camera placement and staging.
- [Blender production case study](https://www.blender.org/user-stories/creating-il-baracchino-italys-first-adult-animated-series-made-with-blender/) documents mixing drawn characters with 3D sets and camera/lighting previsualization.
- [Three.js shadow guide](https://threejs.org/manual/pages/shadows.html) documents light-space shadow bounds and cast/receive flags. [Three.js directional light](https://threejs.org/docs/pages/DirectionalLight.html) and [hemisphere light](https://threejs.org/docs/pages/HemisphereLight.html) explain key and ambient light roles.
- [Agent Skills standard](https://agentskills.io/home), [Google Antigravity skills](https://antigravity.google/docs/skills/), [OpenAI skills](https://developers.openai.com/plugins/concepts/skills) establish the standard manifest/package format. A shared CLI makes the renderer independent of any agent vendor.
