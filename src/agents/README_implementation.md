# Implementation Agent

The Implementation Agent is the execution layer of the workflow. it generates high-fidelity code adhering to architectural standards for Next.js 15.

## Features
- **Code Generation**: Integrates the `sc:implement` skill to produce functional code templates.
- **Architecture Enforcement**: Uses the `Architecture Validator` to ensure all files follow Next.js 15 App Router standards (e.g., automatically redirecting `src/pages` to `src/app`).
- **Style Compliance**: Injects UI/UX guidelines from the `Landing Page Guide` into generated components.

## Key Methods
- `implement(spec: string)`: Parses a specification and generates validated files in the project root.

## Architecture Validator
The `ArchitectureValidator` utility ensures that:
- Files are placed in `src/app` instead of `src/pages`.
- Route naming conventions are followed (e.g., `src/app/home/page.tsx`).
