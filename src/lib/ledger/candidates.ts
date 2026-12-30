import { isSyncedSource } from "@/lib/constants/sources";
import { isWithdrawalMovement } from "@/lib/ledger/edits";
import { EXTERNAL_ID_PREFIX, isWithdrawalExternalId } from "@/lib/externalIds";
import { principalAssetLines, simpleFlow } from "@/lib/ledger/movements";
import type { CandidateMatch } from "@/lib/imageExtract";
import type { FlowCandidate, Movement } from "@/types/ledger";

export type { FlowCandidate };

export function flowCandidateOf(movement: Movement): FlowCandidate | null {
  const flow = simpleFlow(movement);
  if (!flow) return null;
  const [line] = principalAssetLines(movement);
  return {
    id: movement.id,
    isWithdrawal:
      isWithdrawalMovement(movement) ||
      movement.externalRefs.some((ref) =>
        isWithdrawalExternalId(ref.externalId),
      ),
    kind: flow.kind,
    source: flow.source,
    amount: flow.amount,
    currency: flow.currency,
    occurredOn: line.occurredOn,
    occurredAt: movement.occurredAt,
    note: movement.note,
    recurringId: movement.recurringId,
    externalRefs: movement.externalRefs,
  };
}

export function hasReminderRef(candidate: FlowCandidate): boolean {
  return candidate.externalRefs.some((ref) =>
    ref.externalId.startsWith(EXTERNAL_ID_PREFIX.reminder),
  );
}

export function candidateMatchOf(candidate: FlowCandidate): CandidateMatch {
  return {
    id: candidate.id,
    source: candidate.source,
    occurredOn: candidate.occurredOn,
    amount: candidate.amount,
    currency: candidate.currency,
    kind: candidate.kind,
    note: candidate.note,
    synced: isSyncedSource(candidate.source),
  };
}

export function isReminderExpense(
  candidate: FlowCandidate | null,
): candidate is FlowCandidate & { kind: "expense"; isWithdrawal: false } {
  return candidate?.kind === "expense" && candidate.isWithdrawal === false;
}

export function isLinkableExpense(candidate: FlowCandidate | null): boolean {
  return (
    isReminderExpense(candidate) &&
    candidate.recurringId == null &&
    !hasReminderRef(candidate)
  );
}

export function canStartReminder(movement: Movement): boolean {
  return isLinkableExpense(flowCandidateOf(movement));
}
