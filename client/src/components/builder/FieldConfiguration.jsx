import { choiceTypes } from './fieldDefinitions.js';

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between gap-3 py-2 text-sm font-semibold">
      {label}
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-moss"
      />
    </label>
  );
}

export function FieldConfiguration({ field, fields, onChange }) {
  if (!field) {
    return (
      <aside className="rounded-2xl border bg-white p-5 text-center text-sm text-ink/45">
        Select a field to configure its label, validation, options, and conditional logic.
      </aside>
    );
  }
  const update = (key, value) => onChange({ ...field, [key]: value });
  const validation = field.validation || {};
  const updateValidation = (key, value) =>
    update('validation', { ...validation, [key]: value === '' ? undefined : value });
  const condition = field.conditionalLogic?.conditions?.[0];

  return (
    <aside className="rounded-2xl border bg-white p-4">
      <h2 className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-ink/50">
        Field settings
      </h2>
      <div className="space-y-4">
        <div>
          <label className="label">Label</label>
          <input className="input" value={field.label} onChange={(event) => update('label', event.target.value)} />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea
            className="input min-h-20"
            value={field.description || ''}
            onChange={(event) => update('description', event.target.value)}
          />
        </div>
        <div>
          <label className="label">Placeholder</label>
          <input
            className="input"
            value={field.placeholder || ''}
            onChange={(event) => update('placeholder', event.target.value)}
          />
        </div>
        <div className="rounded-xl bg-cream/60 px-3 py-1">
          <Toggle label="Required" checked={field.required} onChange={(value) => update('required', value)} />
          <Toggle label="Read only" checked={field.readOnly} onChange={(value) => update('readOnly', value)} />
          <Toggle label="Hidden by default" checked={field.hidden} onChange={(value) => update('hidden', value)} />
        </div>
        <div>
          <label className="label">Width</label>
          <select className="input" value={field.width} onChange={(event) => update('width', event.target.value)}>
            <option value="full">Full width</option>
            <option value="half">Half width</option>
            <option value="third">One third</option>
          </select>
        </div>
        {['shortText', 'longText'].includes(field.type) && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Min length</label>
              <input
                className="input"
                type="number"
                value={validation.minLength ?? ''}
                onChange={(event) => updateValidation('minLength', Number(event.target.value))}
              />
            </div>
            <div>
              <label className="label">Max length</label>
              <input
                className="input"
                type="number"
                value={validation.maxLength ?? ''}
                onChange={(event) => updateValidation('maxLength', Number(event.target.value))}
              />
            </div>
            <div className="col-span-2">
              <label className="label">Regex pattern</label>
              <input
                className="input"
                value={validation.pattern ?? ''}
                onChange={(event) => updateValidation('pattern', event.target.value)}
              />
            </div>
          </div>
        )}
        {['number', 'rating', 'linearScale'].includes(field.type) && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Minimum</label>
              <input
                className="input"
                type="number"
                value={validation.min ?? ''}
                onChange={(event) => updateValidation('min', Number(event.target.value))}
              />
            </div>
            <div>
              <label className="label">Maximum</label>
              <input
                className="input"
                type="number"
                value={validation.max ?? ''}
                onChange={(event) => updateValidation('max', Number(event.target.value))}
              />
            </div>
          </div>
        )}
        {choiceTypes.has(field.type) && (
          <div>
            <label className="label">Options (one per line)</label>
            <textarea
              className="input min-h-28"
              value={field.options.map((option) => option.label).join('\n')}
              onChange={(event) =>
                update(
                  'options',
                  event.target.value.split('\n').map((label, index) => ({
                    id: field.options[index]?.id || `${field.id}_option_${crypto.randomUUID()}`,
                    label,
                    value:
                      field.options[index]?.value ||
                      label.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_') ||
                      `option_${index + 1}`,
                    order: index + 1,
                  })),
                )
              }
            />
          </div>
        )}
        <div className="border-t pt-4">
          <label className="label">Conditional logic</label>
          <select
            className="input"
            value={field.conditionalLogic?.action || ''}
            onChange={(event) =>
              update(
                'conditionalLogic',
                event.target.value
                  ? {
                      action: event.target.value,
                      logicType: 'ALL',
                      conditions: [
                        condition || {
                          sourceFieldId: fields.find((item) => item.id !== field.id)?.id || '',
                          operator: 'EQUALS',
                          value: '',
                        },
                      ],
                    }
                  : null,
              )
            }
          >
            <option value="">No condition</option>
            <option value="SHOW">Show when</option>
            <option value="HIDE">Hide when</option>
            <option value="REQUIRE">Require when</option>
          </select>
          {field.conditionalLogic && (
            <div className="mt-2 space-y-2 rounded-xl bg-cream/60 p-3">
              <select
                className="input"
                value={condition?.sourceFieldId || ''}
                onChange={(event) =>
                  update('conditionalLogic', {
                    ...field.conditionalLogic,
                    conditions: [{ ...condition, sourceFieldId: event.target.value }],
                  })
                }
              >
                <option value="">Choose source field</option>
                {fields
                  .filter((item) => item.id !== field.id)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
              </select>
              <select
                className="input"
                value={condition?.operator || 'EQUALS'}
                onChange={(event) =>
                  update('conditionalLogic', {
                    ...field.conditionalLogic,
                    conditions: [{ ...condition, operator: event.target.value }],
                  })
                }
              >
                {[
                  'EQUALS',
                  'NOT_EQUALS',
                  'CONTAINS',
                  'NOT_CONTAINS',
                  'GREATER_THAN',
                  'LESS_THAN',
                  'IS_EMPTY',
                  'IS_NOT_EMPTY',
                ].map((operator) => (
                  <option key={operator}>{operator}</option>
                ))}
              </select>
              {!['IS_EMPTY', 'IS_NOT_EMPTY'].includes(condition?.operator) && (
                <input
                  className="input"
                  placeholder="Comparison value"
                  value={condition?.value ?? ''}
                  onChange={(event) =>
                    update('conditionalLogic', {
                      ...field.conditionalLogic,
                      conditions: [{ ...condition, value: event.target.value }],
                    })
                  }
                />
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
