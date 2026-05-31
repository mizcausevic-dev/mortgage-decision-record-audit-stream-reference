# Changelog

## [0.1] — 2026-05-31

### Added

- Initial AGPL-3.0 reference implementation.
- **`mortgage-vault.mjs`** — In-memory mock mortgage-decisioning vault enforcing PropTech-unique universal underwriter rule + ECOA 30-day adverse-action notice clock.
- **`event-builder.mjs`** — Canonical-JSON SHA-256 hash-chained `Chain` class.
- **`orchestrator.mjs`** — 3-step Pacific Coast Mortgage Holdings × VendorR LoanDecision v5.2 trajectory: application received → AI underwriting analysis → application decision recommended (`approve-with-conditions`).
- **`verifier.mjs`** — Independent post-hoc verifier with 2 invariants:
  - **#1 Universal human-underwriter** — fires on all 5 adverse-action-capable kinds regardless of outcome (PropTech-unique)
  - **#2 ECOA Reg B 30-day adverse-action notice clock** — fires on adverse recommendations with completed application timestamp
- **`cli.mjs`** — `npm start` orchestrates + writes stream + runs verifier.
- 9 unit tests covering: orchestrator output, verifier on canonical stream, vault denial of clean `approve` without underwriter (testing the universal rule), vault denial of adverse-rec without ECOA notice, vault denial of late ECOA notice (47-day case), vault permit of informational kinds without underwriter, tampered-hash detection, 2 verifier-trip cases (missing underwriter + late ECOA notice).

### Notable

- **PropTech is structurally distinct from every other Suite vertical.** Every other vertical scopes the human-required invariant to *adverse* outcomes only; PropTech makes it universal on adverse-action-capable kinds because the audit trail itself is the protection against post-hoc reverse-engineering claims under Fair Housing + Reg B.
- **Third wall-clock pattern added to the Suite catalog.** ECOA's 30-day notice anchors on *application completeness*, not the AI event timestamp. Distinct from forward-from-event (DefenseTech 72h, EnergyTech 1h) and backward-before-event (HR Tech LL 144 14-day) and must-precede precondition (EdTech COPPA). The Suite now has 4 distinct temporal patterns covered by reference impls.
- **`approve-with-conditions` as exemplar adverse recommendation.** Catches a subtle point: Reg B treats any term change from the original application as adverse, even though it's not a flat decline. The canonical trajectory exercises this nuance.

### Not yet

- HMDA reporting field projection (LAR fields not stamped on events).
- TILA Reg Z TRID timing invariants on origination workflow.
- RESPA Reg X loss-mitigation timing on `modification-decision-recommended`.
- Multi-state disclosure (CA, NY mortgage law overlays).
- ed25519 event signing.
