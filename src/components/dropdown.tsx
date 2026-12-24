import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

export type DropdownOption = { value: string; label: string };

/** A dropdown list in the site's own design, in place of the device's plain one. */
export function Dropdown({
  id,
  value,
  onChange,
  options,
  placeholder,
  className = "",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  placeholder?: string;
  className?: string;
}) {
  return (
    <Select.Root dir="rtl" value={value} onValueChange={onChange}>
      <Select.Trigger id={id} className={`field-input dd-trigger ${className}`}>
        <Select.Value placeholder={placeholder} />
        <Select.Icon className="dd-chevron">
          <ChevronDown size={18} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="dd-content" position="popper" sideOffset={6}>
          <Select.ScrollUpButton className="dd-scroll">
            <ChevronUp size={16} />
          </Select.ScrollUpButton>
          <Select.Viewport className="dd-viewport">
            {options.map((o) => (
              <Select.Item key={o.value} value={o.value} className="dd-item">
                <Select.ItemText>{o.label}</Select.ItemText>
                <Select.ItemIndicator className="dd-check">
                  <Check size={16} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="dd-scroll">
            <ChevronDown size={16} />
          </Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
