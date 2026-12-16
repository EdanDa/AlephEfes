import assert from 'node:assert/strict';
import test from 'node:test';
import { appReducer, initialState } from '../src/state/appReducer.js';

test('selecting the active calculation mode preserves the existing analysis and selection', () => {
    for (const mode of ['aleph-zero', 'aleph-one']) {
        const analyzed = {
            ...initialState,
            mode,
            text: 'בראשית ברא אלהים',
            coreResults: { lines: [{ words: [{ word: 'בראשית' }] }] },
            pinnedWord: { word: 'בראשית' },
            selectedDR: 4,
            searchTerm: 'בראשית',
        };
        assert.equal(appReducer(analyzed, { type: 'SET_MODE', payload: mode }), analyzed);
    }
});

test('SET_PINNED_WORD toggles same word off', () => {
    const wordData = { word: 'אבג' };
    const afterPin = appReducer(initialState, { type: 'SET_PINNED_WORD', payload: wordData });
    assert.equal(afterPin.pinnedWord.word, 'אבג');

    const afterToggle = appReducer(afterPin, { type: 'SET_PINNED_WORD', payload: wordData });
    assert.equal(afterToggle.pinnedWord, null);
});

test('SET_VIEW clears transient state', () => {
    const dirty = {
        ...initialState,
        pinnedWord: { word: 'אבג' },
        hoveredWord: { word: 'דהו' },
        selectedDR: 7,
        selectedHotValue: 52,
        copiedId: 'abc',
        isValueTableOpen: true,
    };

    const next = appReducer(dirty, { type: 'SET_VIEW', payload: 'hot-words' });
    assert.equal(next.view, 'hot-words');
    assert.equal(next.pinnedWord, null);
    assert.equal(next.hoveredWord, null);
    assert.equal(next.selectedDR, null);
    assert.equal(next.selectedHotValue, null);
    assert.equal(next.copiedId, null);
    assert.equal(next.isValueTableOpen, true);
});


test('SET_TEXT keeps previous coreResults while new analysis is pending', () => {
    const withResults = {
        ...initialState,
        text: 'ישן',
        coreResults: { lines: [{ line: 1 }] },
    };

    const next = appReducer(withResults, { type: 'SET_TEXT', payload: 'חדש' });
    assert.equal(next.text, 'חדש');
    assert.deepEqual(next.coreResults, withResults.coreResults);
});


test('a corpus selection opens lines without bringing the previous list into the new view', () => {
    const previous = {
        ...initialState,
        text: 'אב\nגד',
        coreResults: { lines: [{ lineText: 'אב' }, { lineText: 'גד' }] },
        detailsView: 'words',
        expandedRows: { 1: true },
    };
    const load = { type: 'LOAD_CORPUS_SELECTION', payload: { text: 'בראשית ברא', selection: { scope: 'section' } } };
    const next = appReducer(previous, load);
    assert.equal(next.view, 'lines');
    assert.equal(next.detailsView, 'lines');
    assert.equal(next.coreResults, null);
    assert.deepEqual(next.expandedRows, {});

    // Reopening the same passage does not change the input or trigger a new job.
    const ready = appReducer(next, { type: 'SET_CORE_RESULTS', payload: { lines: [{ lineText: next.text }] } });
    assert.equal(appReducer(ready, load).coreResults, ready.coreResults);
});

test('SET_TEXT clears search term in clusters search bar', () => {
    const withSearch = {
        ...initialState,
        text: 'ישן',
        searchTerm: 'בראשית',
    };

    const next = appReducer(withSearch, { type: 'SET_TEXT', payload: 'חדש' });
    assert.equal(next.searchTerm, '');
});

test('SET_SEARCH_TERM normalizes numeric plus groups', () => {
    const next = appReducer(initialState, { type: 'SET_SEARCH_TERM', payload: '20+אש' });
    assert.equal(next.searchTerm, '20');
});


test('SET_TEXT clears hot-words drilldown selection state', () => {
    const withHotSelection = {
        ...initialState,
        text: 'ישן',
        selectedHotValue: 59,
        hotWordsList: [{ word: 'ישראל' }],
    };

    const next = appReducer(withHotSelection, { type: 'SET_TEXT', payload: 'חדש' });
    assert.equal(next.selectedHotValue, null);
    assert.deepEqual(next.hotWordsList, []);
});

test('SET_SELECTED_DR toggles on same value', () => {
    const once = appReducer(initialState, { type: 'SET_SELECTED_DR', payload: 5 });
    assert.equal(once.selectedDR, 5);

    const twice = appReducer(once, { type: 'SET_SELECTED_DR', payload: 5 });
    assert.equal(twice.selectedDR, null);
});


test('SET_TEXT_SIZE updates text size preference', () => {
    const next = appReducer(initialState, { type: 'SET_TEXT_SIZE', payload: 'lg' });
    assert.equal(next.textSize, 'lg');
});

test('TOGGLE_FILTER flips only selected filter key', () => {
    const next = appReducer(initialState, { type: 'TOGGLE_FILTER', payload: 'Prime' });
    assert.equal(next.filters.Prime, true);
    assert.equal(next.filters.U, true);
    assert.equal(next.filters.T, true);
    assert.equal(next.filters.H, true);
});

test('TOGGLE_ALL_ROWS expands then collapses', () => {
    const stateWithRows = {
        ...initialState,
        coreResults: { lines: [{}, {}, {}] },
        expandedRows: {},
    };

    const expanded = appReducer(stateWithRows, { type: 'TOGGLE_ALL_ROWS' });
    assert.deepEqual(expanded.expandedRows, { 0: true, 1: true, 2: true });

    const collapsed = appReducer(expanded, { type: 'TOGGLE_ALL_ROWS' });
    assert.deepEqual(collapsed.expandedRows, {});
});
