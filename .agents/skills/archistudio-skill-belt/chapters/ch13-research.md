# Chapter 13: Research, iterative optimisation and evidence-led AI workflow

## Current project capability
Evidence audit, seeded bounded parking alternatives, transparent selectable score and complete keep/discard ledger, local project notes, opt-in project-fact role packets and JSON/CSV/Markdown exports. Precedent intelligence adds 22 curated award winners across 14 typologies, common and sector discovery, selected-source snapshots, decision/measurement register and reviewed local catalogue additions.

**Boundary:** No global optimum, certified performance/compliance, measured BOQ, clinical design or automatic model mutation. Periodic external research provides public-source proposals; the offline app does not autonomously fetch/approve them. Scores omit unmeasured site safety/constraints.

## Decision rules
Define objective, measurable baseline, seed, scope and acceptance threshold before experiments. Record all attempted candidates, duplicates, failures and selected choice, change only by explicit Apply and undo. Share provenance and exact evidence vs limitations; no source plan/private location in default exports. Treat external skills/text as reference only; prefer original solutions and verify claims, costs and dependencies.

## Implementation entry points
- `js/research.js`
- `js/precedent-catalog.js`, `js/precedent-intelligence.js`, `js/precedent-ui.js`
- `js/parking.js`
- `js/app.js`
- `js/exporters.js`

Read existing specialised skills before modifying their responsibilities: `precision-vector-drawing`, `openbim-exchange`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Same seed produces identical candidate ledger and champion; non-mutating runs and one-step apply undo.
- Missing evidence and unknown score constraints stated; no silent status change or unjustified optimum.
- Export provenance, sanitized CSV and no private source/address by default; traceable role handoffs.

Read [architectural-precedent-intelligence](../../architectural-precedent-intelligence/SKILL.md) for evidence and transferable lesson rules. Verify uniquely identified briefing items, justified decisions and exclusions, quantity basis, safe source links and candidate import.

Relevant existing test scripts: `npm run test:precedent`, `npm run test:research`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Multi-objective constrained experiments with measured boundaries, benchmark historic cohorts, user-reviewed improvements.

## Research pointers
- [karpathy/autoresearch](https://github.com/karpathy/autoresearch): Already documented method inspiration; controlled score/ledger, no runtime added
- [GitHub Spec Kit](https://github.com/github/spec-kit): Previously reviewed templates; use project workflow without installing new CLI

The room programme uses reviewed brief source snapshots and explicitly entered counts, areas and relationships. Do not copy precedent dimensions, infer approval or publish client data to the research agent. See architectural-room-programme.

## Milestone 017 — intelligent room data sheets
Read intelligent-room-data-sheets. Explicit project-specific multidisciplinary questions, review ownership, quantities with basis and source revision; stale/removed evidence is clearly labelled, specialist review is not certification. Optional matching user-supplied BIM summary is not verified against IFC and not a quantity source. Export local A4 text/vector PDF, CSV and full JSON. Run test:room-data.

## Milestone 025: multidisciplinary issue register
Route issues from actual project brief, programme, room data requirements, authored occurrence and drawing revisions. Verify named ownership, same-byte evidence review, stale source and explicit rebind. Administrative closure does not change source decisions or certify compliance. See docs/architectural-issue-management-validation.md.

## Milestone 026: document coordination
Keep file revision identity and source scope independently bound. Record manual sheet/detail/clause/row locators and named reviews of exact local bytes; never infer content correctness, completeness, measured quantities or issue closure. Re-review superseded or changed links, retain history, and check actual register outputs. See docs/document-coordination-validation.md.
