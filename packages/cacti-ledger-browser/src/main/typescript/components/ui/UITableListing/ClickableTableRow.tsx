import Link from "@mui/material/Link";
import TableRow from "@mui/material/TableRow";
import { styled } from "@mui/material/styles";
import { forwardRef } from "react";
import { Link as RouterLink } from "react-router-dom";

const StyledRow = styled(TableRow)(({ theme }) => ({
  cursor: "pointer",
  "&:hover": {
    // Design system: hover is a neutral tint; the bloom accent is never a
    // text or surface color.
    backgroundColor: theme.palette.action.hover,
  },
  // Keyboard focus lands on the row's action (see `RowAction`); highlight
  // the row it belongs to.
  "&:has(:focus-visible)": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: "-2px",
  },
}));

/**
 * Table row that can be clicked anywhere with the mouse. The row itself is
 * deliberately not focusable: assistive technology announces a focusable
 * `<tr>` as a plain row, with no hint that it does something. Put a
 * {@link RowAction} (a real link or button) into one of its cells instead -
 * that is what keyboard and screen reader users operate.
 */
export const ClickableTableRow = forwardRef<
  HTMLTableRowElement,
  React.ComponentProps<typeof TableRow>
>(function ClickableTableRow({ onClick, children, ...rest }, ref) {
  return (
    <StyledRow
      ref={ref}
      onClick={
        onClick
          ? (event) => {
              // Links and buttons inside the row act on their own; the click
              // must not run the row's action a second time.
              if ((event.target as Element).closest("a, button")) {
                return;
              }
              onClick(event);
            }
          : undefined
      }
      {...rest}
    >
      {children}
    </StyledRow>
  );
});

interface RowActionProps {
  children: React.ReactNode;
  /** Accessible name; defaults to the content. */
  "aria-label"?: string;
}

/**
 * The keyboard and screen reader equivalent of clicking a
 * {@link ClickableTableRow}: a link when the row leads to a page (`to`),
 * else a button. Looks like the cell text it wraps.
 */
export function RowAction({
  to,
  onClick,
  children,
  ...rest
}: RowActionProps &
  (
    | { to: string; onClick?: undefined }
    | { to?: undefined; onClick: () => void }
  )) {
  const sx = {
    display: "block",
    maxWidth: "100%",
    font: "inherit",
    textAlign: "left",
    // The whole row gets the focus outline.
    "&:focus-visible": { outline: "none" },
  } as const;

  return to !== undefined ? (
    <Link
      component={RouterLink}
      to={to}
      color="inherit"
      underline="hover"
      sx={sx}
      {...rest}
    >
      {children}
    </Link>
  ) : (
    <Link
      component="button"
      type="button"
      onClick={onClick}
      color="inherit"
      underline="hover"
      sx={sx}
      {...rest}
    >
      {children}
    </Link>
  );
}
