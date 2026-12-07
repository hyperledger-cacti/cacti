import TableCell from "@mui/material/TableCell";
import { styled } from "@mui/material/styles";

export const tableCellHeight = 39;

export const StyledTableCellHeader = styled(TableCell)(({ theme }) => ({
  fontSize: 17,
  fontWeight: "bold",
  // AA-safe header text: green-900 in light (green-700 is 4.01:1 on white).
  color:
    theme.palette.mode === "dark"
      ? theme.palette.primary.main
      : theme.palette.primary.dark,
  height: tableCellHeight,
  borderColor: theme.palette.primary.main,
}));

export const StyledTableCell = styled(TableCell)(() => ({
  height: tableCellHeight,
}));
