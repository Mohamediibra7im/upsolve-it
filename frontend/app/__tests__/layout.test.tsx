import React from "react";
import { render } from "@testing-library/react";

jest.mock("next/font/google", () => ({
  Barlow_Condensed: () => ({ variable: "--ff-display" }),
  Barlow: () => ({ variable: "--ff-sans" }),
  JetBrains_Mono: () => ({ variable: "--ff-mono" }),
}));

jest.mock("next/script", () => ({
  __esModule: true,
  default: ({ src }: { src?: string }) => (
    <div data-testid="analytics-script" data-src={src} />
  ),
}));

jest.mock("@/components/providers/AuthGuard", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock("@/components/providers/Toast", () => ({
  ToastProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  useToast: () => ({ toast: jest.fn() }),
}));

jest.mock("@/components/shared/PageTransition", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock("@/components/shared/ErrorBoundary", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import RootLayout from "../layout";

describe("RootLayout analytics script", () => {
  it("omits Cloudflare analytics script outside production", () => {
    const { queryByTestId } = render(
      <RootLayout>
        <main>content</main>
      </RootLayout>,
    );
    expect(queryByTestId("analytics-script")).toBeNull();
  });
});
