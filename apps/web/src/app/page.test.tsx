import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import HomePage from "./page";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("local workspace", () => {
  it("renders the local study workspace without a cloud account", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [],
      }),
    );

    render(<HomePage />);

    expect(screen.getByRole("heading", { name: "Local study workspace" })).toBeTruthy();
    expect(await screen.findByText("Everything is stored on this computer.")).toBeTruthy();
  });
});
