import { useForm } from 'react-hook-form';
import { FieldRenderer } from './FieldRenderer.jsx';
import { evaluateLogic, fieldState } from '../../utils/conditionalLogic.js';

function flattenObjectAnswers(values) {
  return Object.entries(values).map(([fieldId, value]) => ({ fieldId, value }));
}

export function DynamicForm({
  schema,
  onSubmit,
  submitting = false,
  submitLabel = 'Submit response',
  preview = false,
  defaultValues = {},
}) {
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({ defaultValues, shouldUnregister: false });
  const values = watch();

  return (
    <form
      onSubmit={handleSubmit((data) => onSubmit(flattenObjectAnswers(data)))}
      className="space-y-6"
    >
      {preview && (
        <div className="rounded-xl border border-amber/40 bg-amber/10 p-3 text-sm font-medium text-amber-800">
          Preview mode — responses are not stored.
        </div>
      )}
      {(schema.sections || []).map((section, index) => {
        const visible = !section.conditionalLogic || evaluateLogic(section.conditionalLogic, values);
        if (!visible) return null;
        return (
          <section key={section.id} className="card overflow-hidden">
            <header className="border-b bg-cream/70 px-5 py-4">
              <div className="text-xs font-bold uppercase tracking-[0.14em] text-moss">
                Section {index + 1}
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold">{section.title}</h2>
              {section.description && <p className="mt-1 text-sm text-ink/55">{section.description}</p>}
            </header>
            <div className="grid gap-6 p-5 md:grid-cols-2">
              {(section.fields || []).map((field) => {
                const state = fieldState(field, values);
                if (!state.visible) return null;
                return (
                  <FieldRenderer
                    key={field.id}
                    field={field}
                    required={state.required}
                    register={register}
                    control={control}
                    error={errors[field.id]}
                  />
                );
              })}
            </div>
          </section>
        );
      })}
      <button className="btn-primary w-full sm:w-auto" disabled={submitting}>
        {submitting ? 'Submitting…' : submitLabel}
      </button>
    </form>
  );
}
