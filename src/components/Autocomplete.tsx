'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { ALL_DIAGNOSES } from '@/types';

interface AutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  isShaking?: boolean;
  placeholder?: string;
}

export function Autocomplete({
  value,
  onChange,
  onSubmit,
  disabled = false,
  isShaking = false,
  placeholder = 'Enter your diagnosis...',
}: AutocompleteProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [highlightedIndex, setHighlightedIndex] = React.useState(-1);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);

  // Filter diagnoses based on input
  const filteredDiagnoses = React.useMemo(() => {
    if (!value.trim()) return [];
    const lowerValue = value.toLowerCase();
    return ALL_DIAGNOSES.filter((diagnosis) =>
      diagnosis.toLowerCase().includes(lowerValue)
    );
  }, [value]);

  // Check if input matches a valid diagnosis (case-insensitive)
  const isValidDiagnosis = React.useMemo(() => {
    const lowerValue = value.toLowerCase().trim();
    return ALL_DIAGNOSES.some((d) => d.toLowerCase() === lowerValue);
  }, [value]);

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || filteredDiagnoses.length === 0) {
      if (e.key === 'Enter' && isValidDiagnosis) {
        e.preventDefault();
        onSubmit();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev < filteredDiagnoses.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : prev));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0) {
          onChange(filteredDiagnoses[highlightedIndex]);
          setIsOpen(false);
          setHighlightedIndex(-1);
        } else if (isValidDiagnosis) {
          onSubmit();
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setHighlightedIndex(-1);
        break;
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    onChange(newValue);
    setIsOpen(newValue.trim().length > 0);
    setHighlightedIndex(-1);
  };

  const handleOptionClick = (diagnosis: string) => {
    onChange(diagnosis);
    setIsOpen(false);
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  };

  const handleBlur = () => {
    // Delay closing to allow click events on options
    setTimeout(() => {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }, 200);
  };

  const handleFocus = () => {
    if (value.trim().length > 0) {
      setIsOpen(true);
    }
  };

  // Scroll highlighted item into view
  React.useEffect(() => {
    if (highlightedIndex >= 0 && listRef.current) {
      const highlightedElement = listRef.current.children[
        highlightedIndex
      ] as HTMLElement;
      highlightedElement?.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex]);

  return (
    <div className="relative w-full">
      <Input
        ref={inputRef}
        type="text"
        value={value}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onBlur={handleBlur}
        disabled={disabled}
        placeholder={placeholder}
        aria-expanded={isOpen}
        aria-controls="diagnosis-listbox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-label="Diagnosis input"
        role="combobox"
        className={cn(
          'w-full transition-all duration-200',
          isShaking && 'animate-shake'
        )}
      />

      {isOpen && filteredDiagnoses.length > 0 && (
        <ul
          ref={listRef}
          id="diagnosis-listbox"
          role="listbox"
          className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg"
        >
          {filteredDiagnoses.map((diagnosis, index) => (
            <li
              key={diagnosis}
              role="option"
              aria-selected={highlightedIndex === index}
              className={cn(
                'cursor-pointer px-3 py-2 text-sm transition-colors',
                highlightedIndex === index
                  ? 'bg-blue-600 text-white'
                  : 'hover:bg-slate-100'
              )}
              onClick={() => handleOptionClick(diagnosis)}
              onMouseEnter={() => setHighlightedIndex(index)}
            >
              {diagnosis}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
