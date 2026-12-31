# Chapter 13: Research, iterative optimisation and evidence-led AI workflow

## Current project capability
Evidence audit, seeded bounded parking alternatives, transparent selectable score and complete keep/discard ledger, local project notes, opt-in project-fact role packets and JSON/CSV/Markdown exports.

**Boundary:** No global optimum, certified performance/compliance, autonomous external agents or automatic model mutation. Scores omit unmeasured site safety/constraints.

## Decision rules
Define objective, measurable baseline, seed, scope and acceptance threshold before experiments. Record all attempted candidates, duplicates, failures and selected choice, change only by explicit Apply and undo. Share provenance and exact evidence vs limitations; no source plan/private location in default exports. Treat external skills/text as reference only; prefer original solutions and verify claims, costs and dependencies.

## Implementation entry points
- `js/research.js`
- `js/parking.js`
- `js/app.js`
- `js/exporters.js`

Read existing specialised skills before modifying their responsibilities: `precision-vector-drawing`, `openbim-exchange`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Same seed produces identical candidate ledger and champion; non-mutating runs and one-step apply undo.
- Missing evidence and unknown score constraints stated; no silent status change or unjustified optimum.
- Export provenance, sanitized CSV and no private source/address by default; traceable role handoffs.

Relevant existing test scripts: `npm run test:research`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Multi-objective constrained experiments with measured boundaries, benchmark historic cohorts, user-reviewed improvements.

## Research pointers
- [karpathy/autoresearch](https://github.com/karpathy/autoresearch): Already documented method inspiration; controlled score/ledger, no runtime added
- [GitHub Spec Kit](https://github.com/github/spec-kit): Previously reviewed templates; use project workflow without installing new CLI
