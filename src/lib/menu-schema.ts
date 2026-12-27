import { z } from 'zod';
export const modifierOptionSchema = z.object({
  name: z.string().min(1),
  price_delta: z.coerce.number().default(0),
  sort_order: z.number().int().optional().default(0),
});

export const modifierGroupSchema = z.object({
  name: z.string().min(1),
  instructions: z.string().optional().nullable(),
  min_select: z.number().int().nonnegative().optional().default(0),
  max_select: z.number().int().optional().default(1),
  sort_order: z.number().int().optional().default(0),
  options: z.array(modifierOptionSchema).default([]),
});

export const menuItemSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  price: z.coerce.number().nonnegative(),
  is_active: z.boolean().optional().default(true),
  sku: z.string().optional().nullable(),
  image_url: z.string().optional().nullable(),
  sort_order: z.number().int().optional().default(0),
  modifiers: z.array(modifierGroupSchema).default([]),
});

export const menuSectionSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  sort_order: z.number().int().optional().default(0),
  items: z.array(menuItemSchema),
});

export const menuSchema = z.object({
  sections: z.array(menuSectionSchema),
});

export type ModifierOptionInput = z.infer<typeof modifierOptionSchema>;
export type ModifierGroupInput = z.infer<typeof modifierGroupSchema>;
export type MenuItemInput = z.infer<typeof menuItemSchema>;
export type MenuSectionInput = z.infer<typeof menuSectionSchema>;
export type MenuInput = z.infer<typeof menuSchema>;
