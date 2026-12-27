'use client';

import Image from 'next/image';
import { FormEvent, useActionState, useEffect, useState } from 'react';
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

const initialActionState: MenuActionState = {};

const FormMessage = ({ state }: { state: MenuActionState }) => {
  const t = useTranslations();
  if (state.error) {
    return (
      <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-red-600">
        {state.error}
      </p>
    );
  }
  if (state.success) {
    return (
      <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-emerald-600">
        {t('Saved')}
      </p>
    );
  }
  return null;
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
    <section className="rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
      <h2 className="text-xl font-semibold text-slate-900">{t('Add a new category')}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {t(
          'Organise dishes into sections that match how guests read your menu (e.g. Breakfast, Drinks, Desserts).',
        )}
      </p>
      <form
        id="new-category-form"
        action={formAction}
        className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <label className="flex-1 text-sm font-semibold text-slate-700">
          {t('Category name')}
          <input
            name="name"
            required
            placeholder={t('E.g. Sandwiches')}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center justify-center rounded-full bg-slate-900 px-5 text-sm font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-60"
        >
          {pending ? t('Saving...') : t('Add category')}
        </button>
      </form>
      <div className="mt-3">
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
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
          {t('Category')}
        </p>
        <div className="mt-1 flex items-center gap-3">
          <h3 className="text-2xl font-semibold text-slate-900">{category.name}</h3>
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 hover:bg-slate-100"
          >
            {editing ? t('Cancel') : t('Rename')}
          </button>
        </div>
        {editing && (
          <form action={formAction} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 text-sm font-semibold text-slate-700">
              {t('Category name')}
              <input
                name="name"
                defaultValue={category.name}
                required
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 items-center justify-center rounded-full bg-slate-900 px-5 text-sm font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-60"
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
      <form action={deleteMenuCategoryAction} className="flex justify-end" onSubmit={handleDelete}>
        <input type="hidden" name="category_id" value={category.id} />
        <button
          type="submit"
          className="rounded-full border border-red-200 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-red-600 hover:bg-red-50"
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
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-1 gap-4">
          {item.image_url ? (
            <Image
              src={item.image_url}
              alt={item.name}
              width={96}
              height={96}
              className="h-24 w-24 rounded-2xl object-cover"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-slate-100 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
              {t('No photo')}
            </div>
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-lg font-semibold text-slate-900">{item.name}</h4>
              {!item.active && (
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {t('Hidden')}
                </span>
              )}
            </div>
            {item.description && (
              <p className="text-sm text-slate-600">{item.description}</p>
            )}
            {item.nickname && (
              <p className="text-xs uppercase tracking-wide text-cyan-700">
                {t('Kitchen nickname: {{nickname}}', { nickname: item.nickname })}
              </p>
            )}
            <p className="text-sm font-semibold text-slate-800">
              {formatCurrency(item.price_cents)}
            </p>
            {item.sku && (
              <p className="text-xs uppercase tracking-wide text-slate-400">
                {t('SKU {{sku}}', { sku: item.sku })}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <form action={toggleMenuItemAction}>
            <input type="hidden" name="item_id" value={item.id} />
            <input type="hidden" name="active" value={item.active ? 'false' : 'true'} />
            <button
              type="submit"
              className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] ${
                item.active
                  ? 'border border-slate-300 text-slate-700 hover:bg-slate-100'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {item.active ? t('Hide') : t('Show')}
            </button>
          </form>
          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-600 hover:bg-slate-100"
          >
            {editing ? t('Cancel edit') : t('Edit details')}
          </button>
          <form action={deleteMenuItemAction} onSubmit={onDelete}>
            <input type="hidden" name="item_id" value={item.id} />
            <button
              type="submit"
              className="rounded-full border border-red-200 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-red-600 hover:bg-red-50"
            >
              {t('Delete')}
            </button>
          </form>
        </div>
      </div>

      {editing && (
        <form action={formAction} className="mt-4 grid gap-4 border-t border-slate-100 pt-4">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              {t('Dish name')}
              <input
                name="name"
                defaultValue={item.name}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              {t('Price')}
              <input
                name="price"
                defaultValue={(item.price_cents / 100).toFixed(2)}
                required
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              {t('Nickname (optional)')}
              <input
                name="nickname"
                defaultValue={item.nickname ?? ''}
                placeholder={t('Shown in admin kitchen only')}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">
              {t('Description')}
              <textarea
                name="description"
                defaultValue={item.description ?? ''}
                rows={2}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              {t('SKU (optional)')}
              <input
                name="sku"
                defaultValue={item.sku ?? ''}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              {t('Image URL (optional)')}
              <input
                name="image_url"
                defaultValue={item.image_url ?? ''}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                placeholder="https://example.com/dish.jpg"
              />
            </label>
            <label className="space-y-1 text-sm font-semibold text-slate-700">
              {t('Upload new image')}
              <input
                name="image_file"
                type="file"
                accept="image/*"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <span className="block text-xs font-normal text-slate-500">
                {t('Uploading replaces the current picture.')}
              </span>
            </label>
            {item.image_url && (
              <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-red-600">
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
              className="inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-60"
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
      className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-5"
    >
      <h4 className="text-lg font-semibold text-slate-900">{t('Add a dish')}</h4>
      <p className="mt-1 text-sm text-slate-600">
        {t('Give every item a clear description and price so guests know exactly what to expect.')}
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          {t('Dish name')}
          <input
            name="name"
            required
            placeholder={t('E.g. Roast Turkey Sandwich')}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          {t('Price')}
          <input
            name="price"
            required
            placeholder="9.95"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          {t('Nickname (optional)')}
          <input
            name="nickname"
            placeholder={t('Shown in admin kitchen only')}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">
          {t('Description')}
          <textarea
            name="description"
            rows={3}
            placeholder={t('Tell guests about ingredients, portion size, or serving style.')}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          {t('SKU (optional)')}
          <input
            name="sku"
            placeholder={t('Internal reference')}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          {t('Image URL (optional)')}
          <input
            name="image_url"
            placeholder="https://example.com/dish.jpg"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label className="space-y-1 text-sm font-semibold text-slate-700">
          {t('Upload image')}
          <input
            name="image_file"
            type="file"
            accept="image/*"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <span className="block text-xs font-normal text-slate-500">
            {t('Uploading creates a public image link automatically.')}
          </span>
        </label>
      </div>
      <div className="mt-4 space-y-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-60"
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
    <section className="space-y-5 rounded-3xl border border-slate-200 bg-white px-6 py-6 shadow-sm">
      <CategoryHeader category={category} />
      <div className="space-y-4">
        {items.length === 0 && (
          <p className="text-sm text-slate-500">
            {t('No dishes yet. Use the form below to add the first item to this category.')}
          </p>
        )}
        {items.map((item) => (
          <ItemCard key={item.id} item={item} />
        ))}
      </div>
      <NewItemForm category={category} />
    </section>
  );
};
