# ArchiStudio engineering instructions

## Start here
- Read `.agents/skills/archistudio-skill-belt/SKILL.md` before any code, drawing, rendering, BIM, documentation, research, UX or release change.
- Run Spec Kit in the project first (specify → plan → tasks → implement); this repository already uses numbered feature specifications. Do not reinitialise an existing project.
- Use `npm run skill:belt -- --list` or route a particular `--topic`, `--module js/file.js`, or `--control controlId`. Read all returned lane chapters and specialist skills; production assurance is always included. Add an audited route when adding or renaming an application JS module or statically named control.
- Preserve existing working functionality and the user's creative workflow. Keep units, source geometry, semantic identity, lineage and model assumptions traceable. Avoid claims exceeding actual observed implementation scope.
- No new dependency or external tool install, charge, client data upload, or proprietary source/asset use without appropriate review/approval. Local processing and synthetic public test fixtures by default. Explicitly report any network exceptions, source rights and limits.
- Distinguish visuals, provisional concepts, simulation, actual vector output and semantic BIM; model-derived quantities, terrain, parking, service and clash indicators do not establish professional certification.
- Test before code changes, then `npm test` plus relevant targeted browser/independent checks. Record unrun checks and limitations. Respect repository branches; commit only approved, verified work. No automatic merging or publishing the live app.

The existing specialist skills remain authoritative for their respective domains. This belt is a routing and quality contract, not a new runtime subsystem.
