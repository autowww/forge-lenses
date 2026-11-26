## Purpose

The epic hub dialog is the operator thread for one epic. OpenSpec remains the acceptance record.

## ADDED Requirements

### Requirement: Ask stays read-only

The epic hub Ask mode SHALL return the workcell summary and SHALL NOT write under `openspec/`.

#### Scenario: ask does not change the change folder

- **WHEN** the operator sends an Ask message for an existing epic
- **THEN** the reply names that epic and the change folder is unchanged

Check: pytest tests/test_epic_hub_dialog.py

### Requirement: Apply stays on the spec board

The epic hub Apply mode SHALL record an evidence card and SHALL NOT invoke the implementation worker from the dialog.

#### Scenario: apply does not run the worker

- **WHEN** the operator sends Apply from the epic hub dialog
- **THEN** the reply says Apply stays on the spec board and no workcell result file is produced
