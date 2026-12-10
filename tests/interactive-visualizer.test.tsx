import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { InteractiveVisualizer } from "@/components/visualizations/InteractiveVisualizer";
import { TOPICS } from "@/data/problems";
import { getVisualization, getVisualizationsForTopic } from "@/lib/visualizations/registry";

afterEach(cleanup);

describe("InteractiveVisualizer", () => {
  it("provides a playable lesson for every catalog topic", () => {
    for (const topic of TOPICS) {
      expect(getVisualizationsForTopic(topic.slug).length, topic.name).toBeGreaterThan(0);
    }
  });

  it("keeps the Binary Search comparison count and pseudocode in sync with keyboard navigation", () => {
    const definition = getVisualization("binary-search")!;
    render(<InteractiveVisualizer definition={definition} initialStep={2} />);
    const region = screen.getByRole("region", { name: "Binary Search player" });
    expect(screen.getByText("Compare the midpoint", { selector: "h3" })).toBeDefined();
    expect(screen.getByText("Comparisons").nextElementSibling?.textContent).toBe("1");
    fireEvent.keyDown(region, { key: "ArrowRight" });
    expect(screen.getByText("Discard the left half", { selector: "h3" })).toBeDefined();
    expect(
      screen
        .getByText("if array[mid] < target: left = mid + 1")
        .parentElement?.getAttribute("aria-current"),
    ).toBe("step");
  });

  it("applies Binary Search examples, resets playback, and keeps the selected input editable", () => {
    const definition = getVisualization("binary-search");
    if (definition?.kind !== "search") throw new Error("Missing Binary Search lesson");
    expect(definition.examples?.map(({ label }) => label)).toEqual([
      "Absent target — see the range close",
      "Duplicates — find one matching index",
    ]);

    const absent = definition.examples?.[0];
    if (!absent) throw new Error("Missing absent-target example");
    const absentInput = definition.parseInput(absent.input);
    expect(absentInput.ok).toBe(true);
    if (!absentInput.ok) throw new Error(absentInput.error);
    expect(definition.generateSteps(absentInput.input).at(-1)?.search?.found).toBe(false);

    render(<InteractiveVisualizer definition={definition} />);
    const timeline = screen.getByRole<HTMLInputElement>("slider", { name: "Step timeline" });
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    fireEvent.click(screen.getByRole("button", { name: absent.label }));
    expect(timeline.value).toBe("0");
    expect(screen.getByText("Target").nextElementSibling?.textContent).toBe("5");

    const textArea = screen.getByRole<HTMLTextAreaElement>("textbox");
    expect(textArea.value).toBe(absent.input);
    fireEvent.change(textArea, { target: { value: "4 | -2, 0, 4, 4, 9" } });
    expect(textArea.value).toBe("4 | -2, 0, 4, 4, 9");

    const duplicates = definition.examples?.[1];
    if (!duplicates) throw new Error("Missing duplicate-values example");
    const duplicateInput = definition.parseInput(duplicates.input);
    expect(duplicateInput.ok).toBe(true);
    if (!duplicateInput.ok) throw new Error(duplicateInput.error);
    expect(definition.generateSteps(duplicateInput.input).at(-1)?.search?.found).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    fireEvent.click(screen.getByRole("button", { name: duplicates.label }));
    expect(timeline.value).toBe("0");
    expect(screen.getByRole("img", { name: /Array: -2, 0, 4, 4, 9/ })).toBeDefined();
  });

  it("applies the all-negative Maximum Subarray example and shows the editable input", () => {
    const definition = getVisualization("maximum-subarray");
    if (definition?.kind !== "trace") throw new Error("Missing Maximum Subarray lesson");
    const example = definition.examples?.[0];
    expect(example?.label).toBe("All negative — the largest value still wins");
    if (!example) throw new Error("Missing all-negative example");

    const parsed = definition.parseInput(example.input);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error(parsed.error);
    expect(definition.generateSteps(parsed.input).at(-1)?.facts).toContainEqual({
      label: "Best sum",
      value: -2,
    });

    render(<InteractiveVisualizer definition={definition} />);
    const timeline = screen.getByRole<HTMLInputElement>("slider", { name: "Step timeline" });
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    fireEvent.click(screen.getByRole("button", { name: example.label }));
    expect(timeline.value).toBe("0");
    expect(screen.getByRole<HTMLTextAreaElement>("textbox").value).toBe(example.input);
  });

  it("derives the Fenwick result from custom input and rejects an oversized prefix", () => {
    const definition = getVisualization("fenwick-prefix-query");
    if (definition?.kind !== "trace") throw new Error("Missing Fenwick lesson");
    expect(definition.parseInput("1, 4, 2 | 4").ok).toBe(false);
    const parsed = definition.parseInput("1, 4, 2 | 2");
    if (!parsed.ok) throw new Error(parsed.error);
    expect(definition.generateSteps(parsed.input).at(-1)?.facts).toEqual([
      { label: "Prefix sum", value: 5 },
    ]);
  });

  it("seeks, restarts playback, and resets when applying an equally long trace", () => {
    const definition = getVisualization("selection-sort");
    if (!definition) throw new Error("Missing selection sort");
    render(<InteractiveVisualizer definition={definition} />);

    const timeline = screen.getByRole<HTMLInputElement>("slider", { name: "Step timeline" });
    const length = timeline.max;
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(timeline.value).toBe("1");

    fireEvent.click(screen.getByRole("button", { name: "Custom input" }));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "90, 12, 41, -15, 32, 81, 22" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply input" }));
    expect(timeline.max).toBe(length);
    expect(timeline.value).toBe("0");
    expect(screen.getByRole("img", { name: /Array: 90, 12, 41, -15/ })).toBeDefined();

    fireEvent.change(timeline, { target: { value: timeline.max } });
    expect(screen.getByRole("status").textContent).toContain("Array sorted.");
    fireEvent.click(screen.getByRole("button", { name: "Replay execution" }));
    expect(timeline.value).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: "Pause execution" }));
    expect(screen.getByRole("button", { name: "Play execution" })).toBeDefined();
  });
});
