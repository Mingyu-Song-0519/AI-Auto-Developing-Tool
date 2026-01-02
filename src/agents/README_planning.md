# Planning Agent

The Planning Agent is responsible for transforming initial user requests into structured technical specifications.

## Logic Flow
1. **Prompt Enhancement**: Uses the `Prompt Enhancer` skill to inject project context (tech stack, architecture rules) into the user's raw input.
2. **Specification Generation**: Uses the `Meta-Prompt Generator` skill to produce a detailed development plan, including clarification questions and architecture definitions.

## Key Methods
- `enhancePrompt(request: string)`: Returns a contextualized version of the user request.
- `generateSpecification(request: string)`: Returns a full technical specification document.

## Used Skills
- `Prompt Enhancer`: Context injection.
- `Meta-Prompt Generator`: Plan generation.
