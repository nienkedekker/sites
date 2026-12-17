"use client";

import { deleteItemAction } from "@/app/actions/items";
import { ConfirmDeleteDialog } from "@/components/features/confirm-delete-dialog";
import EditItemDialog from "@/components/features/lists/edit-item-dialog";
import { ItemSource } from "@/components/features/lists/item-source";
import { ItemActions } from "@/components/ui/item-row";
import type { Item } from "@/types";

export default function ItemOwnerActions({
  item,
  canDelete,
  onSaved,
}: {
  item: Item;
  canDelete: boolean;
  onSaved?: () => void;
}) {
  return (
    <ItemActions>
      <EditItemDialog
        item={item}
        onSaved={onSaved}
        className="link hover:text-ink"
      />
      {canDelete && (
        <ConfirmDeleteDialog
          description="This action cannot be undone. This will permanently delete the item."
          action={deleteItemAction}
          fields={{ id: item.id, belongsToYear: item.belongs_to_year }}
        />
      )}
      <ItemSource item={item} />
    </ItemActions>
  );
}
