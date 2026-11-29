# Working agreement for Claude

See `docs/SPEC.md` for the agreed product spec.

## Ground rules

- **Ask before installing anything.** Always check with the repo owner before adding or installing a new package or dependency (npm, pip, git, vendored code, etc.), or running any remote script or installer (`curl | sh`, `npx <tool>`, `playwright install`, and so on).
- **Include a security review with every request.** When proposing a package or script, give your own review of its security posture, covering:
  - who maintains it and how widely used and actively maintained it is
  - the size of its dependency tree, plus any install-time scripts (`preinstall`/`install`/`postinstall`)
  - known advisories (for example from `npm audit`)
  - what access it needs at runtime
  - lighter or safer alternatives, if there are any
- Approval covers only the packages and versions that were presented. A new package or a major version bump needs a new request.

## Commit messages

A short summary line, then three sections written for a human reviewer:

```
<Short summary line>

Changes:
- ...

Motivation:
- ...

Testing:
- ...
```

- Use plain, simple English and a few bullet points. Avoid long sentences or paragraphs.
- Put the most important items first.
- Don't describe implementation details, or how you got to the result, unless a reviewer needs it to understand the change (for example a very non-obvious architectural decision).
