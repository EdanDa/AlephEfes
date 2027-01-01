import { forwardRef, useState } from 'react';
import { hebrewKey } from '../core/hebrewInput.js';
import { normalizeFieldInput } from '../core/searchInput.js';

// Short controlled fields share editing behaviour. The large document editor
// uses the same layout but keeps its own draft and deferred commit.
export default forwardRef(function HebrewInput({ kind, value, onValueChange, onKeyDown, ...props }, ref) {
    const [composition, setComposition] = useState(null);
    const numeric = kind === 'number';

    function update(input, raw, caret, pasted = false) {
        const next = normalizeFieldInput(kind, raw, pasted);
        if (input.value !== next) {
            input.value = next;
            const position = normalizeFieldInput(kind, raw.slice(0, caret), pasted).length;
            input.setSelectionRange(position, position);
        }
        if (next !== value) onValueChange(next);
    }

    function insert(input, text) {
        const prefix = input.value.slice(0, input.selectionStart);
        const suffix = input.value.slice(input.selectionEnd);
        // An insertion at the start must not change the kind of an existing target.
        if ((kind === 'wordOrNumber' || kind === 'wordOrValue') && (prefix || suffix)) {
            const isWord = /^[א-ת]/.test(prefix || suffix);
            text = normalizeFieldInput(isWord ? 'word' : 'number', text, true);
        }
        if (!text) return;
        update(input, prefix + text + suffix, prefix.length + text.length, true);
    }

    function handleKey(event) {
        onKeyDown?.(event);
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
            event.nativeEvent.isComposing || composition !== null || event.key.length !== 1) return;
        const { key, currentTarget: input } = event;
        if (numeric) {
            if (!/^\d$/.test(key)) event.preventDefault();
            return;
        }
        if (kind === 'phrase' && /^[ ־–—-]$/.test(key)) return;
        if (kind === 'tanakh' && /^[0-9 ־–—−+<>=≤≥-]$/.test(key)) return;
        if (kind === 'groups' && /^[0-9 +−-]$/.test(key)) return;
        const letter = hebrewKey(event);
        const target = kind === 'wordOrNumber' || kind === 'wordOrValue';
        const digit = target && /^\d$/.test(key);
        const minus = kind === 'wordOrValue' && /^[-−]$/.test(key);
        const remaining = input.value.slice(0, input.selectionStart) + input.value.slice(input.selectionEnd);
        if (target && remaining && (/^[א-ת]/.test(remaining) !== Boolean(letter))) {
            event.preventDefault();
            return;
        }
        if (digit || minus || letter === key) return;
        event.preventDefault();
        if (letter) insert(input, letter);
    }

    return <input autoComplete="off" spellCheck={false} dir={numeric ? 'ltr' : 'rtl'}
        inputMode={numeric ? 'numeric' : undefined} {...props} ref={ref}
        value={composition ?? value} onKeyDown={handleKey}
        onCompositionStart={event => setComposition(event.currentTarget.value)}
        onCompositionEnd={({ currentTarget: input }) => {
            setComposition(null);
            update(input, input.value, input.selectionStart);
        }}
        onChange={({ currentTarget: input, nativeEvent }) => {
            if (nativeEvent.isComposing) setComposition(input.value);
            else update(input, input.value, input.selectionStart, nativeEvent.inputType === 'insertFromDrop');
        }}
        onPaste={event => {
            event.preventDefault();
            insert(event.currentTarget, event.clipboardData.getData('text/plain'));
        }} />;
});
