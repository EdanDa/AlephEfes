(() => {
    const root = document.documentElement;
    document.addEventListener('pointerdown', () => root.setAttribute('data-pointer-reading', ''), true);
    document.addEventListener('keydown', () => root.removeAttribute('data-pointer-reading'), true);

    if (document.currentScript.hasAttribute('data-apply-size')) {
        const scale = Number(new URLSearchParams(location.search).get('scale'));
        if (scale >= 1 && scale <= 1.75) root.style.setProperty('--reading-font', scale + 'rem');
    }
})();
