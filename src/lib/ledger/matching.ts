import { rowFacts } from "./rowFacts";
import { ALL_SOURCES } from "../constants/sources";
import type { Movement, RowFacts } from "@/types/ledger";
import {
  debtMovementType,
  isOpeningMovement,
  isOwnMovement,
} from "./movements";

export function canMatchMovement(movement: Movement) {
  return (
    !movement.budgetMonth &&
    !isOpeningMovement(movement) &&
    !isOwnMovement(movement) &&
    !debtMovementType(movement)
  );
}

export function matchAction(first?: RowFacts, second?: RowFacts) {
  if (!first || !second || first.id === second.id) return null;
  if (first.kind === second.kind) return "duplicate";
  return first.source === second.source ? null : "transfer";
}

export function hasMatchingPair(movements: Movement[], scope = ALL_SOURCES) {
  const seen: RowFacts[] = [];
  for (const movement of movements) {
    if (!canMatchMovement(movement)) continue;
    const row = rowFacts(movement, scope);
    if (seen.some((first) => matchAction(first, row))) return true;
    if (!seen.some((first) => first.id === row.id)) seen.push(row);
  }
  return false;
}
