import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { filterSwoopScores, type QuickpickItem } from '../lib/swoopOptions';
import './quickpick.css';

export interface QuickpickOption {
  value: string | null;
  label: string | null;
}

export interface QuickpickSelectorProps {
  items: QuickpickItem[];
  selectedValue?: string | null;
  onTimeChange: (value: QuickpickOption | string | null) => void;
  disabled?: boolean;
  className?: string;
  popupWidth?: string;
  width?: string | null;
  placeholder?: string | null;
  columns?: number | null;
  label?: string | null;
  /** 'prefix-first' (ideal for numeric scores) or 'includes' */
  filterMode?: 'includes' | 'prefix-first';
  /** Allow accepting any typed non-negative integer even if not in preset items */
  allowCustomNumeric?: boolean;
  /** Portal popup with fixed viewport coordinates so scrollable modals never clip it */
  fixedPopup?: boolean;
  /** Optional inputMode hint (e.g. 'numeric') */
  inputMode?: 'text' | 'numeric' | 'decimal';
  /** Automatically open the popup on mount */
  autoOpen?: boolean;
  /** Called when the popup is dismissed without selecting an option */
  onClose?: (reason: 'outside' | 'escape' | 'toggle' | 'tab') => void;
}

interface PopupPosition {
  position: 'fixed' | 'absolute';
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  width?: string;
  maxHeight?: string;
}

function isCoarseTouchDevice(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: none) and (pointer: coarse)').matches
  );
}

function positionsEqual(a: PopupPosition, b: PopupPosition): boolean {
  return (
    a.position === b.position &&
    a.top === b.top &&
    a.bottom === b.bottom &&
    a.left === b.left &&
    a.right === b.right &&
    a.width === b.width &&
    a.maxHeight === b.maxHeight
  );
}

export default function QuickpickSelector({
  items,
  selectedValue = null,
  onTimeChange,
  disabled = false,
  className = '',
  popupWidth = 'auto',
  width = null,
  placeholder = null,
  columns = null,
  label = null,
  filterMode = 'prefix-first',
  allowCustomNumeric = false,
  fixedPopup = false,
  inputMode = undefined,
  autoOpen = false,
  onClose = undefined,
}: QuickpickSelectorProps) {
  const popupId = useId();
  const [isOpen, setIsOpen] = useState(autoOpen && !disabled);
  const [filterText, setFilterText] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
  const [touchCustomText, setTouchCustomText] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rafIdRef = useRef<number | null>(null);

  const isTouch = isCoarseTouchDevice();
  const hasValue = selectedValue !== null && selectedValue !== '';

  const getDefaultPosition = useCallback((): PopupPosition => {
    const base: PopupPosition = { position: 'absolute', top: 'calc(100% + 4px)', left: '0' };
    if (popupWidth === 'match-button') {
      base.right = '0';
    } else if (popupWidth !== 'auto') {
      base.width = popupWidth;
    }
    return base;
  }, [popupWidth]);

  const [popupPosition, setPopupPosition] = useState<PopupPosition>(getDefaultPosition);

  // Memoized label lookup for trigger display
  const labelByValue = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      map.set(item.value, item.label);
    }
    return map;
  }, [items]);

  const selectedLabel = hasValue ? labelByValue.get(selectedValue!) ?? selectedValue! : '';

  // Single memoized filter computation (reuses filterSwoopScores for prefix-first)
  const filteredItems = useMemo(() => {
    const trimmed = filterText.trim();
    if (!trimmed) return items;
    if (filterMode === 'prefix-first') {
      return filterSwoopScores(items, trimmed);
    }
    const lower = trimmed.toLowerCase();
    return items.filter((item) => item.label.toLowerCase().includes(lower));
  }, [items, filterText, filterMode]);

  const customNumericValue = useMemo(() => {
    if (!allowCustomNumeric) return null;
    const trimmed = filterText.trim();
    if (!/^\d{1,4}$/.test(trimmed)) return null;
    const canonical = String(parseInt(trimmed, 10));
    return labelByValue.has(canonical) ? null : canonical;
  }, [allowCustomNumeric, filterText, labelByValue]);

  const colCount = useMemo(() => {
    if (columns && columns > 0) return columns;
    const maxLen = filteredItems.reduce((m, item) => Math.max(m, item.label.length), 0);
    return maxLen <= 4 ? 4 : maxLen <= 8 ? 3 : 2;
  }, [columns, filteredItems]);

  const rows = useMemo(() => {
    const result: QuickpickItem[][] = [];
    for (let i = 0; i < filteredItems.length; i += colCount) {
      result.push(filteredItems.slice(i, i + colCount));
    }
    return result;
  }, [filteredItems, colCount]);

  const highlightedValue =
    filterText.trim() && filteredItems.length > 0 ? filteredItems[0].value : null;

  const closePopup = useCallback(
    (reason: 'outside' | 'escape' | 'toggle' | 'tab', returnFocus = false) => {
      setIsOpen(false);
      setFilterText('');
      setTouchCustomText('');
      if (returnFocus && inputRef.current && !isCoarseTouchDevice()) {
        inputRef.current.focus();
      }
      onClose?.(reason);
    },
    [onClose]
  );

  // Focus input on mount when autoOpen is enabled on non-touch devices
  useEffect(() => {
    if (!autoOpen || disabled || isCoarseTouchDevice()) return;
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [autoOpen, disabled]);

  const handleSelect = useCallback(
    (option: QuickpickOption) => {
      onTimeChange(option);
      setIsOpen(false);
      setFilterText('');
      setTouchCustomText('');
      inputRef.current?.blur();
    },
    [onTimeChange]
  );

  const handleClear = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onTimeChange({ value: null, label: null });
    setFilterText('');
    setTouchCustomText('');
  };

  const calculatePopupPosition = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const viewportHeight = vv ? vv.height : window.innerHeight;
    const viewportWidth = vv ? vv.width : window.innerWidth;
    const vpOffsetTop = vv ? vv.offsetTop : 0;
    const vpOffsetLeft = vv ? vv.offsetLeft : 0;

    const estimatedPopupWidth =
      popupWidth === 'match-button'
        ? containerRect.width
        : popupWidth !== 'auto'
          ? parseInt(popupWidth, 10) || 268
          : 268;

    if (fixedPopup) {
      const margin = 12;
      const targetWidth = Math.min(estimatedPopupWidth, viewportWidth - margin * 2);
      const maxDesiredHeight = Math.min(284, viewportHeight - margin * 2);
      const spaceBelow = vpOffsetTop + viewportHeight - containerRect.bottom - margin;
      const spaceAbove = containerRect.top - vpOffsetTop - margin;

      const alignRight = containerRect.left + targetWidth > vpOffsetLeft + viewportWidth - margin;
      const rawLeft = alignRight ? containerRect.right - targetWidth : containerRect.left;
      const clampedLeft = Math.max(
        vpOffsetLeft + margin,
        Math.min(rawLeft, vpOffsetLeft + viewportWidth - targetWidth - margin)
      );

      let nextPos: PopupPosition;

      if (spaceBelow >= 170 || spaceBelow >= spaceAbove) {
        if (spaceBelow < 140) {
          const centeredTop = Math.max(
            vpOffsetTop + margin,
            vpOffsetTop + (viewportHeight - maxDesiredHeight) / 2
          );
          nextPos = {
            position: 'fixed',
            left: `${Math.round(clampedLeft)}px`,
            right: 'auto',
            top: `${Math.round(centeredTop)}px`,
            bottom: 'auto',
            width: `${Math.round(targetWidth)}px`,
            maxHeight: `${Math.round(maxDesiredHeight)}px`,
          };
        } else {
          const avail = Math.max(140, Math.min(maxDesiredHeight, spaceBelow));
          nextPos = {
            position: 'fixed',
            left: `${Math.round(clampedLeft)}px`,
            right: 'auto',
            top: `${Math.round(containerRect.bottom + 4)}px`,
            bottom: 'auto',
            width: `${Math.round(targetWidth)}px`,
            maxHeight: `${Math.round(avail)}px`,
          };
        }
      } else {
        const avail = Math.max(140, Math.min(maxDesiredHeight, spaceAbove));
        const measuredHeight = popupRef.current
          ? Math.min(avail, popupRef.current.scrollHeight || avail)
          : avail;
        const topAbove = Math.max(vpOffsetTop + margin, containerRect.top - 4 - measuredHeight);
        nextPos = {
          position: 'fixed',
          left: `${Math.round(clampedLeft)}px`,
          right: 'auto',
          top: `${Math.round(topAbove)}px`,
          bottom: 'auto',
          width: `${Math.round(targetWidth)}px`,
          maxHeight: `${Math.round(avail)}px`,
        };
      }

      setPopupPosition((prev) => (positionsEqual(prev, nextPos) ? prev : nextPos));
      return;
    }

    const pos = getDefaultPosition();
    const spaceBelow = viewportHeight - containerRect.bottom;
    const spaceAbove = containerRect.top;
    if (spaceBelow < 270 && spaceAbove > 270) {
      pos.top = 'auto';
      pos.bottom = 'calc(100% + 4px)';
    }
    if (popupWidth !== 'match-button' && containerRect.left + estimatedPopupWidth > viewportWidth) {
      pos.left = 'auto';
      pos.right = '0';
    }
    setPopupPosition((prev) => (positionsEqual(prev, pos) ? prev : pos));
  }, [fixedPopup, getDefaultPosition, popupWidth]);

  // Compute position before paint whenever popup opens
  useLayoutEffect(() => {
    if (isOpen) {
      calculatePopupPosition();
    }
  }, [isOpen, calculatePopupPosition]);

  // Center selected cell in scroll area when opened
  useEffect(() => {
    if (!isOpen) return;
    const id = window.requestAnimationFrame(() => {
      const popup = popupRef.current;
      if (!popup) return;
      const gridBody = popup.querySelector<HTMLElement>('.grid-body');
      const selected = gridBody?.querySelector<HTMLElement>('.time-slot.selected');
      if (!gridBody || !selected) return;
      const selectedRect = selected.getBoundingClientRect();
      const gridRect = gridBody.getBoundingClientRect();
      gridBody.scrollTop +=
        selectedRect.top - gridRect.top - gridBody.clientHeight / 2 + selectedRect.height / 2;
    });
    return () => window.cancelAnimationFrame(id);
  }, [isOpen]);

  // Outside click / Escape listener — ONLY active while open
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (containerRef.current?.contains(target)) return;
      if (popupRef.current?.contains(target)) return;
      closePopup('outside', false);
    };

    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closePopup('escape', true);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen, closePopup]);

  // Reposition on viewport resize or ancestor scroll — ignores scrolls inside the popup itself
  useEffect(() => {
    if (!isOpen) return;

    const scheduleReposition = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        calculatePopupPosition();
      });
    };

    const handleScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (target && popupRef.current?.contains(target)) {
        return;
      }
      scheduleReposition();
    };

    window.addEventListener('resize', scheduleReposition);
    if (fixedPopup) {
      window.addEventListener('scroll', handleScroll, true);
      window.visualViewport?.addEventListener('resize', scheduleReposition);
      window.visualViewport?.addEventListener('scroll', scheduleReposition);
    }

    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      window.removeEventListener('resize', scheduleReposition);
      if (fixedPopup) {
        window.removeEventListener('scroll', handleScroll, true);
        window.visualViewport?.removeEventListener('resize', scheduleReposition);
        window.visualViewport?.removeEventListener('scroll', scheduleReposition);
      }
    };
  }, [isOpen, fixedPopup, calculatePopupPosition]);

  const handleTriggerClick = () => {
    if (disabled) return;
    if (isOpen) {
      closePopup('toggle', false);
    } else {
      setIsOpen(true);
      if (!isTouch) {
        window.requestAnimationFrame(() => inputRef.current?.focus());
      }
    }
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems.length > 0) {
        handleSelect(filteredItems[0]);
      } else if (customNumericValue !== null) {
        handleSelect({ value: customNumericValue, label: customNumericValue });
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closePopup('escape', false);
      inputRef.current?.blur();
    } else if (e.key === 'Tab') {
      closePopup('tab', false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      window.requestAnimationFrame(() => {
        const firstBtn = popupRef.current?.querySelector<HTMLButtonElement>('button.time-slot');
        firstBtn?.focus();
      });
    }
  };

  const handleGridKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const { key } = e;
    if (key === 'Tab') {
      // Allow natural Tab navigation and simply close the popup
      closePopup('tab', false);
      return;
    }
    if (key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closePopup('escape', true);
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) {
      return;
    }

    e.preventDefault();
    const gridBody = e.currentTarget.closest('.grid-body');
    if (!gridBody) return;
    const buttons = Array.from(gridBody.querySelectorAll<HTMLButtonElement>('button.time-slot'));
    const currentIdx = buttons.indexOf(e.currentTarget);
    if (currentIdx === -1) return;

    if (key === 'Home') {
      buttons[0]?.focus();
      return;
    }
    if (key === 'End') {
      buttons[buttons.length - 1]?.focus();
      return;
    }

    let nextIdx = currentIdx;
    if (key === 'ArrowRight') nextIdx = currentIdx + 1;
    else if (key === 'ArrowLeft') nextIdx = currentIdx - 1;
    else if (key === 'ArrowDown') nextIdx = currentIdx + colCount;
    else if (key === 'ArrowUp') nextIdx = currentIdx - colCount;

    if (nextIdx < 0) {
      inputRef.current?.focus();
      return;
    }
    if (nextIdx < buttons.length) {
      buttons[nextIdx].focus();
    }
  };

  const handleTouchCustomSubmit = () => {
    const trimmed = touchCustomText.trim();
    if (!/^\d{1,4}$/.test(trimmed)) return;
    const canonical = String(parseInt(trimmed, 10));
    handleSelect({ value: canonical, label: canonical });
  };

  const popupStyle: CSSProperties = {
    position: popupPosition.position,
    top: popupPosition.top,
    bottom: popupPosition.bottom,
    left: popupPosition.left,
    right: popupPosition.right,
    width: popupPosition.width || (width ? '100%' : undefined),
    maxHeight: popupPosition.maxHeight,
  };

  const popupNode = isOpen ? (
    <div
      id={popupId}
      ref={popupRef}
      className={`time-grid-popup ${fixedPopup ? 'qp-portaled' : ''} ${className}`}
      onClick={(e) => e.stopPropagation()}
      style={popupStyle}
    >
      <div
        className="popup-scroll-area"
        style={popupPosition.maxHeight ? { maxHeight: popupPosition.maxHeight } : undefined}
      >
        {filteredItems.length === 0 ? (
          customNumericValue !== null ? (
            <button
              type="button"
              className="qp-custom-action"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                handleSelect({ value: customNumericValue, label: customNumericValue })
              }
            >
              Use custom score: {customNumericValue}
            </button>
          ) : (
            <div className="qp-empty">No matches</div>
          )
        ) : (
          <>
            <div className="time-slot-grid">
              <div className="grid-body" role="listbox" data-col-count={colCount}>
                {rows.map((row, rowIndex) => (
                  <div
                    key={rowIndex}
                    className="time-row"
                    style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
                  >
                    {row.map((item) => {
                      const isSelected = selectedValue === item.value;
                      const isHighlighted = highlightedValue === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          className={`time-slot${isSelected ? ' selected' : ''}${isHighlighted ? ' first-match' : ''}`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSelect(item)}
                          onKeyDown={handleGridKeyDown}
                          tabIndex={-1}
                          aria-label={`Select ${item.label}`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {customNumericValue !== null && (
              <button
                type="button"
                className="qp-custom-action"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  handleSelect({ value: customNumericValue, label: customNumericValue })
                }
              >
                Use exact score: {customNumericValue}
              </button>
            )}
          </>
        )}

        {/* Touch-accessible custom numeric entry so mobile/tablet users can enter any value */}
        {allowCustomNumeric && isTouch && (
          <div className="qp-touch-custom">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={4}
              value={touchCustomText}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                setTouchCustomText(digits);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleTouchCustomSubmit();
                }
              }}
              placeholder="Custom #"
              aria-label="Custom numeric value"
              className="qp-touch-custom-input"
            />
            <button
              type="button"
              disabled={!/^\d{1,4}$/.test(touchCustomText.trim())}
              onClick={handleTouchCustomSubmit}
              className="qp-touch-custom-btn"
            >
              Set
            </button>
          </div>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div
      ref={containerRef}
      className={`appointment-time-selector ${disabled ? 'disabled' : ''} ${className}`}
      style={width ? { width } : undefined}
    >
      <div
        className={`time-selector-trigger ${isOpen ? 'active' : ''}`}
        onClick={handleTriggerClick}
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={isOpen ? popupId : undefined}
      >
        <div className="time-selector-field">
          {label && <span className="time-selector-label">{label}</span>}
          <input
            ref={inputRef}
            type="text"
            inputMode={inputMode}
            readOnly={isTouch}
            disabled={disabled}
            className="time-selector-input"
            value={inputFocused && !isTouch ? filterText : selectedLabel}
            placeholder={(inputFocused && selectedLabel) || placeholder || 'Select'}
            onClick={(e) => {
              if (!isTouch) {
                e.stopPropagation();
                if (!isOpen && !disabled) setIsOpen(true);
              }
            }}
            onChange={(e) => {
              if (isTouch) return;
              setFilterText(e.target.value);
              if (!isOpen) setIsOpen(true);
            }}
            onFocus={() => {
              if (isTouch) return;
              setInputFocused(true);
              if (!isOpen && !disabled) setIsOpen(true);
            }}
            onBlur={() => {
              setInputFocused(false);
            }}
            onKeyDown={!isTouch ? handleInputKeyDown : undefined}
          />
        </div>
        {hasValue && !inputFocused && !disabled && (
          <button
            type="button"
            className="clear-btn"
            aria-label="Clear value"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
          >
            ×
          </button>
        )}
        <span className="dropdown-arrow" aria-hidden="true">
          &#9660;
        </span>
      </div>

      {popupNode &&
        (fixedPopup && typeof document !== 'undefined'
          ? createPortal(popupNode, document.body)
          : popupNode)}
    </div>
  );
}
