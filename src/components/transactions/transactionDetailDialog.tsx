"use client";

import {
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import type { RowChipItem } from "@/lib/transactionDisplay";
import type { Movement } from "@/types/ledger";

import copy from "./transactionDetail.json";
import { TransactionDetailBody } from "./transactionDetailBody";
import { useTransactionDetail } from "./useTransactionDetail";

export function TransactionDetailDialog({
  onEdit,
  movement,
  chips,
  open,
  onOpenChange,
}: {
  onEdit?: () => void;
  movement: Movement;
  chips: RowChipItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { detail, mask } = useTransactionDetail(movement);

  return (
    <Drawer size="sm" open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerCloseButton />
        <DrawerHeader className="pb-2">
          <DrawerTitle>{copy.title}</DrawerTitle>
          <DrawerDescription>{detail.date}</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <TransactionDetailBody detail={detail} chips={chips} mask={mask} />
          {onEdit && (
            <Button variant="outline" onClick={onEdit}>
              Edit transaction
            </Button>
          )}
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
