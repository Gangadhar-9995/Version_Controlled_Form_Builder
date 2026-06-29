import { useDraggable } from '@dnd-kit/core';
import { fieldDefinitions } from './fieldDefinitions.js';

function PaletteItem({ definition, onAdd }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `palette:${definition.type}`,
    data: { kind: 'palette', fieldType: definition.type },
  });
  const Icon = definition.icon;
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={() => onAdd(definition.type)}
      {...listeners}
      {...attributes}
      style={
        transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined
      }
      className={`flex w-full items-center gap-3 rounded-xl border bg-white p-3 text-left text-sm font-semibold transition hover:border-leaf hover:text-moss ${
        isDragging ? 'z-50 opacity-60 shadow-soft' : ''
      }`}
    >
      <Icon size={17} /> {definition.label}
    </button>
  );
}

export function FieldPalette({ onAdd }) {
  return (
    <aside className="rounded-2xl border bg-cream/70 p-3">
      <h2 className="px-1 pb-3 text-xs font-bold uppercase tracking-[0.14em] text-ink/50">
        Field library
      </h2>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
        {fieldDefinitions.map((definition) => (
          <PaletteItem key={definition.type} definition={definition} onAdd={onAdd} />
        ))}
      </div>
    </aside>
  );
}
