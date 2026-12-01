import { useLayoutEffect } from 'react';

// Place small fixed popups next to their trigger, clear of the navigation dock.
export function useAnchoredPopup(open, anchor, panel, setOpen) {
    useLayoutEffect(() => {
        if (!open) return;
        const trigger = anchor.current;
        const popup = panel.current;
        const nav = document.querySelector('.app-view-nav');
        const dock = nav?.querySelector('.app-view-tabs');
        const gap = 6;
        function place() {
            const rect = trigger.getBoundingClientRect();
            if (rect.bottom <= 0 || rect.top >= innerHeight) {
                setOpen(false);
                return;
            }
            const { width, height } = popup.getBoundingClientRect();
            const left = Math.max(gap, Math.min(rect.left + (rect.width - width) / 2, document.documentElement.clientWidth - width - gap));
            let topEdge = gap, bottomEdge = innerHeight - gap;
            const bar = dock?.getBoundingClientRect();
            if (bar && left < bar.right && left + width > bar.left) {
                if (getComputedStyle(nav).position === 'fixed') bottomEdge = Math.min(bottomEdge, bar.top - gap);
                else if (bar.top < rect.bottom) topEdge = Math.max(topEdge, bar.bottom + gap);
            }
            const roomBelow = bottomEdge - rect.bottom - gap;
            const roomAbove = rect.top - topEdge - gap;
            const useBelow = roomBelow >= height || (roomAbove < height && roomBelow >= roomAbove);
            const top = useBelow ? rect.bottom + gap : rect.top - gap - height;
            popup.style.left = left + 'px';
            popup.style.top = Math.max(topEdge, Math.min(top, bottomEdge - height)) + 'px';
        }
        place();
        const observer = new ResizeObserver(place);
        observer.observe(trigger);
        observer.observe(popup);
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', place);
            window.removeEventListener('scroll', place, true);
        };
    }, [open, anchor, panel, setOpen]);
}
