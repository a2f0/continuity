# Repository guidance

Resolve the repo with `gh repo view --json nameWithOwner`. Use a feature branch
and conventional commits, preserve unrelated edits, never force-push or add
attribution footers, and open issues only when requested.

## Validation

See [development](docs/development.md) for pinned tools, hooks, module layering,
and scripts, and [dependency maintenance](docs/dependency-upgrades.md) for
upgrade constraints.

- `bun run check:fast`: static checks, skills, push gate, binaries, Knip, types.
- `bun run check`: `check:fast`, tests, `canon:check`, `genesis:check` (~20 s),
  and `site:build`.

Keep `pushGate` in `agent-tool.json` static-only (`lint:push-gate`).

## Output capture

Run tests via `bun run agent-tool bun test --log` and noisy commands via
`bun run agent:run --label <name> -- <cmd>`, inspecting
`bun run agent:logs <path>` before accepting exit 0. Run `check`, `check:fast`,
`site:dev`, reviews, and version commands directly.

## Disk space

Never stop or ask on low disk or `ENOSPC`: run
`bun run agent-tool space --ensure 20 --apply` before heavy builds/tests or on
`No space left on device` and continue (subagents too); otherwise use
`space-cleanup`.

## Canon and generated output

- `canon/` is the source of truth; run `bun run genesis` and commit `canon/`
  and `genesis/` together. Never hand-edit `genesis/`; CI verifies byte-for-byte
  equality on Linux and macOS.
- Derive, do not store (dates, ages, MRZ, display names in `src/canon/derive.ts`
  and `src/render/mrz.ts`; notes read canon via context, see
  `canon/device/notes.ts`).
- Character IDs are permanent: never rename or reuse one (`tearleads` keys on
  them).
- Manage portraits with the project-owned `portrait-fidelity` skill (kept
  byte-identical in `.agents/skills` and `.claude/skills`, checked by
  `bun run lint:skills`). Every character has a photo, so `genesis:check` never
  draws `src/render/placeholder*.ts`; compare that SVG across appearances when
  changing it.
- Keep rendering deterministic (no system fonts, clocks, or unseeded randomness
  in `src/render/` or `src/genesis/`; use `seededRandom`). PDFs
  (`src/render/pdf/`) are uncompressed 7-bit ASCII PDF 1.4 using Standard 14
  fonts with no NUL bytes. Audio WAVs (`src/render/audio.ts`) are pure-TS 16 kHz
  mono 16-bit PCM. Source MP4s (`assets/media/`) need `*.json` provenance
  sidecars (`mediaSha256`, dimensions, `durationMs`, `sourceReferences`) and
  copy verbatim into `genesis/tearleads/`.
- Keep content fictional: fictional people/issuers, non-AAMVA barcodes,
  `555-01XX` phones, RFC 2606 emails, no real jurisdiction designs, and no
  specimen watermarks or disclaimer labels.

## Binary files

Allow binaries only at paths in `agent-tool.json` `binaries.allow`, each <=
3 MiB (`bun run lint:binary-files`). The guard reads `binaries.allow` from the
base commit, never the PR; add paths only when named by the user in a prior PR,
and stop to ask if refused. Avoid churning renders without reason.

## Tooling and shipping

After changing `@a2f0/agent-tool` or `permissions.executables`, run
`bun run agents:sync` and commit lockfile, skills, manifest, and harness rules
together; never edit managed skills (`bun run agents:check`). Run classified
CLIs via `bun run agent-tool bun x <name>` (`commitlint`, `playwright` are
`local`; `wrangler` is `release`).

Repo-specific rules beyond `ship-pr`:

- **Base**: merge the pinned base OID; never rebase.
- **Versions**: bump one patch past the merge base
  (`bun run agent-tool versions prepare "$BASE_OID"` before review; never
  requires regenerating `genesis/`).
- **Merge**: run
  `node_modules/.bin/agent-tool pr merge '' "$REVIEWED_SHA" "$BASE_REF"`
  directly (`bun run` drops empty args).
- **Reset**: run `bun run hooks:install` after returning to `main`.
- **Deploy**: follow [gallery deployment](docs/deployment.md) from reset `main`
  after merging changes to `genesis/`, `src/site/`, `site/`, `assets/brand/`,
  `agent-tool.json` `images`, or `wrangler.jsonc`; verify live vs
  `dist/index.html`.
