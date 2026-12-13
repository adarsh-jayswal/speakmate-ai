import React, { useEffect, useId, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';

export default function LanguageSwitcher({ variant = 'sidebar' }) {
  const { language, flag, short, languages, switchLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const listboxId = useId();

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!open || focusedIndex < 0) return;
    const targetOption = optionRefs.current[focusedIndex];
    if (targetOption && typeof targetOption.focus === 'function') {
      targetOption.focus();
    }
  }, [open, focusedIndex]);

  const openMenuAtIndex = (index) => {
    setOpen(true);
    setFocusedIndex(index);
  };

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    setFocusedIndex(-1);
    if (restoreFocus) {
      // Defer focus restoration past current keyup/click cycle so trigger does not immediately re-toggle
      requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  };

  const handleSelect = (langName) => {
    switchLanguage(langName);
    closeMenu(true);
  };

  const activeIndex = Math.max(
    0,
    languages.findIndex((item) => item.name === language)
  );

  const handleTriggerKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      if (!open) {
        e.preventDefault();
        openMenuAtIndex(activeIndex);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openMenuAtIndex(languages.length - 1);
      }
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      closeMenu(true);
    }
  };

  const handleListboxKeyDown = (e) => {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeMenu(true);
      return;
    }
    if (e.key === 'Tab') {
      closeMenu(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIndex((prev) => (prev + 1) % languages.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIndex((prev) => (prev <= 0 ? languages.length - 1 : prev - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setFocusedIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setFocusedIndex(languages.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      const idx = focusedIndex >= 0 ? focusedIndex : activeIndex;
      const chosen = languages[idx];
      if (chosen) {
        handleSelect(chosen.name);
      }
    }
  };

  const renderOptions = (itemClassName, showCheck = false) => (
    <div
      id={variant === 'sidebar' ? 'sidebar-lang-menu' : listboxId}
      role="listbox"
      aria-label="Choose target language"
      aria-activedescendant={
        open && focusedIndex >= 0 && languages[focusedIndex]
          ? `${listboxId}-opt-${languages[focusedIndex].name}`
          : undefined
      }
      onKeyDown={handleListboxKeyDown}
      className={
        variant === 'mobile'
          ? 'absolute right-0 top-12 z-40 w-44 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant shadow-md p-1 flex flex-col gap-0.5'
          : variant === 'header'
          ? 'absolute right-0 mt-1 z-40 w-44 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant shadow-md p-1 flex flex-col gap-0.5'
          : 'absolute left-0 right-0 mt-1 z-40 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant shadow-md p-1 flex flex-col gap-0.5'
      }
    >
      {languages.map((item, idx) => {
        const active = item.name === language;
        return (
          <button
            key={item.name}
            id={`${listboxId}-opt-${item.name}`}
            ref={(el) => {
              optionRefs.current[idx] = el;
            }}
            type="button"
            role="option"
            aria-selected={active}
            tabIndex={focusedIndex === idx ? 0 : -1}
            onClick={() => handleSelect(item.name)}
            className={`${itemClassName} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
              active
                ? 'active-lang bg-primary-soft text-light-primary'
                : 'text-light-on-surface hover:bg-light-surface-container'
            }`}
          >
            <span>
              {item.flag} {item.name}
            </span>
            {showCheck && active && (
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                check
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  if (variant === 'mobile') {
    return (
      <div className="relative" ref={containerRef}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => (open ? closeMenu(false) : openMenuAtIndex(activeIndex))}
          onKeyDown={handleTriggerKeyDown}
          aria-label={`Switch active language (${language})`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-primary-soft text-light-primary font-label text-label-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          <span className="lang-flag">{flag}</span>
          <span className="lang-short">{short}</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            expand_more
          </span>
        </button>
        {open && renderOptions('text-left px-3 py-2 rounded-md font-label text-label-sm flex items-center justify-between', false)}
      </div>
    );
  }

  if (variant === 'header') {
    return (
      <div className="relative" ref={containerRef}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => (open ? closeMenu(false) : openMenuAtIndex(activeIndex))}
          onKeyDown={handleTriggerKeyDown}
          aria-label={`Switch active language (${language})`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-light-primary font-label text-label-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          <span className="lang-flag">{flag}</span>
          <span className="lang-name">{language}</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            expand_more
          </span>
        </button>
        {open && renderOptions('text-left px-3 py-2 rounded-md font-label text-label-sm flex items-center justify-between', false)}
      </div>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        id="sidebar-lang-btn"
        ref={triggerRef}
        type="button"
        onClick={() => (open ? closeMenu(false) : openMenuAtIndex(activeIndex))}
        onKeyDown={handleTriggerKeyDown}
        aria-label={`Switch active language (${language})`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="sidebar-lang-menu"
        className="w-full flex items-center justify-between gap-gutter-sm px-3 py-2.5 rounded-lg bg-primary-soft/60 border border-light-outline-variant/60 text-light-on-surface hover:border-light-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
      >
        <span className="flex items-center gap-gutter-xs font-label text-label-lg">
          <span className="lang-flag">{flag}</span>
          <span className="lang-name">{language}</span>
        </span>
        <span
          className="material-symbols-outlined text-[18px] text-light-on-surface-variant"
          aria-hidden="true"
        >
          expand_more
        </span>
      </button>
      {open &&
        renderOptions(
          'lang-option flex items-center justify-between px-3 py-2 rounded-md font-label text-label-sm',
          true
        )}
    </div>
  );
}
