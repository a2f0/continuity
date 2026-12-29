# Repository guidance

Resolve the repo with `gh repo view --json nameWithOwner`. Use a feature branch
and conventional commits, preserve unrelated edits, never force-push or add
attribution footers, and open issues only when requested.

## Validation

See [development](docs/development.md) for tools, hooks, layering, and scripts,
and [dependency maintenance](docs/dependency-upgrades.md) for upgrades.

- `bun run check:fast`: static checks, skills, push gate, binaries, Knip, types.
- `bun run check`: `check:fast`, tests, `canon:check`, `genesis:check` (~20 s),
  `site:build`.

Keep `pushGate` in `agent-tool.json` static-only (`lint:push-gate`).

## Output capture

Run tests via `bun run agent-tool bun test --log` and noisy commands via
`bun run agent:run --label <name> -- <cmd>`; inspect
`bun run agent:logs <path>` before accepting exit 0. Run `check`, `check:fast`,
`site:dev`, reviews, and version commands directly.

## Disk space

Never stop or ask on low disk or `ENOSPC`: run
`bun run agent-tool space --ensure 20 --apply` before heavy builds/tests or on
`No space left on device` and continue (subagents too); if that does not free
enough, follow `space-cleanup`.

## Canon and generated output

- `canon/` is the source of truth; run `bun run genesis` and commit `canon/`
  and `genesis/` together. Never hand-edit `genesis/`; CI checks byte-for-byte
  equality on Linux and macOS.
- Derive, do not store (dates, ages, MRZ, display names in `src/canon/derive.ts`
  and `src/render/mrz.ts`; notes read canon via context, see
  `canon/device/notes.ts`).
- Character IDs are permanent; never rename or reuse one (`tearleads` keys on
  them).
- Manage portraits via project-owned `portrait-fidelity` (mirrored in
  `.agents/skills` and `.claude/skills`; `lint:skills`). Every character has a
  photo, so `genesis:check` skips `src/render/placeholder*.ts`; compare that SVG
  across appearances when editing it.
- Keep rendering deterministic (no system fonts, clocks, or unseeded randomness
  in `src/render/` or `src/genesis/`; use `seededRandom`). PDFs
  (`src/render/pdf/`) are uncompressed 7-bit ASCII PDF 1.4, Standard 14 fonts,
  no NUL bytes. WAVs (`src/render/audio.ts`) are pure-TS 16 kHz mono 16-bit PCM.
  Source MP4s (`assets/media/`) need `*.json` provenance sidecars
  (`mediaSha256`, dimensions, `durationMs`, `sourceReferences`) and copy
  verbatim into `genesis/tearleads/`.
- Keep content fictional: fictional people/issuers, non-AAMVA barcodes,
  `555-01XX` phones, RFC 2606 emails, no real jurisdiction designs, no specimen
  watermarks or disclaimers.

## Binary files

Allow binaries only under `agent-tool.json` `binaries.allow`, <= 3 MiB each
(`lint:binary-files`). The guard reads `binaries.allow` from the base commit,
never the PR; add a path only when the user names it, in its own PR before the
files it allows, and never widen to bypass a refusal (stop and ask). Avoid
churning renders.

## Tooling and shipping

Run `agent-tool` via `bun run agent-tool`. After changing `@a2f0/agent-tool`,
`skills.profiles`, or `permissions.executables`, run `bun run agents:sync`,
update `.markdownlint-cli2.jsonc` ignores, and commit lockfile, skills,
manifest, and harness rules together; never edit managed skills
(`agents:check`). Run classified CLIs via `bun run agent-tool bun x <name>`
(`commitlint`, `playwright`: `local`; `wrangler`: `release`).

Repo-specific rules beyond `ship-pr`:

- **Base**: merge pinned base OID; never rebase.
- **Versions**: bump one patch past base
  (`bun run agent-tool versions prepare "$BASE_OID"` before review; never needs
  `genesis`).
- **Titles**: check PR/squash titles with `commitlint.config.mts`
  ([hooks and branches](docs/development.md#hooks-and-branches)).
- **Merge**: run
  `node_modules/.bin/agent-tool pr merge '' "$REVIEWED_SHA" "$BASE_REF"`
  directly (`bun run` drops empty args).
- **Reset**: run `bun run hooks:install` on `main`.
- **Deploy**: follow [gallery deployment](docs/deployment.md) from reset `main`
  after changes to `genesis/`, `src/site/`, `site/`, `assets/brand/`,
  `agent-tool.json` `images`, or `wrangler.jsonc`; verify live vs
  `dist/index.html`.
