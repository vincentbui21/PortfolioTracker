---
name: azure-devops-task-sync
description: Sync a specific Azure DevOps work item by ID or all work items assigned to me, preview output, confirm with yes/no/else, then persist to .task-sync/tasks.txt.
---

# Azure DevOps Task Sync

## Purpose

Sync Azure DevOps work items into a local text file for downstream planning workflows.

## Required Files

- Commands:
  - `.task-sync/commands/list-projects.txt`
  - `.task-sync/commands/get-work-item-by-id.txt`
  - `.task-sync/commands/get-assigned-work-item-ids.txt`
- Template:
  - `.task-sync/templates/task-template.txt`
- Output:
  - `.task-sync/tasks.txt`
- Runner:
  - `.task-sync/sync-tasks.ps1`

## Workflow

1. Ask for Azure DevOps organization URL.
2. Execute project-list command from `.task-sync/commands/list-projects.txt`.
3. Ask user to pick one project from the returned list.
4. Ask sync scope:
   - `1` Specific task by ID
   - `2` All tasks assigned to me
5. Execute referenced command file(s):
   - Option 1: run `.task-sync/commands/get-work-item-by-id.txt`
   - Option 2: run `.task-sync/commands/get-assigned-work-item-ids.txt`, then fetch each item using `.task-sync/commands/get-work-item-by-id.txt`
6. Normalize work-item fields into `.task-sync/templates/task-template.txt`.
7. Show preview to user and ask confirmation with exactly three options:
   - `yes`
   - `no`
   - `else`
8. Save preview to `.task-sync/tasks.txt` only when user selects `yes`.
9. If user selects `no`, exit without changes.
10. If user selects `else`, rerun selection and sync flow.

## Notes

- Keep Azure CLI commands in command files and do not hardcode command strings in prompts.
- Keep formatting controlled by template file so sync output remains consistent.
