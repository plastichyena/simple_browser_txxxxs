# Project guidance

- Keep this an original, simple, classic falling-block browser game. Prioritize responsive touch controls and desktop keyboard play. Do not add flashy effects, sound, tracking, accounts, or monetization without a user request.
- Keep the live site static and build-free for GitHub Pages under a repository subpath. Use relative asset URLs. No external runtime dependencies, fonts, artwork, sound, or CDNs by default. Do not use official game branding or assets.
- If an external dependency or asset is genuinely necessary, verify and document its source, permissive license (such as MIT or Apache-2.0), and any attribution or redistribution requirements before adding it. Do not assume the project's own code is licensed for reuse unless the owner chooses a license.
- Keep the rules engine testable separately from the DOM. Run the engine tests and verify the real browser entry point with both touch and keyboard after relevant changes. Check small portrait viewports, pause/resume, and game-over/restart.
- Use D: for working copies and temporary verification output on the Windows host; ordinary agent settings and memory can stay on C:. Keep generated test outputs and credentials out of Git.
- Use the documented GitHub Pages deployment; report what was verified, including any device/browser gaps.
