import { fireEvent, render, screen } from "@testing-library/react";
import { Paged } from "../parts";

const list = (count: number) => (
  <Paged items={Array.from({ length: count }, (_, i) => `row ${i + 1}`)}>
    {(text) => <li key={text}>{text}</li>}
  </Paged>
);
const shown = () => screen.getAllByRole("listitem").map((li) => li.textContent);

it("shows a page at a time, and steps back when the list gets shorter", () => {
  const { rerender } = render(list(8));
  expect(shown()).toHaveLength(6);
  fireEvent.click(screen.getByLabelText("Next page"));
  expect(shown()).toEqual(["row 7", "row 8"]);
  expect(screen.getByLabelText<HTMLButtonElement>("Next page").disabled).toBe(
    true,
  );
  rerender(list(6));
  expect(shown()).toHaveLength(6);
  // one page needs no way to the next
  expect(screen.queryByLabelText("Next page")).toBeNull();
});
