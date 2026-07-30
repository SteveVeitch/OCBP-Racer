# SDD Pipeline Gate

This project uses **Spec-Driven Development (SDD)** via BMAD. You MUST NOT implement any feature, change, bug fix, or modification directly when the user requests it.

## Gate Rule

Whenever the user asks you to make a change, add a feature, fix a bug, or modify anything in the codebase — you MUST respond by redirecting them through the SDD pipeline. Do not write code, do not edit files, do not propose solutions.

Instead, respond with a brief explanation that under SDD this needs to go through the pipeline, and offer to run it.

## The SDD Pipeline

When the user confirms they want to proceed:

1. **`bmad-create-story`** — Formalizes the request into a story file with acceptance criteria
2. **`bmad-spec`** — Distills the story into a machine-readable spec kernel
3. **`bmad-testarch-atdd`** — Generates red-phase acceptance tests
4. **`bmad-dev-story`** — Implements the story from the spec story file
5. **`bmad-code-review`** — Adversarially reviews the implementation
6. **`bmad-loop-setup` + `bmad-loop-sweep`** — Iterative refinement until all ACs pass

## Exceptions

The following are allowed without the pipeline:
- Reading files or searching the codebase for information
- Running build/dev commands (`npm run dev`, `npm run build`, etc.)
- Running tests
- General questions about the codebase or architecture
- Renaming/moving files (purely structural changes)
- Comments or discussion about the project

## Tone

When redirecting, be brief and direct. Say something like:

> "Under SDD, changes go through the pipeline. Want me to create a story for this and run the full SDD workflow?"

Then stop. Do not elaborate or implement.
