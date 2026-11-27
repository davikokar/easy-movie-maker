# ADR-0010: Project file versioning and validation

- Status: Active
- Date: 2026-11-27
- Decision makers: The user and Planner

## Context

A project file (`.mmproj`, ADR-0005, architecture §6.1) holds the user's work. It outlives the app
version that wrote it and moves between devices whose apps are updated separately, desktop and
Android, so an app will meet files written by older and by newer versions of itself. The project
model will change: Phase 8 and later work add to it.

Architecture §5.3 asked for validation on load, a chain of migrations for older files, and a
read-only open for a file with a "newer major version", but architecture §5.2 types
`schemaVersion` as one number, so "major" had no meaning. It also left open what happens to a field
an app does not know. An app can reject such a field, drop it, or keep it; dropping it loses data
on the next save without anyone noticing, whether the field came from a newer app or from a typing
mistake.

`core` parses, validates, migrates, and serializes project files as pure functions; reading and
writing the bytes belong to `platform` (architecture §4, §13.1). The runtime schema library is Zod
(approved 2026-11-27, Phase 1 Q1.4). No project file exists outside the tests yet, and the details
of schema version 1 are still open to the user's review (Phase 1 design document §4). The app has
one user, for whom updating an app is cheap.

## Decision

- **One integer version.** `schemaVersion` is a positive integer, and there is no minor version:
  every increase counts as major for the apps that predate it. Once schema version 1 is frozen
  (below), every change to the project model, an added optional field included, raises it and adds
  a migration from the previous version, tested from a stored fixture of that version.
- **An app edits files up to its own version.** A file whose `schemaVersion` is at most the app's
  is editable. An older file is first upgraded by the ordered chain of migrations and is then
  treated as a file of the app's version, which is the version it is saved with.
- **Editable files are validated strictly.** On load, a file the app may edit, after any migration,
  must pass the schema of the app's version and the model's invariants. Any failure rejects the
  file with a typed error naming the JSON path of each problem. A field the schema does not define
  is such a failure, at its path, so it is never dropped silently on the next save. Nothing is
  repaired or dropped on load. Values from an open set are not unknown fields: an unknown preset ID
  and its parameters load and are saved unchanged (ADR-0007, architecture §5.2).
- **A newer file opens read-only.** A file whose `schemaVersion` is greater than the app's is read
  leniently: fields the app does not know are ignored at every level, and the fields it knows must
  pass the same schema and invariants. If they pass, the project opens read-only with a reason
  that gives the file's version and the app's; if they fail, it does not open, and the error names
  the paths. The app disables editing and saving and explains why; updating the app makes the file
  editable. `serializeProject` refuses any project whose `schemaVersion` is not the app's own, so
  a lenient read is never written back.
- **Schema version 1 is frozen** when the user has reviewed the decisions of Phase 1 stage 1.2
  (Phase 1 design document §4), and at the latest before Phase 6 saves the first real project
  file. Until then a change the user asks for is made in place, its fixtures included, without
  raising `schemaVersion` or adding a migration, because no real project file exists. From the
  freeze on, the rules above apply without exception, and a stored fixture is never edited; a
  later version adds its fixtures beside the old ones. The freeze date is recorded in the roadmap's
  approvals and in the Phase 1 design document.

## Alternatives Considered

- **A two-part version (`major.minor`).** An older app would edit a file with a newer minor
  version, so it would have to keep or drop the fields it does not know (the next two
  alternatives), and every model change would need a judgement whether it is minor; a wrong
  judgement loses data in older apps. For one user, updating the app is cheaper.
- **Always ignore unknown fields.** Simple, and older apps could edit newer files, but any field an
  app does not know, from a newer app or misspelt by a bug or by hand, disappears on the next save
  without anyone noticing.
- **Keep unknown fields through a round trip.** No loss in principle, but every command that
  copies, splits, pastes between projects, or re-anchors items would have to carry fields it does
  not understand, and an edit could break a constraint that only a newer field expresses. Complex
  and easy to get wrong.
- **Reject newer files outright.** Simplest, but an older device could not even show the project;
  the lenient read costs little because it reuses the app's own schema.
- **Migrate from the first version written, with no freeze.** Every change from the user's review
  of version 1 would need a migration and a fixture, for files that exist only in tests. Freezing
  later than the first real save would let user files break without a migration.

## Consequences

### Positive

- No field is lost silently: an editable file loads completely or is rejected with the path of what
  is wrong, and an older app never overwrites a newer file.
- Compatibility is one comparison of two integers; no model change has to be classified.
- Unknown preset IDs and their parameters still survive load and save, so a new preset version
  needs no schema change.
- An older app can still show a newer project.
- Migrations and fixtures start from a version 1 the user has reviewed.

### Negative

- After the freeze, any model change, even an added optional field, makes every older app open new
  files read-only; editing on another device needs an app update there.
- Saving a migrated file raises its version, so apps older than the one that saved it can then only
  read it.
- A file with a field the schema does not define, edited by hand or written by another tool, cannot
  be edited until it is corrected.
- A read-only project is shown without the fields the app ignored, so its preview can differ from
  what the newer app shows, and anything taken out of it, for example by copying clips, lacks them
  too.
- Unpacking a packaged project (`.mmpack`) rewrites the asset locations, which is a save, so an
  older app cannot unpack a package that holds a newer project into an editable one.
- Every model change after the freeze costs a migration and a stored fixture, and the fixtures
  accumulate.

## References

- Architecture §4, §5.2, §5.3, §6, §6.1, §13.1
- [Phase 1 design document](../design/phase-1-core-model.md): stage 1.2 *Plan* (rules S6 and F1 to
  F9), §4, §5 (Q1.7 and Q1.8)
- ADR-0005, ADR-0007
- [Test instructions](../../.github/instructions/tests.instructions.md): *Rules the architecture
  already fixes* (migrations tested from stored fixtures)
- `AGENTS.md` *Conventions* (*Schema changes migrate*)
- Glossary: *Project file*, *Project revision*
