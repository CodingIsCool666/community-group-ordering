import { z } from 'zod';
import Papa from 'papaparse';
import YAML from 'yaml';
import { randomUUID } from 'node:crypto';
import { v5 as uuidv5 } from 'uuid';
import { getSupabaseServiceClient } from './supabaseClient';
import { Database } from './supabase/types';
import { toCents } from './utils';

export type MenuImportFormat = 'yaml' | 'yml' | 'json' | 'csv';

const MENU_NAMESPACE = uuidv5('group-ordering-app/menu', uuidv5.URL);

const toDeterministicId = (value: string) => uuidv5(value, MENU_NAMESPACE);

const optionValueSchema = z.object({
  label: z.string().min(1),
  price_delta: z.number().or(z.string()).optional().default(0),
});

const optionSchema = z.object({
  name: z.string().min(1),
  type: z.enum(['SINGLE', 'MULTI']).default('SINGLE'),
  required: z.boolean().optional().default(false),
  sort_order: z.number().int().optional(),
  values: z.array(optionValueSchema).default([]),
});

const itemSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  price: z.number().or(z.string()),
  sku: z.string().optional().nullable(),
  sort_order: z.number().int().optional().default(0),
  options: z.array(optionSchema).default([]),
});

const categorySchema = z.object({
  name: z.string().min(1),
  sort_order: z.number().int().optional().default(0),
  items: z.array(itemSchema),
});

const menuSchema = z.object({
  categories: z.array(categorySchema),
});

export type ParsedMenu = z.infer<typeof menuSchema>;

const parseYamlJsonMenu = (input: string) =>
  menuSchema.parse(YAML.parse(input));

const parseCsvMenu = (input: string): ParsedMenu => {
  const { data, errors } = Papa.parse<Record<string, string>>(input, {
    header: true,
    skipEmptyLines: true,
  });
  if (errors.length) {
    throw new Error(errors[0].message);
  }

  const categoryMap = new Map<string, z.infer<typeof categorySchema>>();

  data.forEach((row) => {
    if (!row.category || !row.item_name) return;
    const categoryKey = row.category;
    const categorySort = Number(row.category_sort ?? 0);
    const category =
      categoryMap.get(categoryKey) ??
      (() => {
        const created = { name: categoryKey, sort_order: categorySort, items: [] as z.infer<typeof itemSchema>[] };
        categoryMap.set(categoryKey, created);
        return created;
      })();

    const itemId = row.item_id || `${categoryKey}-${row.item_name}`.toLowerCase();
    let item = category.items.find((entry) => entry.id === itemId);
    if (!item) {
      item = {
        id: itemId,
        name: row.item_name,
        description: row.item_desc || undefined,
        price: Number(row.price ?? 0),
        sku: row.sku || undefined,
        sort_order: Number(row.item_sort ?? 0),
        options: [],
      };
      category.items.push(item);
    }

    if (row.opt_group) {
      const type = row.opt_type === 'MULTI' ? 'MULTI' : 'SINGLE';
      const required = row.opt_required === 'true';
      let option = item.options.find((opt) => opt.name === row.opt_group);
      if (!option) {
        option = {
          name: row.opt_group,
          type,
          required,
          sort_order: item.options.length,
          values: [],
        };
        item.options.push(option);
      }
      if (row.opt_label) {
        option.values.push({
          label: row.opt_label,
          price_delta: Number(row.opt_price_delta ?? 0),
        });
      }
    }
  });

  return menuSchema.parse({
    categories: Array.from(categoryMap.values()),
  });
};

export const parseMenu = (contents: string, format: MenuImportFormat) => {
  if (format === 'csv') {
    return parseCsvMenu(contents);
  }
  if (format === 'json') {
    return menuSchema.parse(JSON.parse(contents));
  }
  return parseYamlJsonMenu(contents);
};

type CategoryInsert = Database['public']['Tables']['menu_categories']['Insert'];
type ItemInsert = Database['public']['Tables']['menu_items']['Insert'];
type OptionInsert = Database['public']['Tables']['item_options']['Insert'];
type ValueInsert = Database['public']['Tables']['item_option_values']['Insert'];

const buildRecords = (menu: ParsedMenu) => {
  const categories: CategoryInsert[] = [];
  const items: ItemInsert[] = [];
  const options: OptionInsert[] = [];
  const values: ValueInsert[] = [];

  menu.categories.forEach((category, categoryIndex) => {
    const categoryId = toDeterministicId(`category-${category.name}`);
    categories.push({
      id: categoryId,
      name: category.name,
      sort_order:
        category.sort_order !== undefined ? category.sort_order : categoryIndex,
    });

    category.items.forEach((item, itemIndex) => {
      const itemId = toDeterministicId(
        `item-${item.id ?? item.name}-${category.name}`,
      );
      items.push({
        id: itemId,
        category_id: categoryId,
        name: item.name,
        description: item.description ?? null,
        price_cents: toCents(item.price),
        sku: item.sku ?? null,
        image_url: null,
        active: true,
        sort_order:
          item.sort_order !== undefined ? item.sort_order : itemIndex,
      });

      item.options?.forEach((option, optionIndex) => {
        const optionId = toDeterministicId(
          `option-${option.name}-${itemId}-${optionIndex}`,
        );
        options.push({
          id: optionId,
          item_id: itemId,
          name: option.name,
          type: option.type,
          required: option.required ?? false,
          sort_order:
            option.sort_order !== undefined ? option.sort_order : optionIndex,
        });

        option.values?.forEach((value, valueIndex) => {
          values.push({
            id: toDeterministicId(
              `value-${value.label}-${optionId}-${valueIndex}`,
            ),
            option_id: optionId,
            label: value.label,
            price_delta_cents: toCents(value.price_delta ?? 0),
            sort_order: valueIndex,
          });
        });
      });
    });
  });

  return { categories, items, options, values };
};

export const importMenu = async (menu: ParsedMenu, source = 'manual') => {
  const client = getSupabaseServiceClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clientAny = client as any;
  const { categories, items, options, values } = buildRecords(menu);

  const [existingCategories, existingItems, existingOptions, existingValues] =
    await Promise.all([
      clientAny.from('menu_categories').select('id'),
      clientAny.from('menu_items').select('id'),
      clientAny.from('item_options').select('id'),
      clientAny.from('item_option_values').select('id'),
    ]);

  const toIdSet = (rows: { id: string }[] | null) =>
    new Set((rows ?? []).map((row) => row.id));

  const existingCategoryIds = toIdSet(existingCategories.data ?? null);
  const existingItemIds = toIdSet(existingItems.data ?? null);
  const existingOptionIds = toIdSet(existingOptions.data ?? null);
  const existingValueIds = toIdSet(existingValues.data ?? null);

  const categoryIds = new Set<string>(
    categories.map((entry) => entry.id as string),
  );
  const itemIds = new Set<string>(items.map((entry) => entry.id as string));
  const optionIds = new Set<string>(options.map((entry) => entry.id as string));
  const valueIds = new Set<string>(values.map((entry) => entry.id as string));

  const buildDiff = (newIds: Set<string>, oldIds: Set<string>) => {
    const created = Array.from(newIds).filter((id) => !oldIds.has(id)).length;
    const updated = newIds.size - created;
    const removed = Array.from(oldIds).filter((id) => !newIds.has(id)).length;
    return { created, updated, removed };
  };

  const diff = {
    categories: buildDiff(categoryIds, existingCategoryIds),
    items: buildDiff(itemIds, existingItemIds),
    options: buildDiff(optionIds, existingOptionIds),
    values: buildDiff(valueIds, existingValueIds),
  };

  const categoriesToDelete = Array.from(existingCategoryIds).filter(
    (id) => !categoryIds.has(id),
  );
  const itemsToDelete = Array.from(existingItemIds).filter((id) => !itemIds.has(id));
  const optionsToDelete = Array.from(existingOptionIds).filter(
    (id) => !optionIds.has(id),
  );
  const valuesToDelete = Array.from(existingValueIds).filter(
    (id) => !valueIds.has(id),
  );

  const deleteMissing = async (
    table: keyof Database['public']['Tables'],
    ids: string[],
  ) => {
    if (!ids.length) return;
    const { error } = await clientAny.from(table).delete().in('id', ids);
    if (error) throw error;
  };

  await deleteMissing('item_option_values', valuesToDelete);
  await deleteMissing('item_options', optionsToDelete);
  await deleteMissing('menu_items', itemsToDelete);
  await deleteMissing('menu_categories', categoriesToDelete);

  const upsertAll = async <T extends keyof Database['public']['Tables']>(
    table: T,
    payload: Database['public']['Tables'][T]['Insert'][],
  ) => {
    if (!payload.length) return;
    const { error } = await clientAny
      .from(table)
      .upsert(payload, { onConflict: 'id' });
    if (error) throw error;
  };

  await upsertAll('menu_categories', categories);
  await upsertAll('menu_items', items);
  await upsertAll('item_options', options);
  await upsertAll('item_option_values', values);

  await clientAny.from('menu_imports').insert({
    id: randomUUID(),
    source,
    summary: {
      categories: diff.categories,
      items: diff.items,
      options: diff.options,
      values: diff.values,
    },
  });

  return {
    diff,
  };
};



