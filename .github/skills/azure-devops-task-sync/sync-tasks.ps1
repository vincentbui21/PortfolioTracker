Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..")).Path
$commandDir = Join-Path $PSScriptRoot "commands"
$templatePath = Join-Path $PSScriptRoot "templates/task-template.txt"
$configPath = Join-Path $PSScriptRoot "config.json"
$outputPath = Join-Path $repoRoot ".task-sync/tasks.txt"

function Get-SyncConfig {
    param(
        [Parameter(Mandatory = $true)][string]$Path
    )

    if (-not (Test-Path -Path $Path)) {
        return @{}
    }

    $raw = Get-Content -Path $Path -Raw
    if ([string]::IsNullOrWhiteSpace($raw)) {
        return @{}
    }

    $cfg = $raw | ConvertFrom-Json
    $table = @{}
    foreach ($p in $cfg.PSObject.Properties) {
        $table[$p.Name] = $p.Value
    }

    return $table
}

function Read-TextWithDefault {
    param(
        [Parameter(Mandatory = $true)][string]$Prompt,
        [AllowNull()][string]$DefaultValue
    )

    if ([string]::IsNullOrWhiteSpace($DefaultValue)) {
        return (Read-Host $Prompt).Trim()
    }

    $value = (Read-Host ("{0} [{1}]" -f $Prompt, $DefaultValue)).Trim()
    if ([string]::IsNullOrWhiteSpace($value)) {
        return $DefaultValue
    }

    return $value
}

function Escape-WiqlLiteral {
    param(
        [Parameter(Mandatory = $true)][string]$Value
    )

    return $Value.Replace("'", "''")
}

function Select-AssigneeEmail {
    param(
        [Parameter(Mandatory = $true)][hashtable]$Config
    )

    $emails = @()
    if ($Config.ContainsKey("assigneeEmails") -and $null -ne $Config["assigneeEmails"]) {
        $emails = @($Config["assigneeEmails"])
    }

    $defaultEmail = ""
    if ($Config.ContainsKey("defaultAssigneeEmail") -and -not [string]::IsNullOrWhiteSpace([string]$Config["defaultAssigneeEmail"])) {
        $defaultEmail = [string]$Config["defaultAssigneeEmail"]
    }

    if ($emails.Count -gt 0) {
        Write-Host ""
        Write-Host "Configured assignee emails:" -ForegroundColor Cyan
        for ($i = 0; $i -lt $emails.Count; $i++) {
            $suffix = ""
            if ($emails[$i] -eq $defaultEmail) {
                $suffix = " (default)"
            }

            Write-Host ("{0}. {1}{2}" -f ($i + 1), $emails[$i], $suffix)
        }

        while ($true) {
            $pick = Read-Host "Choose assignee email number (or press Enter for default)"
            if ([string]::IsNullOrWhiteSpace($pick)) {
                if (-not [string]::IsNullOrWhiteSpace($defaultEmail)) {
                    return $defaultEmail
                }
                return [string]$emails[0]
            }

            if ($pick -match "^\d+$") {
                $index = [int]$pick - 1
                if ($index -ge 0 -and $index -lt $emails.Count) {
                    return [string]$emails[$index]
                }
            }

            Write-Host "Invalid selection." -ForegroundColor Yellow
        }
    }

    return (Read-Host "Enter assignee email for the query").Trim()
}

function Get-TemplateContent {
    param(
        [Parameter(Mandatory = $true)][string]$Path
    )

    if (-not (Test-Path -Path $Path)) {
        throw "Template file not found: $Path"
    }

    return Get-Content -Path $Path -Raw
}

function Get-CommandTemplate {
    param(
        [Parameter(Mandatory = $true)][string]$Path
    )

    if (-not (Test-Path -Path $Path)) {
        throw "Command file not found: $Path"
    }

    return (Get-Content -Path $Path -Raw).Trim()
}

function Resolve-TokenizedText {
    param(
        [Parameter(Mandatory = $true)][string]$Text,
        [Parameter(Mandatory = $true)][hashtable]$Tokens
    )

    $result = $Text
    foreach ($entry in $Tokens.GetEnumerator()) {
        $pattern = "{{{0}}}" -f $entry.Key
        $value = [string]$entry.Value
        $result = $result.Replace($pattern, $value)
    }

    return $result
}

function Extract-WorkItemIds {
    param(
        [AllowNull()]$QueryResult
    )

    if ($null -eq $QueryResult) {
        return @()
    }

    if ($QueryResult.PSObject.Properties.Name -contains "workItems") {
        return @($QueryResult.workItems | ForEach-Object { [int]$_.id })
    }

    $asArray = @($QueryResult)
    $ids = @()
    foreach ($row in $asArray) {
        if ($row.PSObject.Properties.Name -contains "id") {
            $ids += [int]$row.id
            continue
        }

        if (($row.PSObject.Properties.Name -contains "fields") -and ($row.fields.PSObject.Properties.Name -contains "System.Id")) {
            $ids += [int]$row.fields."System.Id"
        }
    }

    return $ids
}

function Invoke-AzJson {
    param(
        [Parameter(Mandatory = $true)][string]$CommandText
    )

    Write-Host "Running: $CommandText" -ForegroundColor DarkGray
    $raw = Invoke-Expression $CommandText

    if (-not $raw) {
        return $null
    }

    $stringRaw = ($raw | Out-String).Trim()
    if (-not $stringRaw) {
        return $null
    }

    return $stringRaw | ConvertFrom-Json
}

function Require-AzTooling {
    if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
        throw "Azure CLI is not installed or not available in PATH."
    }

    $extCheck = az extension show --name azure-devops --output json 2>$null
    if (-not $extCheck) {
        throw "Azure DevOps CLI extension is missing. Install it: az extension add --name azure-devops"
    }
}

function Convert-HtmlToText {
    param(
        [AllowNull()][string]$Html
    )

    if ([string]::IsNullOrWhiteSpace($Html)) {
        return "N/A"
    }

    $withBreaks = $Html -replace "<br\s*/?>", "`n"
    $withoutTags = $withBreaks -replace "<[^>]+>", ""
    $decoded = [System.Net.WebUtility]::HtmlDecode($withoutTags)
    return $decoded.Trim()
}

function Get-AssignedDisplayName {
    param(
        [AllowNull()]$AssignedToField
    )

    if ($null -eq $AssignedToField) {
        return "Unassigned"
    }

    if ($AssignedToField -is [string]) {
        return $AssignedToField
    }

    if ($AssignedToField.PSObject.Properties.Name -contains "displayName") {
        return [string]$AssignedToField.displayName
    }

    return [string]$AssignedToField
}

function Build-RecordText {
    param(
        [Parameter(Mandatory = $true)]$WorkItem,
        [Parameter(Mandatory = $true)][string]$Template,
        [Parameter(Mandatory = $true)][string]$OrgUrl,
        [Parameter(Mandatory = $true)][string]$Project,
        [Parameter(Mandatory = $true)][string]$SyncMode
    )

    $fields = $WorkItem.fields
    $tokens = @{
        "SYNCED_AT" = (Get-Date).ToString("s")
        "ORG_URL" = $OrgUrl
        "PROJECT" = $Project
        "SYNC_MODE" = $SyncMode
        "WORK_ITEM_ID" = [string]$WorkItem.id
        "WORK_ITEM_TYPE" = [string]($fields."System.WorkItemType")
        "TASK_NAME" = [string]($fields."System.Title")
        "STATE" = [string]($fields."System.State")
        "ASSIGNED_TO" = Get-AssignedDisplayName -AssignedToField $fields."System.AssignedTo"
        "PRIORITY" = [string]($fields."Microsoft.VSTS.Common.Priority")
        "TAGS" = [string]($fields."System.Tags")
        "ITERATION_PATH" = [string]($fields."System.IterationPath")
        "DESCRIPTION" = Convert-HtmlToText -Html ([string]$fields."System.Description")
        "ACCEPTANCE_CRITERIA" = Convert-HtmlToText -Html ([string]$fields."Microsoft.VSTS.Common.AcceptanceCriteria")
    }

    foreach ($k in @("WORK_ITEM_TYPE", "TASK_NAME", "STATE", "PRIORITY", "TAGS", "ITERATION_PATH")) {
        if ([string]::IsNullOrWhiteSpace($tokens[$k])) {
            $tokens[$k] = "N/A"
        }
    }

    return Resolve-TokenizedText -Text $Template -Tokens $tokens
}

function Read-Choice {
    param(
        [Parameter(Mandatory = $true)][string]$Prompt,
        [Parameter(Mandatory = $true)][string[]]$Allowed
    )

    while ($true) {
        $value = (Read-Host $Prompt).Trim().ToLowerInvariant()
        if ($Allowed -contains $value) {
            return $value
        }

        Write-Host ("Allowed values: {0}" -f ($Allowed -join ", ")) -ForegroundColor Yellow
    }
}

function Select-Project {
    param(
        [Parameter(Mandatory = $true)]$Projects,
        [AllowNull()][string]$DefaultProject
    )

    if (-not $Projects -or -not $Projects.value) {
        throw "No projects found for this organization."
    }

    $names = @($Projects.value | ForEach-Object { $_.name })

    Write-Host ""
    Write-Host "Available projects:" -ForegroundColor Cyan
    for ($i = 0; $i -lt $names.Count; $i++) {
        $suffix = ""
        if (-not [string]::IsNullOrWhiteSpace($DefaultProject) -and $names[$i] -eq $DefaultProject) {
            $suffix = " (default)"
        }

        Write-Host ("{0}. {1}{2}" -f ($i + 1), $names[$i], $suffix)
    }

    while ($true) {
        $pick = Read-Host "Choose a project number (or press Enter for default)"
        if ([string]::IsNullOrWhiteSpace($pick) -and -not [string]::IsNullOrWhiteSpace($DefaultProject)) {
            if ($names -contains $DefaultProject) {
                return $DefaultProject
            }
        }

        if ($pick -match "^\d+$") {
            $index = [int]$pick - 1
            if ($index -ge 0 -and $index -lt $names.Count) {
                return [string]$names[$index]
            }
        }

        Write-Host "Invalid project selection." -ForegroundColor Yellow
    }
}

function Get-WorkItemById {
    param(
        [Parameter(Mandatory = $true)][int]$Id,
        [Parameter(Mandatory = $true)][string]$OrgUrl,
        [Parameter(Mandatory = $true)][string]$Project
    )

    $template = Get-CommandTemplate -Path (Join-Path $commandDir "get-work-item-by-id.txt")
    $command = Resolve-TokenizedText -Text $template -Tokens @{
        "WORK_ITEM_ID" = $Id
        "ORG_URL" = $OrgUrl
        "PROJECT" = $Project
    }

    return Invoke-AzJson -CommandText $command
}

function Get-AssignedWorkItemIds {
    param(
        [Parameter(Mandatory = $true)][string]$OrgUrl,
        [Parameter(Mandatory = $true)][string]$Project,
        [Parameter(Mandatory = $true)][string]$AssigneeEmail
    )

    $template = Get-CommandTemplate -Path (Join-Path $commandDir "get-assigned-work-item-ids.txt")
    $command = Resolve-TokenizedText -Text $template -Tokens @{
        "ORG_URL" = $OrgUrl
        "PROJECT_ARG" = $Project
        "PROJECT_WIQL" = (Escape-WiqlLiteral -Value $Project)
        "ASSIGNEE_EMAIL" = (Escape-WiqlLiteral -Value $AssigneeEmail)
    }

    $queryResult = Invoke-AzJson -CommandText $command
    return @(Extract-WorkItemIds -QueryResult $queryResult)
}

function Show-Preview {
    param(
        [Parameter(Mandatory = $true)][string]$Preview
    )

    Write-Host ""
    Write-Host "Preview:" -ForegroundColor Cyan
    Write-Host "----------------------------------------"
    Write-Host $Preview
    Write-Host "----------------------------------------"
    Write-Host ""
}

function Save-Preview {
    param(
        [Parameter(Mandatory = $true)][string]$Preview,
        [Parameter(Mandatory = $true)][string]$Path
    )

    Add-Content -Path $Path -Value $Preview
    Add-Content -Path $Path -Value ""
}

function Main {
    Require-AzTooling

    $config = Get-SyncConfig -Path $configPath

    $outputDir = Split-Path -Parent $outputPath
    if (-not (Test-Path -Path $outputDir)) {
        New-Item -ItemType Directory -Path $outputDir -Force | Out-Null
    }

    if (-not (Test-Path -Path $outputPath)) {
        Set-Content -Path $outputPath -Value "# Task Sync Output`n# Confirmed sync records are appended below.`n"
    }

    $listProjectsCommandTemplate = Get-CommandTemplate -Path (Join-Path $commandDir "list-projects.txt")
    $recordTemplate = Get-TemplateContent -Path $templatePath

    $orgDefault = ""
    if ($config.ContainsKey("organizationUrl") -and -not [string]::IsNullOrWhiteSpace([string]$config["organizationUrl"])) {
        $orgDefault = [string]$config["organizationUrl"]
    }

    $orgUrl = Read-TextWithDefault -Prompt "Enter Azure DevOps organization URL (e.g., https://dev.azure.com/your-org)" -DefaultValue $orgDefault
    if ([string]::IsNullOrWhiteSpace($orgUrl)) {
        throw "Organization URL is required."
    }

    $projectCommand = Resolve-TokenizedText -Text $listProjectsCommandTemplate -Tokens @{ "ORG_URL" = $orgUrl }
    $projects = Invoke-AzJson -CommandText $projectCommand
    $projectDefault = ""
    if ($config.ContainsKey("defaultProject") -and -not [string]::IsNullOrWhiteSpace([string]$config["defaultProject"])) {
        $projectDefault = [string]$config["defaultProject"]
    }

    $project = Select-Project -Projects $projects -DefaultProject $projectDefault
    $assigneeEmail = Select-AssigneeEmail -Config $config

    if ([string]::IsNullOrWhiteSpace($assigneeEmail)) {
        throw "Assignee email is required for assigned-task sync."
    }

    Write-Host "Selected project: $project" -ForegroundColor Green
    Write-Host "Assignee email: $assigneeEmail" -ForegroundColor Green

    while ($true) {
        Write-Host ""
        Write-Host "Sync scope selection:" -ForegroundColor Cyan
        Write-Host "1. Specific task by ID"
        Write-Host "2. All tasks assigned to me"

        $scope = Read-Choice -Prompt "Enter 1 or 2" -Allowed @("1", "2")
        $workItems = @()

        if ($scope -eq "1") {
            $idText = Read-Host "Enter work item ID"
            if (-not ($idText -match "^\d+$")) {
                Write-Host "Work item ID must be numeric." -ForegroundColor Yellow
                continue
            }

            $item = Get-WorkItemById -Id ([int]$idText) -OrgUrl $orgUrl -Project $project
            if ($null -eq $item) {
                Write-Host "No work item found." -ForegroundColor Yellow
                continue
            }

            $workItems = @($item)
        }
        else {
            Write-Host ("Fetching work items for Assignee: {0}" -f $assigneeEmail) -ForegroundColor Cyan
            $ids = Get-AssignedWorkItemIds -OrgUrl $orgUrl -Project $project -AssigneeEmail $assigneeEmail
            if ($ids.Count -eq 0) {
                Write-Host "No assigned work items found." -ForegroundColor Yellow
                continue
            }

            foreach ($id in $ids) {
                $item = Get-WorkItemById -Id $id -OrgUrl $orgUrl -Project $project
                if ($null -ne $item) {
                    $workItems += $item
                }
            }

            if ($workItems.Count -eq 0) {
                Write-Host "Assigned work items were found but details could not be loaded." -ForegroundColor Yellow
                continue
            }
        }

        $modeLabel = if ($scope -eq "1") { "single" } else { "assigned-all" }
        $previewRecords = @()
        foreach ($wi in $workItems) {
            $previewRecords += (Build-RecordText -WorkItem $wi -Template $recordTemplate -OrgUrl $orgUrl -Project $project -SyncMode $modeLabel)
        }

        $preview = ($previewRecords -join "`n")
        Show-Preview -Preview $preview

        $confirm = Read-Choice -Prompt "Confirm output? (yes/no/else)" -Allowed @("yes", "no", "else")
        switch ($confirm) {
            "yes" {
                Save-Preview -Preview $preview -Path $outputPath
                Write-Host "Confirmed output saved to .task-sync/tasks.txt" -ForegroundColor Green
                return
            }
            "no" {
                Write-Host "Cancelled. No changes were saved." -ForegroundColor Yellow
                return
            }
            "else" {
                Write-Host "Restarting selection flow so you can retry." -ForegroundColor Cyan
                continue
            }
        }
    }
}

Main
