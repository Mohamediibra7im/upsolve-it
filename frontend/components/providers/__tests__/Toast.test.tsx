import "@testing-library/jest-dom";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider, useToast } from "../Toast";

function Say() {
  const { toast } = useToast();
  return (
    <button onClick={() => toast({ title: "Saved.", variant: "success" })}>
      say
    </button>
  );
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const wait = (ms: number) => act(() => jest.advanceTimersByTime(ms));

it("goes by itself, and stays while the pointer is on it", () => {
  render(
    <ToastProvider>
      <Say />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByText("say"));
  fireEvent.click(screen.getByText("say"));
  // the same message twice is one toast
  const toast = screen.getByRole("status");

  wait(3000);
  fireEvent.mouseEnter(toast);
  wait(60_000);
  expect(toast).toBeInTheDocument();

  fireEvent.mouseLeave(toast);
  wait(900);
  expect(toast).toBeInTheDocument();
  wait(200);
  // sliding away, then gone
  expect(toast).toHaveAttribute("data-leaving");
  wait(200);
  expect(toast).not.toBeInTheDocument();
});
