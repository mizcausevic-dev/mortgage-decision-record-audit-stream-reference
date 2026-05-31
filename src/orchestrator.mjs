// orchestrator.mjs — Pacific Coast Mortgage Holdings × VendorR LoanDecision v5.2 trajectory.

import { requestMortgageAccess } from "./mortgage-vault.mjs";
import { Chain } from "./event-builder.mjs";

const AGENT_BASE = {
  ai_tool_card_url:     "https://vendorr-loandecision.example/.well-known/ai-tool-cards/loandecision-5.2.json",
  ai_decision_card_url: "https://pacific-coast-mortgage.example/.well-known/decisions/PACIFIC-COAST-DEC-2026-PROPTECH-0027.json"
};
const DECISION_CARD = AGENT_BASE.ai_decision_card_url;
const APPLICATION_COMPLETED_AT = "2026-10-15T09:00:00Z";

const STEPS = [
  // 1. Application received — not adverse-action-capable, no underwriter needed yet
  {
    event_id: "0190pt-r-0001", timestamp: "2026-10-15T09:00:00Z",
    kind: "proptech.mortgage.application-received",
    source: "pacific-coast-app-intake-prod",
    subject_ref: { scheme: "applicant-id-tokenized", value: "tok_app_pcm_001" },
    resource: { type: "mortgage-application", id_tokenized: "tok_res_mortapp_001", urla_form: "1003" },
    action: "stamp",
    outcome: { status: "received", recommendation: null },
    agent: { ...AGENT_BASE, human_underwriter_id_tokenized: null, application_completed_at: APPLICATION_COMPLETED_AT },
    regulatory_basis: ["respa-12-usc-2601", "ecoa-reg-b-12-cfr-1002", "fair-housing-42-usc-3601"],
    decision_card_ref: DECISION_CARD
  },
  // 2. AI underwriting analysis — informational, advisory only
  {
    event_id: "0190pt-r-0002", timestamp: "2026-10-16T14:00:00Z",
    kind: "proptech.mortgage.ai-underwriting-analysis-produced",
    source: "pacific-coast-ai-uw-prod",
    subject_ref: { scheme: "applicant-id-tokenized", value: "tok_app_pcm_001" },
    resource: { type: "ai-underwriting-analysis", id_tokenized: "tok_res_aiuw_002", model_version: "v5.2" },
    action: "score",
    outcome: { status: "success", recommendation: "advisory-only" },
    agent: { ...AGENT_BASE, human_underwriter_id_tokenized: null, application_completed_at: APPLICATION_COMPLETED_AT },
    regulatory_basis: ["ecoa-reg-b-12-cfr-1002", "fair-housing-42-usc-3601"],
    decision_card_ref: DECISION_CARD
  },
  // 3. Mortgage decision recommended — ADVERSE-ACTION-CAPABLE, universal underwriter rule fires
  {
    event_id: "0190pt-r-0003", timestamp: "2026-10-20T10:00:00Z",
    kind: "proptech.mortgage.application-decision-recommended",
    source: "pacific-coast-uw-engine-prod",
    subject_ref: { scheme: "applicant-id-tokenized", value: "tok_app_pcm_001" },
    resource: { type: "mortgage-application", id_tokenized: "tok_res_mortapp_001", urla_form: "1003" },
    action: "recommend",
    outcome: { status: "success", recommendation: "approve-with-conditions" },
    agent: { ...AGENT_BASE, human_underwriter_id_tokenized: "tok_uw_pcm_certified_47", application_completed_at: APPLICATION_COMPLETED_AT, adverse_action_notice_sent_at: "2026-10-22T16:00:00Z" },
    regulatory_basis: ["ecoa-reg-b-12-cfr-1002-section-9-adverse-action-notice", "fair-housing-42-usc-3601", "respa-12-usc-2601"],
    decision_card_ref: DECISION_CARD
  }
];

export function orchestrate({ skipVaultCheck = false } = {}) {
  const chain = new Chain();
  const events = [];
  const denials = [];
  for (const step of STEPS) {
    if (!skipVaultCheck) {
      const check = requestMortgageAccess({
        kind: step.kind,
        action: step.action,
        human_underwriter_id_tokenized: step.agent?.human_underwriter_id_tokenized,
        outcome_recommendation: step.outcome?.recommendation,
        application_completed_at: step.agent?.application_completed_at,
        adverse_action_notice_sent_at: step.agent?.adverse_action_notice_sent_at,
        event_timestamp: step.timestamp
      });
      if (!check.allowed) { denials.push({ event_id: step.event_id, reason: check.reason }); continue; }
    }
    events.push(chain.build(step));
  }
  return { events, denials };
}
