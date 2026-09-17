export type MenuItemRecord = {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price_cents: number;
  min_quantity?: number | null;
  active: boolean;
  sku: string | null;
  sort_order: number;
  image_url: string | null;
};

export type MenuCategoryRecord = {
  id: string;
  name: string;
  sort_order: number;
  menu_items: MenuItemRecord[] | null;
};
