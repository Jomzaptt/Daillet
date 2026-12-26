import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2, Pencil, X, Check } from 'lucide-react';
import { db, encrypt, decrypt, type EntryType } from '../lib/db';
import { getCategoryColor } from '../lib/categoryColor';
import ConfirmModal from './ConfirmModal';
import { SegmentedControl } from './Primitives';

export default function CategoryManager() {
  const { t } = useTranslation();
  const [type, setType] = useState<EntryType>('expense');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [newName, setNewName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const categories = useLiveQuery(() => db.categories.where('type').equals(type).toArray(), [type]);

  const handleAdd = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    await db.categories.add({
      type,
      name: encrypt(trimmed),
      isDefault: false,
      icon: type === 'expense' ? 'Wallet' : 'Banknote',
    });
    setNewName('');
    setIsAdding(false);
  };

  const handleUpdate = async (id: number) => {
    const trimmed = editName.trim();
    if (!trimmed) return;
    await db.categories.update(id, { name: encrypt(trimmed) });
    setEditingId(null);
  };

  const confirmDelete = async () => {
    if (deleteId === null) return;
    await db.categories.delete(deleteId);
    setDeleteId(null);
  };

  return (
    <div className="space-y-4">
      <SegmentedControl
        value={type}
        onChange={(next) => {
          setType(next);
          setEditingId(null);
          setIsAdding(false);
        }}
        itemClassName="flex-1 py-1.5 text-[14px]"
        options={[
          { value: 'expense', label: t('expenses') },
          { value: 'income', label: t('income') },
        ]}
      />

      <div className="divide-y divide-border">
        {categories?.map((cat) => {
          const plainName = decrypt(cat.name);
          const color = getCategoryColor(cat.id);
          return (
            <div key={cat.id} className="flex items-center justify-between py-2.5">
              {editingId === cat.id ? (
                <div className="flex flex-1 items-center gap-2">
                  <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${color.solid}`} />
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleUpdate(cat.id!);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    className="flex-1 rounded-xl border border-input bg-transparent px-3 py-1.5 text-[14px] focus:border-primary focus:outline-none"
                    autoFocus
                  />
                  <button
                    onClick={() => handleUpdate(cat.id!)}
                    aria-label={t('save')}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-income transition-colors duration-120 hover:bg-muted"
                  >
                    <Check size={16} strokeWidth={1.75} />
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    aria-label={t('cancel')}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors duration-120 hover:bg-muted hover:text-foreground"
                  >
                    <X size={16} strokeWidth={1.5} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${color.solid}`} />
                    <span className="truncate text-[15px] font-medium text-foreground">{plainName}</span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => {
                        setEditingId(cat.id!);
                        setEditName(plainName);
                      }}
                      aria-label={t('edit')}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-muted hover:text-primary active:scale-[0.95]"
                    >
                      <Pencil size={15} strokeWidth={1.5} />
                    </button>
                    {!cat.isDefault && (
                      <button
                        onClick={() => setDeleteId(cat.id!)}
                        aria-label={t('delete')}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-destructive/10 hover:text-destructive active:scale-[0.95]"
                      >
                        <Trash2 size={15} strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {isAdding ? (
        <div className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAdd();
              if (e.key === 'Escape') setIsAdding(false);
            }}
            placeholder={t('category_name_placeholder')}
            className="flex-1 rounded-xl border border-input bg-transparent px-3.5 py-2 text-[14px] focus:border-primary focus:outline-none"
            autoFocus
          />
          <button
            onClick={handleAdd}
            aria-label={t('save')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-income transition-colors duration-120 hover:bg-muted"
          >
            <Check size={17} strokeWidth={1.75} />
          </button>
          <button
            onClick={() => setIsAdding(false)}
            aria-label={t('cancel')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors duration-120 hover:bg-muted hover:text-foreground"
          >
            <X size={17} strokeWidth={1.5} />
          </button>
        </div>
      ) : (
        <button
          onClick={() => setIsAdding(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border py-2.5 text-[14px] text-muted-foreground transition-all duration-120 hover:border-primary/40 hover:bg-muted/50 hover:text-foreground active:scale-[0.99]"
        >
          <Plus size={16} strokeWidth={1.5} />
          {t('add_category')}
        </button>
      )}

      {deleteId !== null && (
        <ConfirmModal
          message={t('confirm_delete_category')}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  );
}
