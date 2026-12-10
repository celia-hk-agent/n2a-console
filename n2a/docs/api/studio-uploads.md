# Frontend Console task uploads and API inspector

`POST /api/studio/uploads` accepts a raw ZIP body with `Content-Type: application/zip` and the current visitor cookie. The response uses the Console envelope (`ok`, `data` or `error`). On success, `data` contains `id`, `title`, `source: "upload"`, `files` (declared input paths), and `bytes` (retained bytes). An example successful shape is:

```json
{"ok":true,"data":{"id":"upload-<generated-id>","title":"My task","source":"upload","files":["task.json","initial_state.json","scenario.json","USER.md","MEMORY.md","evaluator.py"],"bytes":12345}}
```

The ID and byte count above are placeholders. Use `GET /api/studio/session` first to establish the cookie, then upload and use the returned ID with the existing task preview/package and job launch routes. The UI handles this automatically. Uploading does not start an experiment.

Archives contain exactly one `task.json`, at the root or inside a single top-level folder. All files must be inside that task folder. The current package loader validates task, initial state and scenario schemas, file references, event dependencies and semantic constraints. Only declared files are retained. Evaluators are never imported or executed by the upload endpoint; they run later within the experiment container. Extra modules, pip requirements, Agent source and framework source are not installed by this feature.

Limits: 20 MiB ZIP, 40 MiB expanded, 8 MiB per file, 200 files, 400 total directory entries, and 20 packages per visitor. Hidden files, links, special files, encrypted ZIPs, duplicate paths and path traversal are rejected. Invalid requests return 400; foreign visitor task access returns 403. Failed imports leave no partial task. An import is published atomically after validation.

Files live under `runs/uploads/<owner-digest>/upload-<id>/`. Uploads appear only in their owner's task list; preview and launch resolve the same owner-scoped path. Repeated uploads create independent IDs, even when the task's declared ID is identical. Clearing the visitor cookie loses browser access to those uploads; this is visitor isolation, not an account or authentication system. Deployment access controls still apply.

The API inspector and `/infra.html?page=api&method=<method>` reference share metadata derived from the executable API catalog. Required fields, optional omission, nested objects, arrays, enums, numbers, booleans and nullable values are preserved. Browser validation assists editing; service validation and authorization remain authoritative. The Debug write gate is unchanged. Examples are schema-valid request shapes, not claims that placeholder record IDs exist. See [all phone methods](phone-tools.md) for parameter tables and examples.
