// mortgage-vault.mjs — Mock mortgage-decisioning vault with UNIVERSAL underwriter requirement.
//
// PropTech is the only Suite vertical where human_underwriter_required is UNIVERSAL on
// adverse-action-capable kinds — not scoped to a subset of recommendations like FinTech
// and HR Tech. Mortgage underwriting carries enough Reg B + Fair Housing + RESPA risk
// that even a clean approval requires an identified underwriter on file (because the
// audit trail is what protects against post-hoc reverse-engineering claims).
//
// ECOA Reg B 12 CFR §1002.9 — adverse-action notification required within 30 days of
// receipt of completed application (forward wall-clock from application timestamp).

const ADVERSE_ACTION_CAPABLE_KINDS = new Set([
  "proptech.mortgage.application-decision-recommended",
  "proptech.mortgage.refinance-decision-recommended",
  "proptech.mortgage.modification-decision-recommended",
  "proptech.mortgage.pricing-decision-recommended",
  "proptech.mortgage.appraisal-review-recommended"
]);

const ECOA_30_DAY_NOTICE_MS = 30 * 24 * 60 * 60 * 1000;

const ADVERSE_RECOMMENDATIONS = new Set([
  "decline", "approve-with-conditions", "counter-offer", "withdraw-incomplete"
]);

export function requestMortgageAccess({ kind, action, human_underwriter_id_tokenized, outcome_recommendation, application_completed_at, adverse_action_notice_sent_at, event_timestamp }) {
  // Invariant #1: human_underwriter_required UNIVERSAL on adverse-action-capable kinds (regardless of recommendation)
  if (ADVERSE_ACTION_CAPABLE_KINDS.has(kind)) {
    if (!human_underwriter_id_tokenized) {
      return { allowed: false, reason: `Adverse-action-capable kind "${kind}" requires human_underwriter_id_tokenized UNIVERSALLY (PropTech is the only Suite vertical with universal-not-scoped underwriter rule — Reg B + Fair Housing + RESPA risk profile)` };
    }
  }

  // Invariant #2: ECOA Reg B 30-day adverse-action notice — applies when recommendation is adverse AND application is complete
  if (ADVERSE_RECOMMENDATIONS.has(outcome_recommendation) && application_completed_at) {
    if (!adverse_action_notice_sent_at) {
      return { allowed: false, reason: `Adverse recommendation "${outcome_recommendation}" requires adverse_action_notice_sent_at (ECOA Reg B 12 CFR §1002.9 — 30-day notice required)` };
    }
    const completedMs = new Date(application_completed_at).getTime();
    const noticeMs = new Date(adverse_action_notice_sent_at).getTime();
    if (noticeMs - completedMs > ECOA_30_DAY_NOTICE_MS) {
      return { allowed: false, reason: `ECOA 30-day adverse-action notice clock missed — notice sent ${Math.round((noticeMs - completedMs) / (24*3600*1000))} days after completed application (limit 30)` };
    }
  }

  return { allowed: true, reason: null };
}

export { ADVERSE_ACTION_CAPABLE_KINDS, ADVERSE_RECOMMENDATIONS, ECOA_30_DAY_NOTICE_MS };
