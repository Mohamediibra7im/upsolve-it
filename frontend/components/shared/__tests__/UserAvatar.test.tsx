import { render } from "@testing-library/react";
import UserAvatar from "../UserAvatar";

it("fills its frame with the picked avatar, so the frame decides the shape", () => {
  const { container } = render(<UserAvatar glyphAvatar="v1:midoriya" />);
  const svg = decodeURIComponent(container.querySelector("img")!.src);
  expect(svg).toContain('<rect width="100" height="100" rx="0"');
});
