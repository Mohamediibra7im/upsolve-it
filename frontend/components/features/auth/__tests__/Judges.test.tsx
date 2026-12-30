import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { User } from "@/types/User";
import { JudgeSettings } from "../Judges";

const post = jest.fn();
jest.mock("@/lib/apiClient", () => ({
  apiClient: { post: (...args: unknown[]) => post(...args) },
}));

let current: Partial<User>;
const setUser = jest.fn((next: User) => {
  current = next;
});
const generateVerificationCode = jest.fn(async () => ({
  success: true,
  data: { code: "ab12cd34", expiresAt: Date.now() + 600_000 },
}));
jest.mock("@/hooks/auth", () => ({
  useUser: () => ({ user: current, setUser, generateVerificationCode }),
}));

const both: Partial<User> = {
  username: "mona",
  codeforcesHandle: "mona_cf",
  isVerified: true,
  rating: 1342,
  links: { atcoder: "mona_ac" },
  atcoderVerified: true,
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });

beforeEach(() => {
  jest.clearAllMocks();
  current = both;
});

it("verifies a typed AtCoder handle with a code asked for only then", async () => {
  current = { ...both, atcoderVerified: false };
  const { rerender } = render(<JudgeSettings />);
  expect(screen.getByText("Not verified")).toBeInTheDocument();
  expect(generateVerificationCode).not.toHaveBeenCalled();

  fireEvent.click(button("Verify mona_ac"));
  expect(await screen.findByText("ab12cd34")).toBeInTheDocument();
  expect(screen.getByText("Affiliation")).toBeInTheDocument();

  post.mockResolvedValueOnce({ user: both });
  fireEvent.click(button("Verify AtCoder"));
  await waitFor(() => expect(setUser).toHaveBeenCalledWith(both));
  expect(post).toHaveBeenCalledWith(
    "/api/auth/verify-atcoder-profile",
    undefined,
  );
  rerender(<JudgeSettings />);
  expect(screen.getAllByText("Verified")).toHaveLength(2);
  expect(screen.queryByText("ab12cd34")).not.toBeInTheDocument();
});

it("changes a verified Codeforces handle with the password, and can cancel", async () => {
  const { rerender } = render(<JudgeSettings />);
  fireEvent.click(screen.getAllByRole("button", { name: "Change" })[0]);
  fireEvent.change(screen.getByLabelText("New Codeforces handle"), {
    target: { value: " mona_new " },
  });
  fireEvent.change(screen.getByLabelText("Your Upsolve It password"), {
    target: { value: "secret" },
  });
  const pending = { ...both, pendingCodeforces: "mona_new" };
  post.mockResolvedValueOnce({ user: pending });
  fireEvent.click(button("Continue"));
  await waitFor(() => expect(setUser).toHaveBeenCalledWith(pending));
  expect(post).toHaveBeenCalledWith("/api/auth/connect-codeforces", {
    handle: "mona_new",
    password: "secret",
  });

  rerender(<JudgeSettings />);
  expect(screen.getAllByText("Verified")).toHaveLength(2);
  expect(button("Verify mona_new")).toBeInTheDocument();
  post.mockResolvedValueOnce({ user: both });
  fireEvent.click(button("Cancel the change"));
  await waitFor(() =>
    expect(post).toHaveBeenLastCalledWith("/api/auth/cancel-handle-change", {
      judge: "codeforces",
    }),
  );
});

it("offers to remove a verified handle only while another is verified", () => {
  const { rerender } = render(<JudgeSettings />);
  expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(2);
  current = { ...both, codeforcesHandle: "", isVerified: false };
  rerender(<JudgeSettings />);
  expect(screen.getByText("Not connected")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
});

it("keeps the form open and says why when the server refuses", async () => {
  render(<JudgeSettings />);
  fireEvent.click(screen.getAllByRole("button", { name: "Change" })[1]);
  fireEvent.change(screen.getByLabelText("New AtCoder handle"), {
    target: { value: "nobody" },
  });
  expect(screen.queryByLabelText("Your Upsolve It password")).toBeNull();
  post.mockRejectedValueOnce(new Error("No AtCoder user has that handle."));
  fireEvent.click(button("Continue"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No AtCoder user has that handle.",
  );
  expect(screen.getByLabelText("New AtCoder handle")).toHaveValue("nobody");
});
