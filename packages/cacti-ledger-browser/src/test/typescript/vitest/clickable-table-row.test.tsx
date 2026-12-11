/**
 * Tests for the shared `ClickableTableRow` + `RowAction`: the row is a mouse
 * target, while keyboard and screen reader users get a named link or button
 * inside it (a focusable `<tr>` is announced as just a row).
 */
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import {
  ClickableTableRow,
  RowAction,
} from "../../../main/typescript/components/ui/UITableListing/ClickableTableRow";

function Location() {
  return <p>at {useLocation().pathname}</p>;
}

function renderRow(action: React.ReactNode, onRowClick?: () => void) {
  return render(
    <MemoryRouter>
      <Location />
      <Table>
        <TableBody>
          <ClickableTableRow onClick={onRowClick}>
            <TableCell>{action}</TableCell>
            <TableCell>other cell</TableCell>
          </ClickableTableRow>
        </TableBody>
      </Table>
    </MemoryRouter>,
  );
}

describe("ClickableTableRow", () => {
  it("runs its action on a click anywhere in the row", async () => {
    const onClick = vi.fn();
    renderRow("plain", onClick);
    await userEvent.click(screen.getByText("other cell"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is not a tab stop itself", () => {
    renderRow("plain", vi.fn());
    expect(screen.getByText("plain").closest("tr")).not.toHaveAttribute(
      "tabindex",
    );
  });
});

describe("RowAction", () => {
  it("is a button that Enter and Space activate", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    renderRow(
      <RowAction onClick={onAction} aria-label="Inspect message 1">
        message
      </RowAction>,
      vi.fn(),
    );
    await user.tab();
    expect(
      screen.getByRole("button", { name: "Inspect message 1" }),
    ).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onAction).toHaveBeenCalledTimes(2);
  });

  it("is a link when the row leads to a page", async () => {
    const user = userEvent.setup();
    renderRow(<RowAction to="/session/alpha">alpha</RowAction>, vi.fn());
    const link = screen.getByRole("link", { name: "alpha" });
    expect(link).toHaveAttribute("href", "/session/alpha");
    await user.tab();
    await user.keyboard("{Enter}");
    expect(screen.getByText("at /session/alpha")).toBeInTheDocument();
  });

  it("does not run the row's action a second time", async () => {
    const onRow = vi.fn();
    const onAction = vi.fn();
    renderRow(<RowAction onClick={onAction}>act</RowAction>, onRow);
    await userEvent.click(screen.getByRole("button", { name: "act" }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onRow).not.toHaveBeenCalled();
  });
});
