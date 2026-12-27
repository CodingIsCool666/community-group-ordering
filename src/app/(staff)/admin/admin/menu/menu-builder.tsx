'use client';

import Image from 'next/image';
import { ChevronDown, ImageOff, Plus } from 'lucide-react';
import { FormEvent, useActionState, useEffect, useId, useState } from 'react';
import {
  createMenuCategoryAction,
  createMenuItemAction,
  deleteMenuCategoryAction,
  deleteMenuItemAction,
  MenuActionState,
  toggleMenuItemAction,
  updateMenuCategoryAction,
  updateMenuItemAction,
} from './actions';
import type { MenuCategoryRecord, MenuItemRecord } from './types';
import { formatCurrency } from '@/lib/utils';
import { useTranslations } from '@/components/language-provider';
import { MAX_EVENT_QUANTITY_LIMIT } from '@/lib/event-quantity-limit';

const initialActionState: MenuActionState = {};

const FormMessage = ({ state }: { state: MenuActionState }) => {
  const t = useTranslations();
  if (state.error) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p role="status" className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
        {t('Saved')}
      </p>
    );
  }
  return null;
};

const QuantityLimitField = ({ value = null }: { value?: number | null }) => {
  const t = useTranslations();
  const id = useId();

  return (
    <div className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
      <label htmlFor={id}>{t('Default quantity limit per window (optional)')}</label>
      <input
        id={id}
        name="event_quantity_limit"
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_EVENT_QUANTITY_LIMIT}
        step={1}
        defaultValue={value ?? ''}
        placeholder={t('Unlimited')}
        aria-describedby={`${id}-help`}
        className="input block min-w-0 font-normal"
      />
      <p id={`${id}-help`} className="text-sm font-normal text-slate-600">
        {t('Leave blank for unlimited. Set 0 for sold out by default. Set different window limits under Events → Item limits.')}
      </p>
    </div>
  );
};

export const NewCategoryForm = () => {
  const t = useTranslations();
  const [state, formAction, pending] = useActionState(
    createMenuCategoryAction,
    initialActionState,
  );

  useEffect(() => {
    if (state.success) {
      const form = document.getElementById('new-category-form') as HTMLFormElement | null;
      form?.reset();
    }
  }, [state.success]);

  return (
    <section className="card p-4 sm:p-5">
      <form
        id="new-category-form"
        action={formAction}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <label className="min-w-0 flex-1 text-sm font-semibold text-slate-700">
          {t('Category name')}
          <input
            name="name"
            required
            className="mt-1 input block min-w-0 font-normal"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="btn btn-primary min-h-12 text-sm"
        >
          <Plus size={18} aria-hidden />
          {pending ? t('Saving...') : t('Add category')}
        </button>
      </form>
      <div className="mt-3 empty:hidden">
        <FormMessage state={state} />
      </div>
    </section>
  );
};

const CategoryHeader = ({ category }: { category: MenuCategoryRecord }) => {
  const t = useTranslations();
  const [state, formAction, pending] = useActionState(
    async (prevState: MenuActionState, formData: FormData) => {
      formData.set('category_id', category.id);
      return updateMenuCategoryAction(prevState, formData);
    },
    initialActionState,
  );
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (state.success) {
      setEditing(false);
    }
  }, [state.success]);

  const handleDelete = (event: FormEvent<HTMLFormElement>) => {
    if (
      !window.confirm(
        t('Delete the category "{{name}}"? Items inside will be removed as well.', {
          name: category.name,
        }),
      )
    ) {
      event.preventDefault();
    }
  };

  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold text-slate-900 sm:text-2xl">{category.name}</h2>
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="btn px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
          >
            {editing ? t('Cancel') : t('Rename')}
          </button>
        </div>
        {editing && (
          <form action={formAction} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="min-w-0 flex-1 text-sm font-semibold text-slate-700">
              {t('Category name')}
              <input
                name="name"
                defaultValue={category.name}
                required
                className="mt-1 input block min-w-0 font-normal"
              />
            </label>
            <button
              type="submit"
              disabled={pending}
              className="btn btn-primary min-h-12 text-sm"
            >
              {pending ? t('Saving...') : t('Save name')}
            </button>
          </form>
        )}
        {editing && (
          <div className="mt-2">
            <FormMessage state={state} />
          </div>
        )}
      </div>
      <form action={deleteMenuCategoryAction} className="ml-auto" onSubmit={handleDelete}>
        <input type="hidden" name="category_id" value={category.id} />
        <button
          type="submit"
          className="btn px-3 py-2 text-sm text-red-700 hover:bg-red-50"
        >
          {t('Delete category')}
        </button>
      </form>
    </div>
  );
};

const ItemCard = ({ item }: { item: MenuItemRecord }) => {
  const t = useTranslations();
  const [editing, setEditing] = useState(false);
  const [removeImage, setRemoveImage] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(
    async (prevState: MenuActionState, formData: FormData) => {
      formData.set('item_id', item.id);
      formData.set('category_id', item.category_id);
      formData.set('remove_image', removeImage ? 'true' : 'false');
      return updateMenuItemAction(prevState, formData);
    },
    initialActionState,
  );

  useEffect(() => {
    if (state.success) {
      setEditing(false);
    }
  }, [state.success]);

  useEffect(() => {
    if (!editing) {
      setRemoveImage(false);
    }
  }, [editing]);

  const onDelete = (event: FormEvent<HTMLFormElement>) => {
    if (!window.confirm(t('Delete "{{name}}" from the menu?', { name: item.name }))) {
      event.preventDefault();
    }
  };

  return (
    <div className="rounded-2xl py-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 flex-1 gap-3 sm:gap-4">
          {item.image_url && item.image_url !== failedPhoto ? (
            <Image
              src={item.image_url}
              onError={() => setFailedPhoto(item.image_url)}
              alt={item.name}
              width={96}
              height={96}
              className="size-16 shrink-0 rounded-xl object-cover sm:size-20 sm:rounded-2xl"
            />
          ) : (
            <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500 sm:size-20 sm:rounded-2xl">
              <ImageOff size={21} strokeWidth={1.5} aria-hidden />
              <span className="sr-only">{t('No photo')}</span>
            </div>
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">{item.name}</h3>
              {!item.active && (
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">
                  {t('Hidden')}
                </span>
              )}
            </div>
            {item.description && (
              <p className="text-sm text-slate-600">{item.description}</p>
            )}
            {item.nickname && (
              <p className="text-sm text-slate-600">
                {t('Kitchen nickname: {{nickname}}', { nickname: item.nickname })}
              </p>
            )}
            <p className="text-sm font-semibold text-slate-800">
              {formatCurrency(item.price_cents)}
            </p>
            <p className="text-xs text-slate-600">
              {t('Default per window: {{limit}}', {
                limit: item.event_quantity_limit ?? t('Unlimited'),
              })}
            </p>
            {item.sku && (
              <p className="text-xs text-slate-500">
                {t('SKU {{sku}}', { sku: item.sku })}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <form action={toggleMenuItemAction}>
            <input type="hidden" name="item_id" value={item.id} />
            <input type="hidden" name="active" value={item.active ? 'false' : 'true'} />
            <button
              type="submit"
              className={item.active ? 'btn btn-ghost px-3 py-2 text-sm' : 'btn btn-primary px-3 py-2 text-sm'}
            >
              {item.active ? t('Hide') : t('Show')}
            </button>
          </form>
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="btn px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
          >
            {editing ? t('Cancel edit') : t('Edit details')}
          </button>
          <form action={deleteMenuItemAction} onSubmit={onDelete}>
            <input type="hidden" name="item_id" value={item.id} />
            <button
              type="submit"
              className="btn px-3 py-2 text-sm text-red-700 hover:bg-red-50"
            >
              {t('Delete')}
            </button>
          </form>
        </div>
      </div>

      {editing && (
        <form action={formAction} className="mt-4 grid gap-4 border-t border-slate-100 pt-4">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
              {t('Dish name')}
              <input
                name="name"
                defaultValue={item.name}
                required
                className="input block min-w-0 font-normal"
              />
            </label>
            <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
              {t('Price')}
              <input
                name="price"
                defaultValue={(item.price_cents / 100).toFixed(2)}
                required
                className="input block min-w-0 font-normal"
              />
            </label>
            <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
              {t('Nickname (optional)')}
              <input
                name="nickname"
                defaultValue={item.nickname ?? ''}
                placeholder={t('Shown in admin kitchen only')}
                className="input block min-w-0 font-normal"
              />
            </label>
            <QuantityLimitField value={item.event_quantity_limit} />
            <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">
              {t('Description')}
              <textarea
                name="description"
                defaultValue={item.description ?? ''}
                rows={2}
                className="input block min-w-0 font-normal"
              />
            </label>
            <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
              {t('SKU (optional)')}
              <input
                name="sku"
                defaultValue={item.sku ?? ''}
                className="input block min-w-0 font-normal"
              />
            </label>
            <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
              {t('Image URL (optional)')}
              <input
                name="image_url"
                defaultValue={item.image_url ?? ''}
                className="input block min-w-0 font-normal"
                placeholder="https://example.com/dish.jpg"
              />
            </label>
            <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
              {t('Upload new image')}
              <input
                name="image_file"
                type="file"
                accept="image/*"
                className="input block min-w-0 font-normal"
              />
              <span className="block text-sm font-normal text-slate-600">
                {t('Uploading replaces the current picture.')}
              </span>
            </label>
            {item.image_url && (
              <label className="flex items-center gap-2 text-sm font-medium text-red-700">
                <input
                  type="checkbox"
                  onChange={(event) => setRemoveImage(event.target.checked)}
                  className="h-4 w-4 rounded border border-slate-300"
                />
                {t('Remove current image')}
              </label>
            )}
          </div>
          <div className="space-y-2">
            <button
              type="submit"
              disabled={pending}
              className="btn btn-primary min-h-12 text-sm"
            >
              {pending ? t('Saving...') : t('Save changes')}
            </button>
            <FormMessage state={state} />
          </div>
        </form>
      )}
    </div>
  );
};

const NewItemForm = ({ category }: { category: MenuCategoryRecord }) => {
  const t = useTranslations();
  const [state, formAction, pending] = useActionState(
    async (prevState: MenuActionState, formData: FormData) => {
      formData.set('category_id', category.id);
      return createMenuItemAction(prevState, formData);
    },
    initialActionState,
  );

  useEffect(() => {
    if (state.success) {
      const form = document.getElementById(`new-item-${category.id}`) as HTMLFormElement | null;
      form?.reset();
    }
  }, [state.success, category.id]);

  return (
    <form
      id={`new-item-${category.id}`}
      action={formAction}
      className="pt-2"
    >
      <p className="mt-1 text-sm text-slate-600">
        {t('Give every item a clear description and price so guests know exactly what to expect.')}
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
          {t('Dish name')}
          <input
            name="name"
            required
            className="input block min-w-0 font-normal"
          />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
          {t('Price')}
          <input
            name="price"
            required
            placeholder="9.95"
            className="input block min-w-0 font-normal"
          />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
          {t('Nickname (optional)')}
          <input
            name="nickname"
            placeholder={t('Shown in admin kitchen only')}
            className="input block min-w-0 font-normal"
          />
        </label>
        <QuantityLimitField />
        <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">
          {t('Description')}
          <textarea
            name="description"
            rows={3}
            placeholder={t('Tell guests about ingredients, portion size, or serving style.')}
            className="input block min-w-0 font-normal"
          />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
          {t('SKU (optional)')}
          <input
            name="sku"
            placeholder={t('Internal reference')}
            className="input block min-w-0 font-normal"
          />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
          {t('Image URL (optional)')}
          <input
            name="image_url"
            placeholder="https://example.com/dish.jpg"
            className="input block min-w-0 font-normal"
          />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-semibold text-slate-700">
          {t('Upload image')}
          <input
            name="image_file"
            type="file"
            accept="image/*"
            className="input block min-w-0 font-normal"
          />
          <span className="block text-sm font-normal text-slate-600">
            {t('Uploading creates a public image link automatically.')}
          </span>
        </label>
      </div>
      <div className="mt-4 space-y-2">
        <button
          type="submit"
          disabled={pending}
          className="btn btn-primary min-h-12 text-sm"
        >
          {pending ? t('Saving...') : t('Add dish')}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
};

export const MenuCategoryEditor = ({ category }: { category: MenuCategoryRecord }) => {
  const t = useTranslations();
  const items = category.menu_items ?? [];

  return (
    <section className="card p-4 sm:p-6">
      <CategoryHeader category={category} />
      <div className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
        {items.length === 0 && (
          <p className="py-4 text-sm text-slate-500">
            {t('No dishes yet. Use the form below to add the first item to this category.')}
          </p>
        )}
        {items.map((item) => (
          <ItemCard key={item.id} item={item} />
        ))}
      </div>
      <details className="group mt-3">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl text-base font-semibold text-[var(--primary)] [&::-webkit-details-marker]:hidden">
          <Plus size={18} aria-hidden />
          {t('Add a dish')}
          <ChevronDown size={18} aria-hidden className="ml-auto transition-transform group-open:rotate-180" />
        </summary>
        <NewItemForm category={category} />
      </details>
    </section>
  );
};
