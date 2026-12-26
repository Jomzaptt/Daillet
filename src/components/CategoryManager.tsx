import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, encrypt, decrypt } from '../lib/db';
import { Plus, Trash2, Edit2, X, Check } from 'lucide-react';
import ConfirmModal from './ConfirmModal';

export default function CategoryManager() {
  const { t } = useTranslation();
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [newName, setNewName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const categories = useLiveQuery(
    () => db.categories.where('type').equals(type).toArray(),
    [type]
  );

  const handleAdd = async () => {
    if (!newName.trim()) return;
    try {
      await db.categories.add({
        type,
        name: encrypt(newName.trim()),
        isDefault: false,
        icon: type === 'expense' ? 'Wallet' : 'Banknote',
      });
      setNewName('');
      setIsAdding(false);
    } catch (err) {
      console.error('Failed to add category:', err);
    }
  };

  const handleUpdate = async (id: number) => {
    if (!editName.trim()) return;
    try {
      await db.categories.update(id, { name: encrypt(editName.trim()) });
      setEditingId(null);
    } catch (err) {
      console.error('Failed to update category:', err);
    }
  };

  const handleDelete = (id: number) => {
    setDeleteId(id);
  };

  const confirmDelete = async () => {
    if (deleteId !== null) {
      try {
        await db.categories.delete(deleteId);
      } catch (err) {
        console.error('Failed to delete category:', err);
      }
      setDeleteId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex rounded-lg bg-muted p-1">
        <button
          className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-all ${
            type === 'expense' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setType('expense')}
        >
          {t('expenses')}
        </button>
        <button
          className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-all ${
            type === 'income' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setType('income')}
        >
          {t('income')}
        </button>
      </div>

      <div className="space-y-2">
        {categories?.map((cat) => (
          <div key={cat.id} className="flex items-center justify-between rounded-lg border bg-card p-3 transition-colors hover:border-primary/20">
            {editingId === cat.id ? (
              <div className="flex flex-1 items-center gap-2">
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="flex-1 rounded-md border px-2 py-1 text-sm focus:border-primary focus:outline-none"
                  autoFocus
                />
                <button onClick={() => handleUpdate(cat.id!)} className="text-income hover:text-income/80 transition-colors">
                  <Check size={16} />
                </button>
                <button onClick={() => setEditingId(null)} className="text-muted-foreground hover:text-foreground transition-colors">
                  <X size={16} />
                </button>
              </div>
            ) : (
              <>
                <span className="text-sm font-medium">{decrypt(cat.name)}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => { setEditingId(cat.id!); setEditName(decrypt(cat.name)); }}
                    className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-primary"
                  >
                    <Edit2 size={14} />
                  </button>
                  {!cat.isDefault && (
                    <button
                      onClick={() => handleDelete(cat.id!)}
                      className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ))}

        {isAdding ? (
          <div className="flex items-center gap-2 rounded-lg border bg-card p-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('category_name_placeholder')}
              className="flex-1 rounded-md border px-2 py-1 text-sm focus:border-primary focus:outline-none"
              autoFocus
            />
            <button onClick={handleAdd} className="text-income hover:text-income/80 transition-colors">
              <Check size={16} />
            </button>
            <button onClick={() => setIsAdding(false)} className="text-muted-foreground hover:text-foreground transition-colors">
              <X size={16} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setIsAdding(true)}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-sm text-muted-foreground transition-all hover:bg-muted hover:border-primary/30"
          >
            <Plus size={16} /> {t('add_category')}
          </button>
        )}
      </div>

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
