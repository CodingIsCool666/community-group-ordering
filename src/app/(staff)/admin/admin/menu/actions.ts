'use server';

import { randomUUID } from 'crypto';
import { Buffer } from 'node:buffer';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { assertAdminSession } from '@/lib/auth';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import { translateServer } from '@/lib/i18n/server';
import { minimumQuantitySchema } from '@/lib/minimum-quantity-schema';

const MENU_IMAGE_BUCKET =
  process.env.NEXT_PUBLIC_SUPABASE_MENU_IMAGE_BUCKET ?? 'menu-images';
const MENU_IMAGE_MAX_WIDTH = 1200;
const MENU_IMAGE_MAX_HEIGHT = 900;
const MENU_IMAGE_QUALITY = 78;

type UploadImagePayload = {
  buffer: Buffer;
  extension: string;
  contentType: string;
  cacheControl: string;
};

export type MenuActionState = {
  error?: string;
  success?: boolean;
};

const priceToCents = (price: string | number) => {
  if (typeof price === 'number') return Math.round(price * 100);
  const normalised = price.replace(/[^0-9.,]/g, '').replace(',', '.');
  const parsed = Number.parseFloat(normalised);
  if (Number.isNaN(parsed)) return NaN;
  return Math.round(parsed * 100);
};

const menuCategorySchema = z.object({
  name: z.string().min(1),
});

const menuItemSchema = z.object({
  category_id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string().max(500).optional().nullable(),
  price: z.string().min(1),
  min_quantity: minimumQuantitySchema,
  sku: z.string().max(50).optional().nullable(),
  image_url: z.string().url().optional().or(z.literal('')).or(z.null()),
});

const updateMenuItemSchema = menuItemSchema.extend({
  id: z.string().uuid(),
  remove_image: z.string().optional(),
});

let bucketEnsured = false;

const ensureBucketExists = async () => {
  if (bucketEnsured) return;

  const client = getSupabaseServiceClient();
  const { error: getError } = await client.storage.getBucket(MENU_IMAGE_BUCKET);

  if (getError) {
    const { error: createError } = await client.storage.createBucket(
      MENU_IMAGE_BUCKET,
      {
        public: true,
      },
    );
    if (
      createError &&
      !createError.message?.toLowerCase().includes('already exists')
    ) {
      throw createError;
    }
  }

  bucketEnsured = true;
};

const getUploadPayload = async (
  buffer: Buffer,
): Promise<UploadImagePayload> => {
  try {
    const sharp = (await import('sharp')).default;
    const optimizedBuffer = await sharp(buffer)
      .rotate()
      .resize({
        width: MENU_IMAGE_MAX_WIDTH,
        height: MENU_IMAGE_MAX_HEIGHT,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: MENU_IMAGE_QUALITY })
      .toBuffer();

    return {
      buffer: optimizedBuffer,
      extension: 'webp',
      contentType: 'image/webp',
      cacheControl: '31536000',
    };
  } catch (error) {
    console.error(
      '[admin-menu] Sharp image optimization failed; upload rejected.',
      error,
    );
    throw new Error(
      await translateServer(
        'Image optimization failed. Please try a smaller JPG or PNG image.',
      ),
    );
  }
};

const uploadImage = async (file: File | null) => {
  if (!file || file.size === 0) {
    return null;
  }

  await ensureBucketExists();

  const client = getSupabaseServiceClient();
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const uploadPayload = await getUploadPayload(buffer);
  const objectPath = `menu/${randomUUID()}.${uploadPayload.extension}`;

  const { error: uploadError } = await client.storage
    .from(MENU_IMAGE_BUCKET)
    .upload(objectPath, uploadPayload.buffer, {
      contentType: uploadPayload.contentType,
      cacheControl: uploadPayload.cacheControl,
      upsert: true,
    });

  if (uploadError) {
    if (uploadError.message?.includes('bucket')) {
      throw new Error(
        await translateServer(
          'Unable to upload image. Ensure the "{{bucket}}" storage bucket exists in Supabase.',
          { bucket: MENU_IMAGE_BUCKET },
        ),
      );
    }
    throw uploadError;
  }

  const { data } = client.storage
    .from(MENU_IMAGE_BUCKET)
    .getPublicUrl(objectPath);
  return data.publicUrl;
};

const revalidateMenu = () => {
  revalidatePath('/admin/menu');
  revalidatePath('/menu');
  revalidatePath('/checkout');
};

export const toggleMenuItemAction = async (formData: FormData) => {
  await assertAdminSession();
  const itemId = String(formData.get('item_id') ?? '');
  const active = formData.get('active') === 'true';

  if (!itemId) {
    throw new Error(await translateServer('Missing menu item id.'));
  }

  const client = getSupabaseServiceClient();
  const { error } = await client
    .from('menu_items')
    .update({ active } as never)
    .eq('id', itemId);

  if (error) {
    throw error;
  }

  revalidateMenu();
};

export const createMenuCategoryAction = async (
  _prev: MenuActionState,
  formData: FormData,
): Promise<MenuActionState> => {
  await assertAdminSession();

  const payload = menuCategorySchema.safeParse({
    name: formData.get('name'),
  });

  if (!payload.success) {
    return { error: await translateServer('Provide a category name.') };
  }

  const client = getSupabaseServiceClient();
  const { data: existing } = await client
    .from('menu_categories')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1);

  const existingCategories = (existing ?? []) as Array<{ sort_order: number | null }>;
  const lastSortOrder = existingCategories[0]?.sort_order ?? 0;
  const sort_order = lastSortOrder + 100;

  const { error } = await client
    .from('menu_categories')
    .insert({ name: payload.data.name.trim(), sort_order } as never);

  if (error) {
    return { error: error.message ?? (await translateServer('Unable to save category.')) };
  }

  revalidateMenu();
  return { success: true };
};

export const updateMenuCategoryAction = async (
  _prev: MenuActionState,
  formData: FormData,
): Promise<MenuActionState> => {
  await assertAdminSession();
  const categoryId = String(formData.get('category_id') ?? '');
  const payload = menuCategorySchema.safeParse({
    name: formData.get('name'),
  });

  if (!categoryId) {
    return { error: await translateServer('Missing category ID.') };
  }

  if (!payload.success) {
    return { error: await translateServer('Provide a category name.') };
  }

  const client = getSupabaseServiceClient();
  const { error } = await client
    .from('menu_categories')
    .update({ name: payload.data.name.trim() } as never)
    .eq('id', categoryId);

  if (error) {
    return { error: error.message ?? (await translateServer('Unable to update category.')) };
  }

  revalidateMenu();
  return { success: true };
};

export const deleteMenuCategoryAction = async (formData: FormData) => {
  await assertAdminSession();
  const categoryId = String(formData.get('category_id') ?? '');
  if (!categoryId) {
    throw new Error(await translateServer('Missing category ID.'));
  }

  const client = getSupabaseServiceClient();
  const { error } = await client
    .from('menu_categories')
    .delete()
    .eq('id', categoryId);

  if (error) {
    throw error;
  }

  revalidateMenu();
};

export const createMenuItemAction = async (
  _prev: MenuActionState,
  formData: FormData,
): Promise<MenuActionState> => {
  await assertAdminSession();

  const imageUrlInput = formData.get('image_url');
  const imageFile = formData.get('image_file');

  const payload = menuItemSchema.safeParse({
    category_id: formData.get('category_id'),
    name: formData.get('name'),
    description: formData.get('description'),
    price: formData.get('price'),
    min_quantity: formData.get('min_quantity'),
    sku: formData.get('sku'),
    image_url: typeof imageUrlInput === 'string' ? imageUrlInput.trim() : null,
  });

  if (!payload.success) {
    return {
      error: await translateServer(
        payload.error.issues.some((issue) => issue.path[0] === 'min_quantity')
          ? 'Enter a whole-number minimum of 1 or more, or leave it blank.'
          : 'Provide all required fields.',
      ),
    };
  }

  const price_cents = priceToCents(payload.data.price);
  if (!Number.isFinite(price_cents)) {
    return { error: await translateServer('Enter a valid price (e.g. 9.99).') };
  }

  let uploadedUrl: string | null = null;
  try {
    uploadedUrl = await uploadImage(
      imageFile instanceof File ? imageFile : null,
    );
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : await translateServer('Image upload failed.'),
    };
  }

  const client = getSupabaseServiceClient();
  const { data: existing } = await client
    .from('menu_items')
    .select('sort_order')
    .eq('category_id', payload.data.category_id)
    .order('sort_order', { ascending: false })
    .limit(1);

  const existingItems = (existing ?? []) as Array<{ sort_order: number | null }>;
  const sort_order = (existingItems[0]?.sort_order ?? 0) + 100;

  const image_url =
    uploadedUrl || (payload.data.image_url ? payload.data.image_url : null);

  const { error } = await client.from('menu_items').insert({
    category_id: payload.data.category_id,
    name: payload.data.name.trim(),
    description: payload.data.description?.trim() || null,
    price_cents,
    min_quantity: payload.data.min_quantity,
    sku: payload.data.sku?.trim() || null,
    image_url,
    active: true,
    sort_order,
  } as never);

  if (error) {
    return { error: error.message ?? (await translateServer('Unable to save menu item.')) };
  }

  revalidateMenu();
  return { success: true };
};

export const updateMenuItemAction = async (
  _prev: MenuActionState,
  formData: FormData,
): Promise<MenuActionState> => {
  await assertAdminSession();

  const imageFile = formData.get('image_file');
  const payload = updateMenuItemSchema.safeParse({
    id: formData.get('item_id'),
    category_id: formData.get('category_id'),
    name: formData.get('name'),
    description: formData.get('description'),
    price: formData.get('price'),
    min_quantity: formData.get('min_quantity'),
    sku: formData.get('sku'),
    image_url: formData.get('image_url'),
    remove_image: formData.get('remove_image'),
  });

  if (!payload.success) {
    return {
      error: await translateServer(
        payload.error.issues.some((issue) => issue.path[0] === 'min_quantity')
          ? 'Enter a whole-number minimum of 1 or more, or leave it blank.'
          : 'Provide all required fields.',
      ),
    };
  }

  const price_cents = priceToCents(payload.data.price);
  if (!Number.isFinite(price_cents)) {
    return { error: await translateServer('Enter a valid price (e.g. 9.99).') };
  }

  let image_url =
    typeof payload.data.image_url === 'string' && payload.data.image_url.trim()
      ? payload.data.image_url.trim()
      : null;

  if (payload.data.remove_image === 'true') {
    image_url = null;
  }

  if (imageFile instanceof File && imageFile.size > 0) {
    try {
      image_url = await uploadImage(imageFile);
    } catch (error) {
      return {
      error: error instanceof Error ? error.message : await translateServer('Image upload failed.'),
    };
  }
  }

  const client = getSupabaseServiceClient();
  const { error } = await client
    .from('menu_items')
    .update({
      name: payload.data.name.trim(),
      description: payload.data.description?.trim() || null,
      price_cents,
      min_quantity: payload.data.min_quantity,
      sku: payload.data.sku?.trim() || null,
      image_url,
    } as never)
    .eq('id', payload.data.id);

  if (error) {
    return { error: error.message ?? (await translateServer('Unable to update menu item.')) };
  }

  revalidateMenu();
  return { success: true };
};

export const deleteMenuItemAction = async (formData: FormData) => {
  await assertAdminSession();
  const itemId = String(formData.get('item_id') ?? '');
  if (!itemId) {
    throw new Error(await translateServer('Missing menu item id.'));
  }

  const client = getSupabaseServiceClient();
  const { error } = await client.from('menu_items').delete().eq('id', itemId);
  if (error) {
    throw error;
  }

  revalidateMenu();
};
