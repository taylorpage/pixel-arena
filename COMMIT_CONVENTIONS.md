# Commit conventions

Use the Conventional Commits format:

```text
<type>(<scope>): <summary>
```

The scope is optional and names the area changed. Keep it short and lowercase,
such as `client`, `server`, `shared`, or `combat`.

Use one of these types:

| Type | Use for |
| --- | --- |
| `feat` | A user-facing feature |
| `fix` | A bug fix |
| `docs` | Documentation changes |
| `refactor` | Code changes that do not change behavior |
| `test` | Adding or updating tests |
| `perf` | Performance improvements |
| `build` | Build or dependency changes |
| `ci` | Continuous integration changes |
| `chore` | Other maintenance |

Write a concise summary in the imperative mood, start it with a lowercase
letter, and do not end it with a period. Keep each commit focused on one
logical change; include its related tests and documentation where appropriate.

Examples:

```text
feat(combat): add shield blocking
fix(server): reject invalid player input
docs: describe commit conventions
```

For a commit that needs more context, add a body after a blank line. Explain
why the change was made or any important consequences; do not just repeat the
summary. Add issue references in the footer when relevant, for example
`Closes #123`. Mark incompatible changes with a `BREAKING CHANGE:` footer that
explains what callers or players need to change.

Every commit must end with this sign-off footer:

```text
signed-off-by: Taylor Page <jontaylorpage@gmail.com>
```
