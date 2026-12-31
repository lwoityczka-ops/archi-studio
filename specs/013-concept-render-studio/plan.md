# Implementation plan
1. Test-first pure original texture profiles, metric UV transforms, and rendering budgets.
2. Three.js bridge creates two bounded data textures per active finish, restores classic material values and handles lifecycle. Reuse existing local light field only in Studio; apply exposure and frame/glass styling without camera moves.
3. Add reversible ribbon controls and scoped status/counters; preserve classic GLB and generate provenance in captures/briefs.
4. Validate original pattern examples, Node CPU-side Three.js, full npm tests and targeted headless browser if available; document failed/unrun gates. Route new controls/module through belt, publish isolated branch.
