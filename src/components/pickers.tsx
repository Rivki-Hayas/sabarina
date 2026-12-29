import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import * as Select from "@radix-ui/react-select";
import { he } from "date-fns/locale";
import { CalendarDays, Clock } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import { fmtMin, fromLocal, toLocal, todayIl } from "@/lib/time";

/** Every quarter hour between the hours the clinic can work: one row of the list per hour. */
const QUARTERS = Array.from({ length: 72 }, (_, i) => fmtMin(6 * 60 + i * 15));

/** A time list in the site's own design, in place of the device's plain picker. */
export function TimePicker({
  id,
  value,
  onChange,
  describedBy,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string | undefined;
  invalid?: boolean | undefined;
}) {
  const [open, setOpen] = useState(false);
  // A saved time outside the list (or between quarters) stays selectable.
  const all = !value || QUARTERS.includes(value) ? QUARTERS : [...QUARTERS, value].sort();
  // A closed list holds only the chosen time, so a page with many of them stays light.
  const times = open ? all : value ? [value] : [];
  return (
    <Select.Root dir="rtl" value={value} onValueChange={onChange} onOpenChange={setOpen}>
      <Select.Trigger
        id={id}
        className="field-input dd-trigger"
        aria-describedby={describedBy}
        aria-invalid={invalid}
      >
        <Select.Value placeholder="שעה" />
        <Select.Icon className="dd-chevron dd-lead">
          <Clock size={17} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="dd-content dd-times" position="popper" sideOffset={6}>
          <Select.Viewport className="dd-viewport dd-time-grid">
            {times.map((t) => (
              <Select.Item key={t} value={t} className="dd-item dd-time">
                <Select.ItemText>{t}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

const shortDay = new Intl.DateTimeFormat("he-IL", { weekday: "narrow" });
const dateText = (value: string) => {
  const d = toLocal(value);
  return `${d.getDay() === 6 ? "מוצ״ש" : shortDay.format(d)} · ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
};

/** A month calendar that opens from the field. Dates travel as "YYYY-MM-DD". */
export function DatePicker({
  id,
  value,
  onChange,
  min,
  className = "",
  describedBy,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  min?: string | undefined;
  className?: string;
  describedBy?: string | undefined;
  invalid?: boolean | undefined;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal>
      <Popover.Trigger
        id={id}
        type="button"
        className={`field-input dd-trigger ${className}`}
        aria-describedby={[`${id}-value`, describedBy].filter(Boolean).join(" ")}
        aria-invalid={invalid}
      >
        <span id={`${id}-value`}>{value ? dateText(value) : "בחירת תאריך"}</span>
        <span className="dd-chevron dd-lead" aria-hidden="true">
          <CalendarDays size={17} />
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="dd-content dd-cal"
          dir="rtl"
          sideOffset={6}
          collisionPadding={8}
          aria-label="בחירת תאריך"
        >
          <Calendar
            mode="single"
            dir="rtl"
            locale={he}
            autoFocus
            selected={value ? toLocal(value) : undefined}
            defaultMonth={toLocal(value || todayIl())}
            disabled={min ? { before: toLocal(min) } : []}
            onSelect={(_, day) => {
              onChange(fromLocal(day));
              setOpen(false);
            }}
          />
          <button
            type="button"
            className="text-link dd-today"
            disabled={!!min && todayIl() < min}
            onClick={() => {
              onChange(todayIl());
              setOpen(false);
            }}
          >
            היום
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
