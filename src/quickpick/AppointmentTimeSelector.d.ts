import type { ComponentType } from 'react';

export interface QuickpickOption {
  value: string | null;
  label: string | null;
}

export interface AppointmentTimeSelectorProps {
  selectedTime?: string | null;
  onTimeChange: (value: QuickpickOption | string | null) => void;
  selectedDate?: Date;
  businessHours?: Record<string, { enabled: boolean; start?: string; end?: string }>;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  popupWidth?: string;
  width?: string | null;
  items?: Array<{ value: string; label: string }> | null;
  selectedValue?: string | null;
  placeholder?: string | null;
  columns?: number | null;
  label?: string | null;
  autoSelectOnTab?: boolean;
  /** 'includes' (default Quickpick behavior) or 'prefix-first' (ideal for numeric scores) */
  filterMode?: 'includes' | 'prefix-first';
  /** Allow accepting any typed non-negative integer even if not in preset items */
  allowCustomNumeric?: boolean;
  /** Use fixed viewport coordinates for popup so scrollable modals never clip it */
  fixedPopup?: boolean;
  /** Optional inputMode hint (e.g. 'numeric') */
  inputMode?: 'text' | 'numeric' | 'decimal';
}

declare const AppointmentTimeSelector: ComponentType<AppointmentTimeSelectorProps>;
export default AppointmentTimeSelector;
