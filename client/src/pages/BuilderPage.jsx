import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { Eye, History, Save, Send } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { FieldPalette } from '../components/builder/FieldPalette.jsx';
import { BuilderCanvas } from '../components/builder/BuilderCanvas.jsx';
import { FieldConfiguration } from '../components/builder/FieldConfiguration.jsx';
import { createField } from '../components/builder/fieldDefinitions.js';
import { DynamicForm } from '../components/renderer/DynamicForm.jsx';

function normalizeOrders(schema) {
  return {
    ...schema,
    sections: schema.sections.map((section, sectionIndex) => ({
      ...section,
      order: sectionIndex + 1,
      fields: section.fields.map((field, fieldIndex) => ({ ...field, order: fieldIndex + 1 })),
    })),
  };
}

function findField(schema, id) {
  for (const section of schema.sections) {
    const index = section.fields.findIndex((field) => field.id === id);
    if (index >= 0) return { section, sectionIndex: schema.sections.indexOf(section), index, field: section.fields[index] };
  }
  return null;
}

export function BuilderPage() {
  const { formId, versionId } = useParams();
  const [draft, setDraft] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [saveState, setSaveState] = useState('saved');
  const [error, setError] = useState('');
  const dirty = useRef(false);
  const abortRef = useRef();
  const navigate = useNavigate();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  useEffect(() => {
    api.get(`/forms/${formId}/versions/${versionId}`).then(({ data }) => setDraft(data.data));
  }, [formId, versionId]);

  const markChanged = useCallback((updater) => {
    dirty.current = true;
    setSaveState('unsaved');
    setDraft((current) => (typeof updater === 'function' ? updater(current) : updater));
  }, []);

  const save = useCallback(async () => {
    if (!dirty.current || !draft || draft.status !== 'DRAFT') return true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setSaveState('saving');
    try {
      const { data } = await api.patch(
        `/forms/${formId}/versions/${versionId}`,
        {
          title: draft.title,
          description: draft.description,
          schema: draft.schema,
          settingsSnapshot: draft.settingsSnapshot,
          versionLabel: draft.versionLabel,
          changeSummary: draft.changeSummary,
          expectedRevision: draft.revision,
        },
        { signal: controller.signal },
      );
      dirty.current = false;
      setDraft(data.data);
      setSaveState('saved');
      setError('');
      return true;
    } catch (requestError) {
      if (requestError.code === 'ERR_CANCELED') return false;
      const code = requestError.response?.data?.error?.code;
      setSaveState(code === 'VERSION_CONFLICT' ? 'conflict' : 'failed');
      setError(requestError.response?.data?.error?.message || 'Draft save failed');
      return false;
    }
  }, [draft, formId, versionId]);

  useEffect(() => {
    if (saveState !== 'unsaved') return undefined;
    const timer = setTimeout(save, Number(import.meta.env.VITE_AUTOSAVE_DEBOUNCE_MS || 1500));
    return () => clearTimeout(timer);
  }, [saveState, draft, save]);

  useEffect(() => {
    const warn = (event) => {
      if (dirty.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const fields = useMemo(
    () => draft?.schema.sections.flatMap((section) => section.fields) || [],
    [draft],
  );
  const selected = fields.find((field) => field.id === selectedId);

  const updateSchema = (updater) =>
    markChanged((current) => ({ ...current, schema: normalizeOrders(updater(current.schema)) }));

  const addField = (type, sectionId, atIndex) => {
    const field = createField(type, `field_${crypto.randomUUID()}`);
    updateSchema((schema) => ({
      ...schema,
      sections: schema.sections.map((section) => {
        if (section.id !== (sectionId || schema.sections[0]?.id)) return section;
        const next = [...section.fields];
        next.splice(atIndex ?? next.length, 0, field);
        return { ...section, fields: next };
      }),
    }));
    setSelectedId(field.id);
  };

  const onDragEnd = ({ active, over }) => {
    if (!over) return;
    if (active.data.current?.kind === 'palette') {
      const target = findField(draft.schema, over.id);
      addField(
        active.data.current.fieldType,
        target?.section.id || over.data.current?.sectionId || over.id,
        target?.index,
      );
      return;
    }
    const source = findField(draft.schema, active.id);
    const target = findField(draft.schema, over.id);
    const targetSectionId = target?.section.id || over.data.current?.sectionId || over.id;
    if (!source || !draft.schema.sections.some((section) => section.id === targetSectionId)) return;
    updateSchema((schema) => {
      const sections = schema.sections.map((section) => ({
        ...section,
        fields: section.fields.filter((field) => field.id !== active.id),
      }));
      const targetSection = sections.find((section) => section.id === targetSectionId);
      targetSection.fields.splice(target?.index ?? targetSection.fields.length, 0, source.field);
      return { ...schema, sections };
    });
  };

  const publish = async () => {
    if (!(await save())) return;
    try {
      await api.post(`/forms/${formId}/versions/${versionId}/publish`);
      navigate(`/app/forms/${formId}/versions`);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.details?.join(' · ') || requestError.response?.data?.error?.message);
    }
  };

  if (!draft) return <div className="text-sm text-ink/50">Loading builder…</div>;
  const editable = draft.status === 'DRAFT';

  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div>
        <header className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <input
                className="min-w-0 border-0 bg-transparent font-display text-3xl font-bold focus:ring-0"
                value={draft.title}
                disabled={!editable}
                onChange={(event) => markChanged({ ...draft, title: event.target.value })}
              />
              <span className="rounded-full bg-amber/15 px-2.5 py-1 text-xs font-bold text-amber-700">
                v{draft.versionNumber} {draft.status}
              </span>
            </div>
            <div className="mt-1 text-xs font-semibold text-ink/45">
              {saveState === 'saving' && 'Saving…'}
              {saveState === 'saved' && 'All changes saved'}
              {saveState === 'unsaved' && 'Unsaved changes'}
              {saveState === 'failed' && 'Save failed'}
              {saveState === 'conflict' && 'Revision conflict — reload before editing'}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={() => document.getElementById('preview-dialog').showModal()}>
              <Eye size={17} /> Preview
            </button>
            <Link className="btn-secondary" to={`/app/forms/${formId}/versions`}>
              <History size={17} /> Versions
            </Link>
            {editable && (
              <>
                <button className="btn-secondary" onClick={save}>
                  <Save size={17} /> Save now
                </button>
                <button className="btn-primary" onClick={publish}>
                  <Send size={17} /> Publish
                </button>
              </>
            )}
          </div>
        </header>
        {error && <div className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        {!editable && (
          <div className="mb-5 rounded-xl border border-amber/40 bg-amber/10 p-3 text-sm text-amber-800">
            Published versions are immutable. Create a new version from version history to continue editing.
          </div>
        )}
        <div className={`grid gap-5 xl:grid-cols-[210px_minmax(400px,1fr)_300px] ${!editable ? 'pointer-events-none opacity-75' : ''}`}>
          <FieldPalette onAdd={addField} />
          <BuilderCanvas
            schema={draft.schema}
            selectedFieldId={selectedId}
            onSelect={setSelectedId}
            onDuplicate={(fieldId) => {
              const found = findField(draft.schema, fieldId);
              const duplicate = { ...structuredClone(found.field), id: `field_${crypto.randomUUID()}`, label: `${found.field.label} copy` };
              updateSchema((schema) => ({
                ...schema,
                sections: schema.sections.map((section) =>
                  section.id === found.section.id
                    ? { ...section, fields: [...section.fields.slice(0, found.index + 1), duplicate, ...section.fields.slice(found.index + 1)] }
                    : section,
                ),
              }));
            }}
            onDeleteField={(fieldId) => {
              updateSchema((schema) => ({
                ...schema,
                sections: schema.sections.map((section) => ({
                  ...section,
                  fields: section.fields.filter((field) => field.id !== fieldId),
                })),
              }));
              setSelectedId(null);
            }}
            onToggle={(sectionId) =>
              updateSchema((schema) => ({
                ...schema,
                sections: schema.sections.map((section) =>
                  section.id === sectionId ? { ...section, collapsed: !section.collapsed } : section,
                ),
              }))
            }
            onDeleteSection={(sectionId) =>
              draft.schema.sections.length > 1 &&
              updateSchema((schema) => ({
                ...schema,
                sections: schema.sections.filter((section) => section.id !== sectionId),
              }))
            }
            onAddSection={() =>
              updateSchema((schema) => ({
                ...schema,
                sections: [
                  ...schema.sections,
                  {
                    id: `section_${crypto.randomUUID()}`,
                    title: `Section ${schema.sections.length + 1}`,
                    description: '',
                    order: schema.sections.length + 1,
                    conditionalLogic: null,
                    collapsed: false,
                    fields: [],
                  },
                ],
              }))
            }
          />
          <FieldConfiguration
            field={selected}
            fields={fields}
            onChange={(updated) =>
              updateSchema((schema) => ({
                ...schema,
                sections: schema.sections.map((section) => ({
                  ...section,
                  fields: section.fields.map((field) => (field.id === updated.id ? updated : field)),
                })),
              }))
            }
          />
        </div>
        <dialog id="preview-dialog" className="h-[90vh] w-[min(94vw,900px)] rounded-2xl bg-cream p-0 shadow-soft backdrop:bg-ink/50">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-3">
            <strong>Preview · {draft.title}</strong>
            <button className="btn-secondary" onClick={() => document.getElementById('preview-dialog').close()}>
              Close
            </button>
          </div>
          <div className="mx-auto max-w-3xl p-5">
            <DynamicForm schema={draft.schema} preview onSubmit={() => {}} submitLabel="Test validation" />
          </div>
        </dialog>
      </div>
    </DndContext>
  );
}
