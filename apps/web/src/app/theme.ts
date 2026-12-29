"use client";

import { createTheme } from "@mui/material/styles";
import { ptBR } from "@mui/material/locale";

export const theme = createTheme(
  {
    palette: {
      primary: { main: "#b4532a" },
      secondary: { main: "#4d6352" },
      background: { default: "#faf7f5", paper: "#ffffff" },
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: "var(--font-sans), system-ui, sans-serif",
      h1: { fontSize: "1.5rem", fontWeight: 600 },
      h2: { fontSize: "1.125rem", fontWeight: 600 },
      button: { textTransform: "none", fontWeight: 600 },
    },
    components: {
      MuiButton: { defaultProps: { disableElevation: true } },
      MuiPaper: { defaultProps: { variant: "outlined" } },
      MuiDialog: { defaultProps: { slotProps: { paper: { variant: "elevation" } } } },
      MuiTextField: { defaultProps: { fullWidth: true, size: "small" } },
      MuiTableCell: { styleOverrides: { head: { fontWeight: 600, whiteSpace: "nowrap" } } },
    },
  },
  ptBR,
);
