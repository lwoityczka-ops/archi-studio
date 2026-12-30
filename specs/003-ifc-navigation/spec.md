# 003 — IFC spatial navigation and independent model coverage

- Inspect independently authored IFC files locally, preserve source schema, compare against an independent geometry engine, document differences without claiming desktop certification.
- Accept IFC4X3_ADD2 only if the existing pinned engine genuinely parses that schema; do not enable arbitrary schema aliases.
- Resolve storey membership from explicit IFC containment and aggregate/nest ancestry, not mesh height or element labels. Ambiguous, cyclic, absent or depth-limited parent paths remain "Unassigned". Spatial references to other storeys do not change primary containment.
- Filter visible rendered elements by storey and IFC class; hide/isolate selected elements, reset all filters, fit visible model; ensure hidden elements cannot be picked or selected from list. Show visible/total count, clear selection when hidden, retain source identity.
- Keep file contents and previews local, existing editable model unchanged, worker/mesh budgets and cleanup intact.
- No new production dependency or native RVT/PLN support, no edit or merge to main. External examples tested from their public source; do not redistribute external IFC models in this repository.
