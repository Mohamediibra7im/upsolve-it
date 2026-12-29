/** @jest-environment jsdom */
import { sectionMotion } from "@/lib/sectionMotion";

type Seen = (entries: Partial<IntersectionObserverEntry>[]) => void;

const move = (target: Element, animationName: string) => ({
  animationName,
  currentTime: 0 as number | null,
  effect: { target, updateTiming: jest.fn() },
  pause: jest.fn(),
  play: jest.fn(),
});

test("a move waits for its element, then plays in turn, a bar with its box", () => {
  let seen: Seen = () => {};
  const observe = jest.fn();
  window.IntersectionObserver = jest.fn((callback: Seen) => {
    seen = callback;
    return { observe, unobserve: jest.fn() };
  }) as unknown as typeof IntersectionObserver;
  document.body.innerHTML = "<h2></h2><p><i></i></p>";
  const [h2, p, i] = ["h2", "p", "i"].map((s) => document.querySelector(s)!);
  const [title, bar, other] = [
    move(h2, "sec-text"),
    move(i, "sec-bar"),
    move(h2, "u-burn"),
  ];
  document.getAnimations = () => [title, bar, other] as unknown as Animation[];

  sectionMotion();
  expect(title.pause).toHaveBeenCalled();
  expect(other.pause).not.toHaveBeenCalled();
  expect(observe.mock.calls.flat()).toEqual([h2, p]);

  const entry = (target: Element, isIntersecting: boolean) => ({
    target,
    isIntersecting,
    intersectionRatio: isIntersecting ? 1 : 0,
    boundingClientRect: { height: 20 } as DOMRectReadOnly,
  });
  seen([entry(h2, false), entry(p, false)]);
  expect(title.play).not.toHaveBeenCalled();
  seen([entry(h2, true), entry(p, true)]);
  expect(title.effect.updateTiming).toHaveBeenCalledWith({ delay: 0 });
  expect(bar.effect.updateTiming).toHaveBeenCalledWith({ delay: 90 });
  expect(bar.play).toHaveBeenCalled();
});
