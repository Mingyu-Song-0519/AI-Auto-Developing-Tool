'use client';

import { useEffect, useCallback, useRef } from 'react';

type KeyHandler = (event: KeyboardEvent) => void;

interface ShortcutConfig {
    key: string;
    ctrl?: boolean;
    alt?: boolean;
    shift?: boolean;
    meta?: boolean;
    handler: KeyHandler;
    preventDefault?: boolean;
    description?: string;
}

/**
 * Hook for registering keyboard shortcuts
 * @param shortcuts Array of shortcut configurations
 * @param enabled Enable/disable the hook
 */
export function useKeyboardShortcuts(shortcuts: ShortcutConfig[], enabled: boolean = true) {
    const handlersRef = useRef<ShortcutConfig[]>(shortcuts);
    handlersRef.current = shortcuts;

    const handleKeyDown = useCallback((event: KeyboardEvent) => {
        if (!enabled) return;

        // Ignore if user is typing in an input, textarea, or contenteditable
        const target = event.target as HTMLElement;
        if (
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.isContentEditable
        ) {
            // Allow Escape key even in inputs
            if (event.key !== 'Escape') return;
        }

        for (const shortcut of handlersRef.current) {
            const ctrlMatch = shortcut.ctrl ? (event.ctrlKey || event.metaKey) : !event.ctrlKey;
            const altMatch = shortcut.alt ? event.altKey : !event.altKey;
            const shiftMatch = shortcut.shift ? event.shiftKey : !event.shiftKey;
            const metaMatch = shortcut.meta ? event.metaKey : true; // meta is optional

            if (
                event.key.toLowerCase() === shortcut.key.toLowerCase() &&
                ctrlMatch &&
                altMatch &&
                shiftMatch
            ) {
                if (shortcut.preventDefault !== false) {
                    event.preventDefault();
                }
                shortcut.handler(event);
                return;
            }
        }
    }, [enabled]);

    useEffect(() => {
        if (!enabled) return;

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleKeyDown, enabled]);
}

/**
 * Common keyboard shortcuts helper
 */
export const Shortcuts = {
    /** Ctrl+S - Save */
    save: (handler: KeyHandler): ShortcutConfig => ({
        key: 's',
        ctrl: true,
        handler,
        description: 'Save',
    }),

    /** Escape - Cancel/Close */
    escape: (handler: KeyHandler): ShortcutConfig => ({
        key: 'Escape',
        handler,
        description: 'Cancel/Close',
    }),

    /** Ctrl+Enter - Submit */
    submit: (handler: KeyHandler): ShortcutConfig => ({
        key: 'Enter',
        ctrl: true,
        handler,
        description: 'Submit',
    }),

    /** Ctrl+/ - Toggle help */
    help: (handler: KeyHandler): ShortcutConfig => ({
        key: '/',
        ctrl: true,
        handler,
        description: 'Toggle help',
    }),

    /** Ctrl+K - Quick search */
    search: (handler: KeyHandler): ShortcutConfig => ({
        key: 'k',
        ctrl: true,
        handler,
        description: 'Quick search',
    }),

    /** Ctrl+N - New item */
    newItem: (handler: KeyHandler): ShortcutConfig => ({
        key: 'n',
        ctrl: true,
        handler,
        description: 'New item',
    }),
};
