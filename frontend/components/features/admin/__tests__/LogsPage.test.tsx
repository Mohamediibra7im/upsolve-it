import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import LogsPage from "../LogsPage";

const patch = jest.fn().mockResolvedValue({});
jest.mock("@/lib/apiClient", () => ({
  apiClient: { patch: (...args: unknown[]) => patch(...args) },
  apiFetcher: jest.fn(),
}));
jest.mock("@/components/providers/Toast", () => ({
  useToast: () => ({ toast: jest.fn() }),
}));
jest.mock("../AdminFrame", () => ({ AdminHead: () => null }));
jest.mock("swr", () => ({
  __esModule: true,
  default: (key: string) => ({
    data: key.endsWith("logs/keep")
      ? {
          days: 365,
          options: [
            { days: 30, older: 1200 },
            { days: 180, older: 0 },
            { days: 365, older: 0 },
          ],
        }
      : { logs: [], total: 0 },
    mutate: jest.fn(),
  }),
}));
// a plain list of buttons in place of the popup
jest.mock("@/components/ui/select", () => {
  let choose: (value: string) => void;
  const Through = ({ children }: { children?: ReactNode }) => <>{children}</>;
  return {
    Select: ({
      onValueChange,
      children,
    }: {
      onValueChange: (value: string) => void;
      children: ReactNode;
    }) => {
      const Provide = () => <>{children}</>;
      choose = onValueChange;
      return <Provide />;
    },
    SelectTrigger: Through,
    SelectValue: () => null,
    SelectContent: Through,
    SelectItem: ({
      value,
      children,
    }: {
      value: string;
      children: ReactNode;
    }) => {
      const mine = choose;
      return (
        <button type="button" onClick={() => mine(value)}>
          {children}
        </button>
      );
    },
  };
});

it("says how many events a shorter time deletes before it does", async () => {
  render(<LogsPage />);
  fireEvent.click(screen.getByText("30 days"));
  screen.getByText("Delete logs after 30 days?");
  screen.getByText(/1,200 events are older than that/);
  expect(patch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Delete 1,200 events"));
  expect(patch).toHaveBeenCalledWith("/api/admin/logs/keep", { days: 30 });
});

it("deletes nothing when nothing is that old", () => {
  render(<LogsPage />);
  fireEvent.click(screen.getByText("6 months"));
  screen.getByText(/nothing is deleted now/);
  screen.getByText("Change the time");
});
