import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { JourneyEditor } from "../JourneyEditor";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("não oferece salvar dados da jornada anterior após trocar o módulo", async () => {
  let finishSecond: (response: Response) => void = () => {};
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      url.endsWith("/one")
        ? Promise.resolve(
            new Response(
              JSON.stringify({
                steps: [
                  {
                    key: "learn",
                    title: "Jornada um",
                    description: "A",
                    coords: [0, 0],
                  },
                ],
              }),
            ),
          )
        : new Promise<Response>((resolve) => {
            finishSecond = resolve;
          }),
    ),
  );
  const view = render(
    <JourneyEditor key="one" moduleId="one" exercises={[]} />,
  );
  await waitFor(() =>
    expect(screen.getByDisplayValue("Jornada um")).toBeTruthy(),
  );
  view.rerender(<JourneyEditor key="two" moduleId="two" exercises={[]} />);
  expect(screen.queryByDisplayValue("Jornada um")).toBeNull();
  expect(screen.queryByText("Salvar jornada")).toBeNull();
  finishSecond(
    new Response(JSON.stringify({ error: "Falhou" }), { status: 500 }),
  );
  await waitFor(() => expect(screen.getByText("Falhou")).toBeTruthy());
  expect(screen.queryByText("Salvar jornada")).toBeNull();
});
