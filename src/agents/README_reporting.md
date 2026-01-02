# Reporting Agent

The Reporting Agent is responsible for the final output stage of the workflow, automating the generation of documentation and tracking project history.

## Features
- **Changelog Generation**: Automatically produces a `CHANGELOG.md` from a list of technical changes.
- **Walkthrough Generation**: Creates project walkthroughs summarizing achievements and key technical details.
- **Git Simulation**: Simulates commit and push operations to provide a complete workflow feedback loop.

## Key Methods
- `generateChangelog(changes: string[])`: Writes a formatted changelog to the project root.
- `generateWalkthrough(data: { title: string; highlights: string[] })`: Generates a structured walkthrough document.
- `simulateGitCommit(message: string)`: Mimics the finalization of a task in version control.
