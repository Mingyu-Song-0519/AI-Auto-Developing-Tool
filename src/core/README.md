# Skill Registry

This directory contains the core logic for managing "Skills" - predefined sets of instructions and tools that guide the AI agents.

## Directory Structure
- `.claude/skills/`: Custom skills for the Claude-based workflow.
- `.gemini/skills/`: Skills specifically for Gemini or general use.
- `src/core/skill-registry.ts`: The registry loader and parser.

## Usage
```typescript
const registry = new SkillRegistry();
await registry.loadSkills(['.claude/skills', '.gemini/skills']);

const skill = registry.getSkill('Meta-Prompt Generator');
if (skill) {
  console.log(`Loaded ${skill.name} v${skill.version}`);
}
```

## Skill Metadata Format
Skills are defined in Markdown files with the following header format:
```markdown
# Skill: [Name]
# Version: [x.y.z]
# Description: [Summary]
# Dependencies: [comma-separated names]
```
