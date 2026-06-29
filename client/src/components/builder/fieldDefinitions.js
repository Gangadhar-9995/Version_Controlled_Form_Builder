import {
  AlignLeft,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  CircleDot,
  FileUp,
  Hash,
  Heading,
  Mail,
  MessageSquareText,
  Phone,
  Star,
  ToggleLeft,
  Type,
} from 'lucide-react';

export const fieldDefinitions = [
  { type: 'shortText', label: 'Short text', icon: Type },
  { type: 'longText', label: 'Long text', icon: AlignLeft },
  { type: 'email', label: 'Email', icon: Mail },
  { type: 'phone', label: 'Phone', icon: Phone },
  { type: 'number', label: 'Number', icon: Hash },
  { type: 'date', label: 'Date', icon: CalendarDays },
  { type: 'dropdown', label: 'Dropdown', icon: ChevronDown },
  { type: 'radio', label: 'Radio', icon: CircleDot },
  { type: 'checkbox', label: 'Checkbox', icon: CheckSquare },
  { type: 'boolean', label: 'Yes / No', icon: ToggleLeft },
  { type: 'rating', label: 'Rating', icon: Star },
  { type: 'file', label: 'File upload', icon: FileUp },
  { type: 'sectionHeading', label: 'Heading', icon: Heading },
  { type: 'paragraph', label: 'Information', icon: MessageSquareText },
];

export const choiceTypes = new Set(['dropdown', 'radio', 'checkbox']);

export function createField(type, id) {
  const definition = fieldDefinitions.find((item) => item.type === type);
  const hasOptions = choiceTypes.has(type);
  return {
    id,
    type,
    label: definition?.label || 'Untitled field',
    description: '',
    placeholder: '',
    order: 1,
    required: false,
    defaultValue: type === 'checkbox' ? [] : '',
    validation: type === 'rating' ? { min: 1, max: 5 } : {},
    options: hasOptions
      ? [
          { id: `${id}_option_1`, label: 'Option 1', value: 'option_1', order: 1 },
          { id: `${id}_option_2`, label: 'Option 2', value: 'option_2', order: 2 },
        ]
      : [],
    conditionalLogic: null,
    width: 'full',
    hidden: false,
    readOnly: false,
    metadata: {},
  };
}
