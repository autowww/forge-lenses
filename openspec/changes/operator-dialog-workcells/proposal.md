# operator-dialog-workcells

## WBS Epic ID

M1E14

## Why

The epic hub needs one operator thread for Classify, Ask, Plan, Debug, Verify, and Apply. OpenSpec stays the record. Chat text does not Charge, and Apply from the dialog does not start a second change.

## What Changes

- Epic hub dialog returns the workcell summary, with the Ask excerpt in a separate answer.
- Plan can allocate the next `M#E#` and writes a Lenses WBS fragment. Accept inserts that fragment and Charges.
- Verify records `not_run` unless a scenario names `pytest tests/….py`.
- Apply writes a request and an evidence card, and leaves execution on the spec board.

## Capabilities

### New Capabilities

- `operator-dialog` — Epic hub dialog modes over one OpenSpec change.

### Modified Capabilities

- *(none)*

## Impact

- **Operators:** Plan tab epic hub dialog.
- **Assay:** Lite scenarios in this change; evidence cards stay on disk until an Element room exists.
