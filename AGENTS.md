# Repository guidance

Resolve the GitHub repository with `gh repo view --json nameWithOwner` and use
its reported identity for GitHub commands. Work on a feature branch, use
conventional commits, and preserve unrelated edits. Do not force-push or add
attribution footers. Do not create GitHub issues without an explicit request.

## Validation

Follow [development guidance](docs/development.md) for pinned setup, hooks,
and script layout.

For dependency changes, use the managed `update-dependencies` skill and
[dependency maintenance guide](docs/dependency-upgrades.md).

- `bun run check:fast`: Biome, ls-lint, Markdown, ShellCheck, managed skills
  and harness permissions, the push gate's declaration (`lint:push-gate`),
  project skills, binary placement, Knip, and TypeScript.
- `bun run check`: `check:fast`, tests, canon consistency, and a full re-render
  proving `genesis/` matches canon byte for byte, then the static gallery build.
- `bun run canon:check`: continuity rules alone, plus portrait status.
- `bun run genesis:check`: the re-render alone (about 20 seconds).

The pre-push hook is agent-tool's push gate
([hooks and branches](docs/development.md#hooks-and-branches)): shared trust
guards, then the static steps `pushGate` declares in `agent-tool.json`. Keep
tests, rendering, builds, and installs out of it; `lint:push-gate` rejects
tests, builds, and installs. Before pushing, run `bun run check:fast` and the
tests for the code you changed; CI runs the rest on Linux and macOS and is the
authority. When a job fails, read it with
`bun run agent-tool pr logs --head <head>` and push a reviewed fix.

## Output capture

Run Bun tests through `bun run agent-tool bun test --log [-- args...]`, and
other finite, noisy commands, such as installs, builds, linters, package
scripts, and Git commands that run hooks, through
`bun run agent:run --label <name> -- <command> [args...]`, for example
`bun run agent:run --label genesis -- bun run genesis:check`. Each keeps
complete output in a private log, preserves the exit status, and prints a
compact receipt, with a bounded excerpt of the log on failure. Read more with
`bun run agent:logs <log-path>`, raising `--tail-lines` or `--max-bytes` as
needed, or with a targeted search of the log. A zero exit does not rule out
warnings: inspect required warnings, timings, and artifacts before accepting a
check. Run reviews, version preparation, audits, infrastructure previews, and
run-group checks directly so their results stay visible, and run interactive
tools and servers directly too. Never narrow a suite or silence warnings to
reduce output.

`bun run check` and `bun run check:fast` are run groups: run them directly, not
through `agent:run`. They already record each step's private log, and
`bun run agent-tool runs list` shows their reports. Run `bun run site:dev`
directly; it starts a server.

## Disk space

Never stop, wait, or ask because the disk is low or full. Before each heavy
build or test suite, and whenever a command fails with `No space left on
device`, run `bun run agent-tool space --ensure 20 --apply` and continue. It
removes only regenerable caches and build output, so it needs no approval,
whatever a saved memory about deleting says; give subagents the same rule. When
it is not enough, follow the `space-cleanup` skill.

## Code organization

- Keep `src/canon/` independent of rendering, exports, and the concrete
  `canon/world.ts`. Pass `World` into functions; load the world in CLI
  entrypoints.
- `src/genesis/` coordinates renderers and exporters. Renderers take explicit
  inputs and must not import the genesis builder or cache canon-dependent state
  across builds.
- Split modules by behavior: canon rules live in `src/canon/validation/`, and
  document layouts in `src/render/drivers-license/` and `src/render/passport/`.
  Import the implementing module directly; avoid barrel files and catch-all
  helpers.
- Keep tests beside the behavior they exercise. Use `genesis:check` to prove
  rendering refactors preserve output without regenerating tracked binaries.
  Every character has a photo, so it never draws the placeholder portrait
  (`src/render/placeholder*.ts`): compare that SVG across appearances instead.
- `src/site/` packages the `genesis/` snapshot and static assets. Read facts
  from that snapshot; do not load `canon/world.ts` or render documents there.

## Canon and generated output

- `canon/` is the source of truth. Change facts there, then run
  `bun run genesis` and commit canon and `genesis/` together.
- Never edit `genesis/` by hand. CI re-renders it on Linux and macOS and fails
  on any difference.
- Derive, do not store: expiration dates, ages, MRZ lines, and display names
  are computed in `src/canon/derive.ts` and `src/render/mrz.ts`. A note that
  mentions a canon fact should read it through its context function (see
  `canon/device/notes.ts`).
- Make and replace portraits with the `portrait-fidelity` skill. Faces must be
  photographs of people who do not exist, reviewed against canon and framed
  before `bun run genesis`.
- Character IDs are permanent. Never rename or reuse one; tearleads and other
  consumers key on them.
- Rendering must stay deterministic: no system fonts, clocks, or unseeded
  randomness in `src/render/` or `src/genesis/`. Use `seededRandom` for jitter.
  PDF documents in `src/render/pdf/` are emitted as uncompressed 7-bit ASCII
  PDF 1.4 using Standard 14 font names (rendered by consumers such as
  `pdfjs-dist` from bundled standard fonts) and carry no NUL bytes. Audio WAV
  files in `src/render/audio.ts` are synthesized deterministically in pure
  TypeScript (16 kHz mono 16-bit PCM, no host encoders or timestamps), and
  source MP4 clips in `assets/media/` carry `*.json` provenance sidecars
  recording `mediaSha256`, dimensions, `durationMs`, and `sourceReferences`,
  then copy verbatim into `genesis/tearleads/`.
- Use fictional people and issuers, non-AAMVA barcode payloads, 555-01XX
  phone numbers, and reserved email domains. Do not model a real
  jurisdiction's or country's design. Do not add specimen watermarks or
  demo/disclaimer labels to rendered documents.

## Binary files

Binary files are allowed only at the paths `binaries.allow` in
`agent-tool.json` lists, each at most 3 MiB (`bun run lint:binary-files`):

- `assets/fonts/*/*.ttf`: vendored fonts, one folder per family.
- `assets/portraits/*.jpg`: one portrait per character.
- `assets/household/*.jpg`: family, equipment, and vehicle photos.
- `assets/media/*.mp4`: source video clips with `*.json` provenance sidecars.
- `genesis/avatars/*.png`, `genesis/documents/*/*.jpg`, and
  `genesis/tearleads/*.{jpg,png,wav,mp4}`: rendered output.

agent-tool's binary guard, in the push gate and CI, reads that list from the
commit a change starts from, never from the change itself, so a change cannot
allow its own binaries. Add a path only when the user names it, and ship that
addition in its own PR before the files it allows. When the guard refuses a
binary, stop and ask the user; never widen the list to get past it.
Regenerating images adds to history, so avoid churning renders without a
reason.

## State machines

Make implicit state machines explicit when you write or change code: one closed
state type (a discriminated union, enum, or sealed type) carrying each state's
data, typed events, and one pure transition function, with effects run on
entering a state and async work tagged so only the current request can finish.
Follow the `explicit-state-machines` skill for what to convert, what to leave
alone, and how to prove behavior did not change; `agent-tool state-machines`
lists leads. Reviews flag new implicit machines.

Here the code is pure build, render, and diff pipelines and one-shot CLIs, so
there are no runtime machines today. Derived states are string-literal unions
returned by one pure classifier, as `portraitStatus` in
`src/portraits/sidecar.ts`; put a new one beside the data it reads. Status
strings in `canon/` are fictional content, not state.

## Agent tooling and shipping

Review, PR, merge, and version helpers come from the exact-pinned
[`@a2f0/agent-tool`](https://github.com/a2f0/agent-tool) dev dependency; run it
with `bun run agent-tool`. Title, required-check, and version policy is in
`agent-tool.json`. Shared skills, such as `cross-agent-review`, `ship-pr`,
`update-dependencies`, and `space-cleanup`, are managed copies in
`.agents/skills` and `.claude/skills` that come from the pin;
`.agent-tool-skills.json` lists every managed file. Do not edit them; change
the shared skill upstream instead. Project-owned skills, such as
`portrait-fidelity`, live byte for byte in both directories;
`bun run lint:skills` fails when the copies differ. After changing the pin or
`permissions.executables` in `agent-tool.json`, run
`bun run agents:sync` and commit the lockfile, skills, manifest, and generated
harness rules (`.claude/settings.json`, `.codex/rules/agent-tool.rules`, and
`.agent-tool-permissions.json`) together. `bun run agents:check`, part of
`check:fast`, fails on missing, outdated, or edited managed skills or harness
rules. Run classified CLIs through
`bun run agent-tool bun x <name> [-- args...]`: `commitlint` and
`playwright` are `local`, and `wrangler` is `release` because it deploys.

Shipping rules on top of the shared skills:

- **Reviewer**: prefer an independent model/provider from the author across
  Antigravity CLI (`agy`), Claude Code, Codex, and OpenCode, and report any
  fallback.
- **Base integration**: merge the pinned base OID; never rebase or force-push.
- **Versions**: the root package ships one patch past its version on the merge
  base. Before each review, run
  `bun run agent-tool versions prepare "$BASE_OID"`. Versions are not part of
  `genesis/`, so a bump never requires regenerating.
- **Titles**: PR titles and squash subjects follow `commitlint.config.mts`.
  Check them with
  `printf '%s\n' "$TITLE" | bun run agent-tool bun x commitlint -- --config commitlint.config.mts`
  and branch names with `bun run lint:branch-name <name>`.
- **Merge**: run
  `node_modules/.bin/agent-tool pr merge '' "$REVIEWED_SHA" "$BASE_REF"`
  directly, because `bun run` drops empty arguments. Never use `gh pr merge`.
- **Reset**: after returning to `main`, run `bun run hooks:install` so
  merged hook changes take effect. For the initial installer migration, inspect
  existing copies and follow the adoption step in the development guide.
- **Deploy**: follow [gallery deployment](docs/deployment.md) after merging a
  change to `genesis/`, `src/site/`, `site/`, `assets/brand/`, the `images`
  section of `agent-tool.json`, or `wrangler.jsonc`. Deploy from reset `main`
  and compare the live index with the built artifact. Report a failed deploy
  separately from the merge.
