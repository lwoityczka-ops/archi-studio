# AEC agent bridge contracts

Use separate reader, planner, writer, reviewer and publisher responsibilities. Read-only by default, no unreviewed MCP activation. Readers accept approved synthetic models and emit sanitised geometry/property summaries. Planner produces an explicit proposed patch and assumptions. Writer must operate in a disposable copy only and requires written approval, validated schema and rollback. Independent reviewer validates units, GUIDs, geometry and property differences; publisher acts only after owner approval. Never move from read to write implicitly.

Use existing IFC import/export and synthetic validation evidence before desktop tests. Revit, Dynamo, Archicad and MultiConn compatibility are not inferred, and native desktop testing remains outstanding. Provider templates are not runnable MCP configuration. Review package provenance, licence, telemetry, dependencies, secrets, hardware and cost before any activation and separate read and write credentials.
