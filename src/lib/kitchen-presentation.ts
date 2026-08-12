type KitchenOptionLike = {
  option_value_id: string | null;
  label_snapshot: string;
};

export const getKitchenNotePresentation = (note: string | null | undefined) => {
  const trimmed = note?.trim() ?? '';
  return {
    hasNote: trimmed.length > 0,
    note: trimmed,
  };
};

export const getKitchenItemOptionPresentation = (option: KitchenOptionLike) => {
  const label = option.label_snapshot.trim();
  return {
    isNote: option.option_value_id === null && label.length > 0,
    label,
  };
};
