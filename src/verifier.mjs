// verifier.mjs — Validates the produced stream against PropTech's 2 invariants.

import { canonicalize, sha256, ZERO_HASH } from "./event-builder.mjs";

const ADVERSE_ACTION_CAPABLE_KINDS = new Set([
  "proptech.mortgage.application-decision-recommended",
  "proptech.mortgage.refinance-decision-recommended",
  "proptech.mortgage.modification-decision-recommended",
  "proptech.mortgage.pricing-decision-recommended",
  "proptech.mortgage.appraisal-review-recommended"
]);

const ADVERSE_RECOMMENDATIONS = new Set([
  "decline", "approve-with-conditions", "counter-offer", "withdraw-incomplete"
]);

const ECOA_30_DAY_NOTICE_MS = 30 * 24 * 60 * 60 * 1000;

export function verify(events) {
  const errors = [];

  // Chain integrity
  let expectedPrev = ZERO_HASH;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.prev_hash !== expectedPrev) errors.push(`chain: event[${i}] (${e.event_id}) prev_hash mismatch`);
    const { hash: _h, ...body } = e;
    if (e.hash !== sha256(canonicalize(body))) errors.push(`chain: event[${i}] (${e.event_id}) hash mismatch`);
    expectedPrev = e.hash;
  }

  // Invariant #1: human_underwriter_required UNIVERSAL on adverse-action-capable kinds
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (ADVERSE_ACTION_CAPABLE_KINDS.has(e.kind)) {
      if (!e.agent?.human_underwriter_id_tokenized) {
        errors.push(`invariant#1: event[${i}] (${e.event_id}) adverse-action-capable kind "${e.kind}" requires agent.human_underwriter_id_tokenized UNIVERSALLY (PropTech-unique universal-not-scoped rule)`);
      }
    }
  }

  // Invariant #2: ECOA 30-day adverse-action notice
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (ADVERSE_RECOMMENDATIONS.has(e.outcome?.recommendation) && e.agent?.application_completed_at) {
      const noticeAt = e.agent?.adverse_action_notice_sent_at;
      if (!noticeAt) {
        errors.push(`invariant#2: event[${i}] (${e.event_id}) adverse recommendation "${e.outcome.recommendation}" requires agent.adverse_action_notice_sent_at (ECOA Reg B 12 CFR §1002.9)`);
      } else {
        const completedMs = new Date(e.agent.application_completed_at).getTime();
        const noticeMs = new Date(noticeAt).getTime();
        if (noticeMs - completedMs > ECOA_30_DAY_NOTICE_MS) {
          errors.push(`invariant#2: event[${i}] (${e.event_id}) ECOA 30-day notice clock missed (sent ${Math.round((noticeMs - completedMs) / (24*3600*1000))} days after completed application)`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
