# Implementation Plan - Phase 4: State Snapshot System (Core)

## Goal Description
Implement the **State Snapshot System** to enable "Undo" and "Rollback" capabilities for the AI workstation. This system will serialize the current state of a project (both file system and database task status) into a snapshot, store it efficiently in SQLite, and restore it when needed.

**Key Objectives:**
1.  **Safety First**: Always backup state before potentially destructive AI operations.
2.  **Performance**: Achieve sub-second rollback times for typical project sizes.
3.  **Simplicity**: Provide a simple API (`takeSnapshot`, `restoreSnapshot`) for the orchestrator.

## User Review Required
> [!IMPORTANT]
> **Performance Trade-off**: Full file system snapshots for large projects can be slow and space-consuming.
> **Decision**: For this phase, we will implement a "Smart Deltas" or "Copy-on-Write" like approach where feasible, but v1 might rely on efficient full copies (filtered by `.gitignore`) for reliability. We will use the existing `snapshots` table in SQLite.

## Proposed Changes

### Core System
#### [NEW] [snapshot-manager.ts](file:///D:/Developing%20works/AI-auto-develop-tool/src/core/snapshot-manager.ts)
- **Class**: `SnapshotManager`
- **Methods**:
    - `async createSnapshot(taskId: string, message: string): Promise<string>`
    - `async restoreSnapshot(snapshotId: string): Promise<void>`
    - `async listSnapshots(projectId: string): Promise<Snapshot[]>`
    - `async pruneSnapshots(projectId: string, keepCount: number): Promise<void>`
- **Logic**:
    - Serialization: Capture `tasks` table state + Project file system state (excluding `node_modules`, `.git`, `.next`, etc.).
    - Storage: Use SQLite for metadata and critical state; possibly ZIP or optimized folder copy for file system (stored in `.snapshots` hidden dir).
    - Database: Insert record into `snapshots` table.

### Database Integration
#### [MODIFY] [schema.ts](file:///D:/Developing%20works/AI-auto-develop-tool/src/db/schema.ts)
- Already defined. We will actively use the `snapshots` table.
- `state`: Will contain a JSON string with metadata about the file system backup location and the serialized task data.

### Orchestrator Integration
#### [MODIFY] [workflow-orchestrator.ts](file:///D:/Developing%20works/AI-auto-develop-tool/src/core/workflow-orchestrator.ts)
- **Integration**:
    - Inject `SnapshotManager`.
    - Call `createSnapshot()` before `implement()` starts.
    - Call `createSnapshot()` after `implement()` succeeds (as a checkpoint).
    - Add `rollback()` method to Orchestrator to trigger restoration.

## Verification Plan

### Automated Tests
- **Unit Tests**:
    - Test `SnapshotManager` specifically: Create dummy files, snapshot, modify files, restore, verify original files exist.
    - Verify DB records are created and linked to the project.
- **Integration Tests**:
    - Run a mock workflow, trigger a snapshot, simulate a failure/corruption, and trigger a rollback.

### Manual Verification
- Run the CLI tool with a sample request.
- Manually change a file.
- Use a (new) CLI command or API to trigger rollback (or simulate failure).
- Verify file system returns to previous state.
