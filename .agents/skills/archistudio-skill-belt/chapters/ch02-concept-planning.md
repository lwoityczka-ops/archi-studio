# Chapter 2: Sketch, spoken brief and intelligent concept planning

## Current project capability
Text/voice parser, specified room dimensions, corridor-based layout, missing-space suggestions, user-approved additions and undo; room labels and model editable.

**Boundary:** Speech may use browser online service; code-compliant spatial planning, automatic optimal layouts, and handwriting recognition are not established.

## Decision rules
Keep original brief, parsed facts and assumptions distinct. Explicit dimensions override defaults; show ambiguity rather than guessing. Preview generation and accepted suggestions, preserve existing project until approval, validate geometry, room/door connectivity and undo. Request microphone only from explicit action; typed offline fallback and no audio persistence. Label every generated layout a concept; accessibility, occupancy, fire and municipality decisions need professional checks.

## Implementation entry points
- `js/layoutgen.js`
- `js/voicegen.js`
- `js/app.js`

Read existing specialised skills before modifying their responsibilities: `precision-vector-drawing`. The belt routes to them, not duplicates or overrides them.

## Acceptance gates
- Explicit dimension, decimal comma, number word and unsupported ambiguity fixtures.
- No destructive apply before confirmation; one-step undo and unchanged model on invalid input.
- Microphone denied/offline typed fallback; no saved audio; inspect room connectivity and labelled assumptions.

Relevant existing test scripts: `npm run test:research`, `npm run test:bim`. These are baseline regression hooks; they are not a substitute for the new acceptance cases or a claim that every capability already has independent testing.

## Future opportunity
- Adjacency graphs, constrained layout alternatives, accessible circulation analysis with qualified review.

## Research pointers
- [MDN SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition): Browser support and online-recognition privacy
- [South African National Building Regulations Act](https://www.gov.za/documents/national-building-regulations-and-building-standards-act-16-apr-2015-1302): Jurisdiction information; not SANS text or compliance proof
- [A BIM Professional’s Guide to Learning Archicad](https://subscription.packtpub.com/book/business-and-other/9781803246574/pref/preflvl1sec01/preface): Book catalog/preface only; BIM project workflows

## Room programme and adjacency (015)
Read architectural-room-programme. Sector prompts are optional; counts and area bases explicitly recorded. Source state is visible and reviewed before Sketch to Plan; compare abstract preference diagrams, not a floor plan. Test with test:programme. Actual published IFC space quantity linkage remains future work.

## Milestone 016 — BIM space reconciliation
Read bim-space-reconciliation. A bounded separate semantic source reader inventories exact IfcSpace occurrences, even without renderable geometry. Explicit one-to-one occurrence assignment to programme type, scope and area-basis review, positive unambiguous occurrence published net areas only; no measurement or compliance. No automatic matching approval, edit, or inferred missing physical room. Run test:space-reconciliation.

## Milestone 017 — intelligent room data sheets
Read intelligent-room-data-sheets. Explicit project-specific multidisciplinary questions, review ownership, quantities with basis and source revision; stale/removed evidence is clearly labelled, specialist review is not certification. Optional matching user-supplied BIM summary is not verified against IFC and not a quantity source. Export local A4 text/vector PDF, CSV and full JSON. Run test:room-data.

## 024 — Space and drawing coordination
Link reviewed authored space occurrences to explicit indoor programme types, preserve count/area unknowns, list unresolved brief/sheet prompts, compare related baselines by stable IDs. Generate a separate measured A3 vector plan/schedule packet, visible tag omissions and exact local PDF QA receipt. Rebind and re-review stale inputs; no inferred physical completeness or specialist approval. Run test:space-coordination; see docs/space-drawing-coordination-validation.md.

## Milestone 025: multidisciplinary issue register
Route issues from actual project brief, programme, room data requirements, authored occurrence and drawing revisions. Verify named ownership, same-byte evidence review, stale source and explicit rebind. Administrative closure does not change source decisions or certify compliance. See docs/architectural-issue-management-validation.md.

## Milestone 026: document coordination
Keep file revision identity and source scope independently bound. Record manual sheet/detail/clause/row locators and named reviews of exact local bytes; never infer content correctness, completeness, measured quantities or issue closure. Re-review superseded or changed links, retain history, and check actual register outputs. See docs/document-coordination-validation.md.
