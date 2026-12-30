/** Holds every move of app/sections.css until its element is on screen, then
 *  plays what arrives together one after the other.
 *
 *  The root layout puts this in the page as text, so it runs before React does
 *  and touches only the animations, never an attribute React would compare. It
 *  must stay whole on its own: nothing imported, nothing from outside. */
export function sectionMotion() {
  if (!("IntersectionObserver" in window) || !document.getAnimations) return;
  const held = new Map<Element, Animation[]>();

  const seen = new IntersectionObserver(
    (entries) => {
      let wait = 0;
      for (const entry of entries) {
        const { target, isIntersecting, intersectionRatio } = entry;
        // a sixth of it is in view; what is taller than the window never gets
        // that far, so its edge is enough
        const tall = entry.boundingClientRect.height > innerHeight;
        if (!isIntersecting || (intersectionRatio < 0.15 && !tall)) continue;
        for (const move of held.get(target) ?? []) {
          move.effect?.updateTiming({ delay: Math.min(wait, 900) });
          move.play();
          wait += (move as CSSAnimation).animationName === "sec-row" ? 45 : 90;
        }
        held.delete(target);
        seen.unobserve(target);
      }
    },
    { threshold: [0, 0.15, 0.5] },
  );

  const hold = (moves: Animation[]) => {
    for (const move of moves) {
      const name = (move as CSSAnimation).animationName;
      if (!name?.startsWith("sec-")) continue;
      const { target } = move.effect as KeyframeEffect;
      // a bar has no size before it grows: watch what it lies in
      const box = /bar|column/.test(name) ? target?.parentElement : target;
      if (!box) continue;
      const others = held.get(box);
      if (others?.includes(move)) continue;
      // already on its way in front of the reader: let it finish
      if (
        Number(move.currentTime) > 200 &&
        box.getBoundingClientRect().top < innerHeight
      )
        continue;
      move.pause();
      move.currentTime = 0;
      held.set(box, [...(others ?? []), move]);
      seen.observe(box);
    }
  };

  hold(document.getAnimations());
  // the next page, a list that arrives later, a tab that opens
  new MutationObserver((records) => {
    for (const { addedNodes } of records)
      for (const node of addedNodes)
        if (node instanceof Element)
          hold(node.getAnimations({ subtree: true }));
  }).observe(document.body, { childList: true, subtree: true });
}
