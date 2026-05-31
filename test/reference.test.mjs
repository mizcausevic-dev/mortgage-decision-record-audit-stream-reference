import { test } from "node:test";
import assert from "node:assert/strict";
import { orchestrate } from "../src/orchestrator.mjs";
import { verify } from "../src/verifier.mjs";
import { requestMortgageAccess } from "../src/mortgage-vault.mjs";

test("orchestrator produces 3 events with no vault denials", () => {
  const { events, denials } = orchestrate();
  assert.equal(events.length, 3);
  assert.equal(denials.length, 0);
});

test("produced stream passes verifier (chain + 2 invariants)", () => {
  const { events } = orchestrate();
  const r = verify(events);
  assert.ok(r.ok, JSON.stringify(r.errors, null, 2));
});

test("vault denies adverse-action-capable kind WITHOUT underwriter (universal rule)", () => {
  // Critical: PropTech requires underwriter EVEN for clean approvals
  const r = requestMortgageAccess({
    kind: "proptech.mortgage.application-decision-recommended",
    action: "recommend",
    human_underwriter_id_tokenized: null,
    outcome_recommendation: "approve",   // clean approve — still requires underwriter under universal rule
    application_completed_at: null
  });
  assert.equal(r.allowed, false);
  assert.match(r.reason, /UNIVERSALLY/);
});

test("vault denies adverse recommendation without ECOA notice", () => {
  const r = requestMortgageAccess({
    kind: "proptech.mortgage.application-decision-recommended",
    human_underwriter_id_tokenized: "tok_uw_1",
    outcome_recommendation: "decline",
    application_completed_at: "2026-10-15T00:00:00Z",
    adverse_action_notice_sent_at: null,
    event_timestamp: "2026-10-20T00:00:00Z"
  });
  assert.equal(r.allowed, false);
  assert.match(r.reason, /ECOA Reg B/);
});

test("vault denies ECOA notice sent >30 days after completed application", () => {
  const r = requestMortgageAccess({
    kind: "proptech.mortgage.application-decision-recommended",
    human_underwriter_id_tokenized: "tok_uw_1",
    outcome_recommendation: "decline",
    application_completed_at: "2026-10-15T00:00:00Z",
    adverse_action_notice_sent_at: "2026-12-01T00:00:00Z",  // 47 days later
    event_timestamp: "2026-10-20T00:00:00Z"
  });
  assert.equal(r.allowed, false);
  assert.match(r.reason, /30-day/);
});

test("vault permits non-adverse-action-capable kind without underwriter", () => {
  // Application-received is informational, not adverse-action-capable
  const r = requestMortgageAccess({
    kind: "proptech.mortgage.application-received",
    human_underwriter_id_tokenized: null
  });
  assert.equal(r.allowed, true);
});

test("verifier catches tampered hash", () => {
  const { events } = orchestrate();
  const tampered = JSON.parse(JSON.stringify(events));
  tampered[1].hash = "0".repeat(64);
  const r = verify(tampered);
  assert.ok(!r.ok);
  assert.ok(r.errors.some((e) => e.includes("hash")));
});

test("verifier catches missing underwriter on adverse-action-capable kind (invariant #1)", () => {
  const { events } = orchestrate();
  const tampered = JSON.parse(JSON.stringify(events));
  delete tampered[2].agent.human_underwriter_id_tokenized;
  const r = verify(tampered);
  assert.ok(!r.ok);
  assert.ok(r.errors.some((e) => e.includes("invariant#1")));
});

test("verifier catches late ECOA notice (invariant #2)", () => {
  const { events } = orchestrate();
  const tampered = JSON.parse(JSON.stringify(events));
  tampered[2].agent.adverse_action_notice_sent_at = "2026-12-01T00:00:00Z";  // 47 days late
  const r = verify(tampered);
  assert.ok(!r.ok);
  assert.ok(r.errors.some((e) => e.includes("30-day notice clock missed")));
});
