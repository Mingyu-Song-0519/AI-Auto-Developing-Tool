# Validation Agent

The Validation Agent is the quality assurance layer of the workflow. It performs static analysis and remediation to ensure code quality and security.

## Features
- **Issue Detection**: Analyzes code for quality issues (e.g., unused variables) and security vulnerabilities (e.g., hardcoded secrets).
- **Automated Remediation**: Provides a mechanism to automatically fix minor issues detected during the analysis phase.
- **Skill Integration**: Leverages the `sc:analyze` and `codex-review` skills for thorough verification.

## Key Methods
- `analyze(code: string)`: Returns a `ValidationReport` containing the status and a list of identified issues.
- `remediate(code: string)`: Attempts to automatically fix identified issues and returns the updated code.
