import { memo, useState, useEffect, useMemo } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { GripVertical, Pencil, Trash2 } from 'lucide-react';
import { decrypt, reorderRecords, type EntryType, type RecordItem, type Category } from '../lib/db';
import { getCategoryColor, getCategoryIcon } from '../lib/categoryColor';
import { formatMoney } from '../lib/format';

interface SortableItemProps {
  record: RecordItem;
  category: Category | undefined;
  type: EntryType;
  highlighted: boolean;
  onEdit: (record: RecordItem) => void;
  onDelete: (id: number) => void;
}

const SortableItem = memo(function SortableItem({
  record,
  category,
  type,
  highlighted,
  onEdit,
  onDelete,
}: SortableItemProps) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: record.id!,
  });

  const Icon = getCategoryIcon(category?.icon, type);
  const color = getCategoryColor(record.categoryId);
  const note = decrypt(record.note);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 50 : undefined,
      }}
      className={`flex items-center gap-2 py-3 transition-colors duration-120 ${
        isDragging ? 'relative rounded-xl bg-card px-1 shadow-lg' : ''
      } ${highlighted ? 'animate-row-flash rounded-xl' : ''}`}
    >
      <button
        {...attributes}
        {...listeners}
        aria-label={t('drag_to_reorder')}
        className="flex h-9 w-7 flex-shrink-0 cursor-grab touch-none select-none items-center justify-center rounded-xl text-muted-foreground/45 transition-colors duration-120 hover:text-muted-foreground active:cursor-grabbing"
      >
        <GripVertical size={16} strokeWidth={1.5} />
      </button>

      <div
        className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${color.soft} ${color.text}`}
      >
        <Icon size={18} strokeWidth={1.5} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium leading-snug text-foreground">
          {category ? decrypt(category.name) : t('unknown')}
        </p>
        {note && <p className="truncate text-[13px] leading-snug text-muted-foreground">{note}</p>}
      </div>

      <div className="flex flex-shrink-0 items-center gap-0.5">
        <span
          className={`mr-1 text-[15px] font-medium tabular-nums ${
            type === 'income' ? 'text-income' : 'text-foreground'
          }`}
        >
          {type === 'expense' ? '−' : '+'}¥{formatMoney(decrypt(record.amount))}
        </span>
        <button
          onClick={() => onEdit(record)}
          aria-label={t('edit')}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-muted hover:text-primary active:scale-[0.95]"
        >
          <Pencil size={15} strokeWidth={1.5} />
        </button>
        <button
          onClick={() => onDelete(record.id!)}
          aria-label={t('delete')}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-destructive/10 hover:text-destructive active:scale-[0.95]"
        >
          <Trash2 size={15} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
});

export default function SortableRecordList({
  records,
  categories,
  type,
  date,
  highlightId,
  onEdit,
  onDelete,
}: {
  records: RecordItem[];
  categories: Category[];
  type: EntryType;
  date: string;
  highlightId?: number | null;
  onEdit: (record: RecordItem) => void;
  onDelete: (id: number) => void;
}) {
  const [items, setItems] = useState(records);
  useEffect(() => setItems(records), [records]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const categoryMap = useMemo(() => {
    const map = new Map<number, Category>();
    for (let i = 0; i < categories.length; i++) {
      const id = categories[i].id;
      if (id !== undefined) map.set(id, categories[i]);
    }
    return map;
  }, [categories]);

  const itemIds = useMemo(() => items.map((r) => r.id!), [items]);

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const activeId = Number(active.id);
    const overId = Number(over.id);
    const oldIndex = items.findIndex((r) => r.id === activeId);
    const newIndex = items.findIndex((r) => r.id === overId);
    if (oldIndex === -1 || newIndex === -1) return;
    setItems(arrayMove(items, oldIndex, newIndex));
    await reorderRecords(type, date, activeId, overId);
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
        <div className="divide-y divide-border">
          {items.map((record) => (
            <SortableItem
              key={record.id}
              record={record}
              category={categoryMap.get(record.categoryId)}
              type={type}
              highlighted={record.id === highlightId}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
