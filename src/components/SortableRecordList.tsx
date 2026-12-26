import { useState, useEffect } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useTranslation } from 'react-i18next';
import { Wallet, Banknote, Utensils, Home, Car, Coffee, Gamepad2, ShoppingBag, Briefcase, Gift, PiggyBank, TrendingUp, GripVertical, Pencil, Trash2 } from 'lucide-react';
import { decrypt, reorderRecords, type RecordItem, type Category } from '../lib/db';

const expenseIcons: Record<string, React.ElementType> = {
  Wallet, Utensils, Home, Car, Coffee, Gamepad2, ShoppingBag
};

const incomeIcons: Record<string, React.ElementType> = {
  Banknote, Briefcase, Gift, PiggyBank, TrendingUp
};

const iconBgColors = [
  'bg-chart-1/15 text-chart-1',
  'bg-chart-2/15 text-chart-2',
  'bg-chart-3/15 text-chart-3',
  'bg-chart-4/15 text-chart-4',
  'bg-chart-5/15 text-chart-5',
];

interface SortableRecordListProps {
  records: RecordItem[];
  categories: Category[];
  type: 'expense' | 'income';
  date: string;
  onEdit: (record: RecordItem) => void;
  onDelete: (id: number) => void;
}

interface SortableItemProps {
  record: RecordItem;
  category: Category | undefined;
  type: 'expense' | 'income';
  colorIndex: number;
  onEdit: (record: RecordItem) => void;
  onDelete: (id: number) => void;
}

function SortableItem({ record, category, type, colorIndex, onEdit, onDelete }: SortableItemProps) {
  const { t } = useTranslation();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: record.id! });

  const icons = type === 'expense' ? expenseIcons : incomeIcons;
  const Icon = category?.icon ? (icons[category.icon] || Wallet) : Wallet;
  const amountClass = type === 'expense' ? 'text-destructive' : 'text-income';
  const note = decrypt(record.note);
  const amount = decrypt(record.amount);
  const iconColor = iconBgColors[colorIndex % iconBgColors.length];

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto'
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center rounded-lg py-1 ${isDragging ? 'bg-muted/80 shadow-lg' : ''}`}
    >
      <button
        {...attributes}
        {...listeners}
        className="flex h-10 w-10 flex-shrink-0 cursor-grab touch-none select-none items-center justify-center rounded text-muted-foreground/50 active:cursor-grabbing"
      >
        <GripVertical size={18} />
      </button>
      <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${iconColor}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="ml-3 min-w-0 flex-1 space-y-0.5">
        <p className="truncate text-sm font-medium leading-none">
          {category ? decrypt(category.name) : t('unknown')}
        </p>
        {note && <p className="truncate text-xs text-muted-foreground">{note}</p>}
      </div>
      <div className="ml-2 flex flex-shrink-0 items-center gap-0.5">
        <span className={`mr-1 font-medium tabular-nums ${amountClass}`}>
          {type === 'expense' ? '-' : '+'}¥{amount}
        </span>
        <button
          onClick={() => onEdit(record)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
        >
          <Pencil size={16} />
        </button>
        <button
          onClick={() => onDelete(record.id!)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

export default function SortableRecordList({
  records,
  categories,
  type,
  date,
  onEdit,
  onDelete
}: SortableRecordListProps) {
  const [items, setItems] = useState(records);

  useEffect(() => {
    setItems(records);
  }, [records]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = items.findIndex(r => r.id === Number(active.id));
    const newIndex = items.findIndex(r => r.id === Number(over.id));
    if (oldIndex === -1 || newIndex === -1) return;

    const newItems = arrayMove(items, oldIndex, newIndex);
    setItems(newItems);
    await reorderRecords(type, date, Number(active.id), Number(over.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={items.map(r => r.id!)} strategy={verticalListSortingStrategy}>
        <div className="space-y-1">
          {items.map((record, index) => {
            const category = categories.find(c => c.id === record.categoryId);
            return (
              <SortableItem
                key={record.id}
                record={record}
                category={category}
                type={type}
                colorIndex={index}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            );
          })}
        </div>
      </SortableContext>
    </DndContext>
  );
}
