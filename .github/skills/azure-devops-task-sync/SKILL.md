---
name: azure-devops-task-sync
description: Sync a specific Azure DevOps work item by ID or all work items assigned to me, preview output, confirm with yes/no/else, then persist to .task-sync/tasks.txt.
---

# Azure DevOps Task Sync

## Purpose

Sync Azure DevOps work items into a local text file for downstream planning workflows.

## Required Files

- Commands:
  - `.github/skills/azure-devops-task-sync/commands/list-projects.txt`
  - `.github/skills/azure-devops-task-sync/commands/get-work-item-by-id.txt`
  - `.github/skills/azure-devops-task-sync/commands/get-assigned-work-item-ids.txt`
- Template:
  - `.github/skills/azure-devops-task-sync/templates/task-template.txt`
- Output:
  - `.task-sync/tasks.txt`
- Runner:
  - `.github/skills/azure-devops-task-sync/sync-tasks.ps1`
- Config:
  - `.github/skills/azure-devops-task-sync/config.json`
  - `.github/skills/azure-devops-task-sync/config.example.json`

## Workflow

1. Ask for Azure DevOps organization URL.
2. Execute project-list command from `.github/skills/azure-devops-task-sync/commands/list-projects.txt`.
3. Ask user to pick one project from the returned list.
4. Ask sync scope:
   - `1` Specific task by ID
   - `2` All tasks assigned to me
5. Execute referenced command file(s):
  - Option 1: run `.github/skills/azure-devops-task-sync/commands/get-work-item-by-id.txt`
  - Option 2: first print `Fetching work items for Assignee: <email>` in chat, then run `.github/skills/azure-devops-task-sync/commands/get-assigned-work-item-ids.txt`, then fetch each item using `.github/skills/azure-devops-task-sync/commands/get-work-item-by-id.txt`
6. Normalize work-item fields into `.github/skills/azure-devops-task-sync/templates/task-template.txt`.
7. Show preview to user and ask confirmation with exactly three options:
   - `yes`
   - `no`
   - `else`
8. Before saving, ensure `.task-sync/` exists and create `.task-sync/tasks.txt` if it does not exist yet.
9. Save preview to `.task-sync/tasks.txt` only when user selects `yes`.
10. If user selects `no`, exit without changes.
11. If user selects `else`, rerun selection and sync flow.

## Notes

- Keep Azure CLI commands in command files and do not hardcode command strings in prompts.
- Keep formatting controlled by template file so sync output remains consistent.
- Use `config.json` to predefine organization URL, assignee email list, default assignee, and default project.

## Chat Slash Command

- Use `/azure-devops-task-sync` as the single command for this workflow.
- This command runs the same project selection, sync scope, preview, and yes/no/else confirmation flow.
