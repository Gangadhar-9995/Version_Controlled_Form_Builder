import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, Copy, GripVertical, Plus, Trash2 } from 'lucide-react';

function SortableField({ field, selected, onSelect, onDuplicate, onDelete }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: field.id,
    data: { kind: 'field' },
  });
  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      onClick={() => onSelect(field.id)}
      className={`group flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-4 transition ${
        selected ? 'border-moss ring-2 ring-moss/10' : 'hover:border-leaf/60'
      } ${isDragging ? 'opacity-50 shadow-soft' : ''}`}
    >
      <button
        type="button"
        aria-label="Drag field"
        className="mt-1 cursor-grab text-ink/30 active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={18} />
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-semibold">{field.label}</span>
          {field.required && <span className="text-red-600">*</span>}
        </div>
        <div className="mt-1 text-xs text-ink/45">{field.type}</div>
        {field.placeholder && (
          <div className="mt-3 rounded-lg border bg-cream/50 px-3 py-2 text-sm text-ink/35">
            {field.placeholder}
          </div>
        )}
      </div>
      <div className="flex opacity-0 transition group-hover:opacity-100">
        <button
          type="button"
          className="rounded-lg p-2 hover:bg-cream"
          onClick={(event) => {
            event.stopPropagation();
            onDuplicate(field.id);
          }}
          aria-label="Duplicate field"
        >
          <Copy size={16} />
        </button>
        <button
          type="button"
          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
          onClick={(event) => {
            event.stopPropagation();
            onDelete(field.id);
          }}
          aria-label="Delete field"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </article>
  );
}

function Section({
  section,
  selectedFieldId,
  onSelect,
  onDuplicate,
  onDeleteField,
  onToggle,
  onDeleteSection,
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: section.id,
    data: { kind: 'section', sectionId: section.id },
  });
  return (
    <section
      ref={setNodeRef}
      className={`overflow-hidden rounded-2xl border bg-cream/60 transition ${
        isOver ? 'border-leaf ring-2 ring-leaf/15' : ''
      }`}
    >
      <header className="flex items-center gap-3 border-b bg-white px-4 py-3">
        <button type="button" onClick={() => onToggle(section.id)} className="text-ink/45">
          <ChevronDown
            size={18}
            className={`transition ${section.collapsed ? '-rotate-90' : ''}`}
          />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-lg font-bold">{section.title}</h3>
          <p className="text-xs text-ink/45">{section.fields.length} fields</p>
        </div>
        <button
          type="button"
          onClick={() => onDeleteSection(section.id)}
          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
          aria-label="Delete section"
        >
          <Trash2 size={16} />
        </button>
      </header>
      {!section.collapsed && (
        <SortableContext
          items={section.fields.map((field) => field.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-3 p-3">
            {section.fields.map((field) => (
              <SortableField
                key={field.id}
                field={field}
                selected={selectedFieldId === field.id}
                onSelect={onSelect}
                onDuplicate={onDuplicate}
                onDelete={onDeleteField}
              />
            ))}
            {!section.fields.length && (
              <div className="grid min-h-28 place-items-center rounded-xl border border-dashed bg-white/50 p-5 text-center text-sm text-ink/40">
                Drag a field here or choose one from the library.
              </div>
            )}
          </div>
        </SortableContext>
      )}
    </section>
  );
}

export function BuilderCanvas({
  schema,
  selectedFieldId,
  onSelect,
  onDuplicate,
  onDeleteField,
  onToggle,
  onDeleteSection,
  onAddSection,
}) {
  return (
    <div className="space-y-4">
      {schema.sections.map((section) => (
        <Section
          key={section.id}
          section={section}
          selectedFieldId={selectedFieldId}
          onSelect={onSelect}
          onDuplicate={onDuplicate}
          onDeleteField={onDeleteField}
          onToggle={onToggle}
          onDeleteSection={onDeleteSection}
        />
      ))}
      <button type="button" onClick={onAddSection} className="btn-secondary w-full border-dashed">
        <Plus size={17} /> Add section
      </button>
    </div>
  );
}
