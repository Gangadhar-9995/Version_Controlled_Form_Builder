import { Controller } from 'react-hook-form';

function FieldShell({ field, error, children }) {
  return (
    <div className={field.width === 'half' ? 'md:col-span-1' : 'md:col-span-2'}>
      <label className="mb-2 block text-sm font-bold">
        {field.label}
        {field.required && <span className="ml-1 text-red-600">*</span>}
      </label>
      {field.description && <p className="mb-2 text-sm text-ink/55">{field.description}</p>}
      {children}
      {error && <p className="mt-1.5 text-sm font-medium text-red-600">{error.message}</p>}
    </div>
  );
}

const commonRules = (field, required) => ({
  required: required ? field.validation?.customMessage || 'This field is required' : false,
  minLength: field.validation?.minLength
    ? { value: field.validation.minLength, message: `Use at least ${field.validation.minLength} characters` }
    : undefined,
  maxLength: field.validation?.maxLength
    ? { value: field.validation.maxLength, message: `Use at most ${field.validation.maxLength} characters` }
    : undefined,
  pattern: field.validation?.pattern
    ? { value: new RegExp(field.validation.pattern), message: field.validation.customMessage || 'Invalid format' }
    : undefined,
  min: field.validation?.min,
  max: field.validation?.max,
});

function TextField({ field, register, error, required, type = 'text' }) {
  return (
    <FieldShell field={{ ...field, required }} error={error}>
      <input
        className="input"
        type={type}
        placeholder={field.placeholder}
        readOnly={field.readOnly}
        {...register(field.id, {
          ...commonRules(field, required),
          ...(type === 'number' ? { valueAsNumber: true } : {}),
        })}
      />
    </FieldShell>
  );
}

function TextareaField({ field, register, error, required }) {
  return (
    <FieldShell field={{ ...field, required }} error={error}>
      <textarea
        className="input min-h-28 resize-y"
        placeholder={field.placeholder}
        readOnly={field.readOnly}
        {...register(field.id, commonRules(field, required))}
      />
    </FieldShell>
  );
}

function SelectField({ field, register, error, required }) {
  return (
    <FieldShell field={{ ...field, required }} error={error}>
      <select className="input" {...register(field.id, commonRules(field, required))}>
        <option value="">Choose an option</option>
        {field.options.map((option) => (
          <option key={option.id} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

function ChoiceField({ field, control, error, required, multiple = false }) {
  return (
    <FieldShell field={{ ...field, required }} error={error}>
      <Controller
        name={field.id}
        control={control}
        rules={{ required: required ? 'Choose an option' : false }}
        defaultValue={multiple ? [] : ''}
        render={({ field: controller }) => (
          <div className="space-y-2">
            {field.options.map((option) => {
              const checked = multiple
                ? controller.value?.includes(option.value)
                : controller.value === option.value;
              return (
                <label
                  key={option.id}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border bg-white p-3 hover:border-leaf"
                >
                  <input
                    type={multiple ? 'checkbox' : 'radio'}
                    checked={checked}
                    onChange={() => {
                      if (!multiple) controller.onChange(option.value);
                      else {
                        const next = checked
                          ? controller.value.filter((value) => value !== option.value)
                          : [...(controller.value || []), option.value];
                        controller.onChange(next);
                      }
                    }}
                  />
                  <span>{option.label}</span>
                </label>
              );
            })}
          </div>
        )}
      />
    </FieldShell>
  );
}

function BooleanField({ field, control, error, required }) {
  return (
    <FieldShell field={{ ...field, required }} error={error}>
      <Controller
        name={field.id}
        control={control}
        defaultValue={false}
        render={({ field: controller }) => (
          <button
            type="button"
            role="switch"
            aria-checked={controller.value}
            onClick={() => controller.onChange(!controller.value)}
            className={`relative h-7 w-12 rounded-full transition ${controller.value ? 'bg-moss' : 'bg-slate-300'}`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${
                controller.value ? 'left-6' : 'left-1'
              }`}
            />
          </button>
        )}
      />
    </FieldShell>
  );
}

function RatingField({ field, control, error, required }) {
  const max = Number(field.validation?.max || 5);
  return (
    <FieldShell field={{ ...field, required }} error={error}>
      <Controller
        name={field.id}
        control={control}
        rules={{ required: required ? 'Choose a rating' : false }}
        render={({ field: controller }) => (
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: max }, (_, index) => index + 1).map((value) => (
              <button
                type="button"
                key={value}
                onClick={() => controller.onChange(value)}
                className={`grid h-10 w-10 place-items-center rounded-xl border font-bold ${
                  controller.value === value ? 'border-moss bg-moss text-white' : 'bg-white'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        )}
      />
    </FieldShell>
  );
}

function FileField({ field, control, error, required }) {
  return (
    <FieldShell field={{ ...field, required }} error={error}>
      <Controller
        name={field.id}
        control={control}
        rules={{ required: required ? 'Choose a file' : false }}
        render={({ field: controller }) => (
          <input
            className="input"
            type="file"
            multiple={(field.validation?.maxFiles || 1) > 1}
            onChange={(event) =>
              controller.onChange(
                Array.from(event.target.files).map((file) => ({
                  name: file.name,
                  size: file.size,
                  type: file.type,
                })),
              )
            }
          />
        )}
      />
      <p className="mt-1 text-xs text-ink/45">Development mode stores file metadata only.</p>
    </FieldShell>
  );
}

function GroupField({ field, register, error, required }) {
  const parts = field.type === 'name' ? ['first', 'last'] : ['line1', 'city', 'region', 'postalCode'];
  return (
    <FieldShell field={{ ...field, required }} error={error}>
      <div className="grid gap-2 sm:grid-cols-2">
        {parts.map((part) => (
          <input
            key={part}
            className="input"
            placeholder={part.replace(/([A-Z])/g, ' $1')}
            {...register(`${field.id}.${part}`, { required: required ? 'Required' : false })}
          />
        ))}
      </div>
    </FieldShell>
  );
}

const registry = {
  shortText: (props) => <TextField {...props} />,
  longText: TextareaField,
  email: (props) => <TextField {...props} type="email" />,
  phone: (props) => <TextField {...props} type="tel" />,
  number: (props) => <TextField {...props} type="number" />,
  date: (props) => <TextField {...props} type="date" />,
  time: (props) => <TextField {...props} type="time" />,
  dateTime: (props) => <TextField {...props} type="datetime-local" />,
  url: (props) => <TextField {...props} type="url" />,
  dropdown: SelectField,
  radio: (props) => <ChoiceField {...props} />,
  checkbox: (props) => <ChoiceField {...props} multiple />,
  boolean: BooleanField,
  rating: RatingField,
  linearScale: RatingField,
  file: FileField,
  address: GroupField,
  name: GroupField,
  paragraph: ({ field }) => <p className="md:col-span-2 text-sm leading-7 text-ink/65">{field.description || field.label}</p>,
  sectionHeading: ({ field }) => <h3 className="md:col-span-2 font-display text-xl font-bold">{field.label}</h3>,
};

export function FieldRenderer(props) {
  const Component = registry[props.field.type];
  return Component ? <Component {...props} /> : null;
}
