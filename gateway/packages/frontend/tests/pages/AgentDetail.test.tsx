import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@solidjs/testing-library";

let mockPathname = "/harnesses/my-agent";

vi.mock("@solidjs/router", () => ({
  useLocation: () => ({ pathname: mockPathname }),
  A: (props: any) => <a href={props.href}>{props.children}</a>,
}));

vi.mock("@solidjs/meta", () => ({
  Title: (props: any) => <title>{props.children}</title>,
}));

vi.mock("../../src/services/primary-harness.js", () => ({
  HARNESS_LABEL: "Private Mo",
  harnessPath: (sub: string) => `/harnesses/my-agent${sub}`,
}));

vi.mock("../../src/components/NotificationBell.jsx", () => ({ default: () => null }));
vi.mock("../../src/components/UserMenu.jsx", () => ({ default: () => null }));
vi.mock("../../src/components/SidebarStatus.jsx", () => ({ default: () => null }));

import AgentDetail, { sectionLabel } from "../../src/pages/AgentDetail";

describe("sectionLabel", () => {
  it.each([
    ["/harnesses/my-agent", "Overview"],
    ["/harnesses/my-agent/", "Overview"],
    ["/harnesses/my-agent/overview", "Overview"],
    ["/harnesses/my-agent/routing", "Routing"],
    ["/harnesses/my-agent/workflow", "Workflow"],
    ["/harnesses/my-agent/providers", "Providers"],
    ["/harnesses/my-agent/settings/advanced", "Settings"],
    ["/harnesses/my-agent/model-prices", "Overview"],
    ["/somewhere-else", "Overview"],
  ])("%s → %s", (path, label) => {
    expect(sectionLabel(path)).toBe(label);
  });
});

describe("AgentDetail", () => {
  beforeEach(() => {
    mockPathname = "/harnesses/my-agent";
  });

  it("titles the page with the section and the product", () => {
    mockPathname = "/harnesses/my-agent/workflow";
    const { container } = render(() => <AgentDetail>{null}</AgentDetail>);
    expect(container.querySelector("title")?.textContent).toBe("Workflow | Private Mo");
    expect(container.querySelector("h1.page-title")?.textContent).toBe("Workflow");
  });

  it("shows Overview at the harness root", () => {
    const { container } = render(() => <AgentDetail>{null}</AgentDetail>);
    expect(container.querySelector("h1")?.textContent).toBe("Overview");
  });

  it("has no back link, breadcrumb or tab bar", () => {
    const { container } = render(() => <AgentDetail>{null}</AgentDetail>);
    expect(container.querySelector('a[href="/harnesses"]')).toBeNull();
    expect(container.querySelector('[role="tablist"]')).toBeNull();
  });

  it("renders the section below the title", () => {
    const { getByText } = render(() => (
      <AgentDetail>
        <p>section body</p>
      </AgentDetail>
    ));
    expect(getByText("section body")).toBeTruthy();
  });
});
