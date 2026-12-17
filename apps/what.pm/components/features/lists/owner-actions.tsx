"use client";

import dynamic from "next/dynamic";
import IsLoggedIn from "@/components/auth/is-logged-in";
import type { Item } from "@/types";

// Editing and deleting are for the one signed-in person, and come with the
// edit form, its validation and the dialogs. They load once someone's known
// to be signed in, so a visitor never downloads them
const ItemOwnerActions = dynamic(
  () => import("@/components/features/lists/item-owner-actions"),
);

export default function OwnerActions(props: {
  item: Item;
  canDelete: boolean;
  onSaved?: () => void;
}) {
  return (
    <IsLoggedIn>
      <ItemOwnerActions {...props} />
    </IsLoggedIn>
  );
}
