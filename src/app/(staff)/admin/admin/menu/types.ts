export type MenuItemRecord = {
  id: string;
  category_id: string;
  name: string;
  nickname: string | null;
  description: string | null;
  price_cents: number;
  active: boolean;
  sku: string | null;
  sort_order: number;
  image_url: string | null;
  event_quantity_limit: number | null;
};

export type MenuCategoryRecord = {
  id: string;
  name: string;
  sort_order: number;
  menu_items: MenuItemRecord[] | null;
};
