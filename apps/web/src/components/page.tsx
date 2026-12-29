"use client";

import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { errorMessage } from "@/lib/messages";

export function PageHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 2, mb: 3 }}>
      <Typography variant="h1">{title}</Typography>
      {children && (
        <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap" }}>
          {children}
        </Stack>
      )}
    </Stack>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <Typography sx={{ color: "text.secondary", py: 6, textAlign: "center" }}>{children}</Typography>;
}

/** Carregando, erro com "Tentar de novo" ou o conteúdo. Com dado antigo em tela, o erro vira só um aviso. */
export function QueryView<T>({ query, children }: { query: Pick<UseQueryResult<T>, "data" | "error" | "refetch">; children: (data: T) => ReactNode }) {
  const { data, error } = query;
  return (
    <>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => void query.refetch()}>Tentar de novo</Button>}>
          {errorMessage(error)}
        </Alert>
      )}
      {data !== undefined
        ? children(data)
        : !error && (
            <Box sx={{ py: 8, textAlign: "center" }}>
              <CircularProgress aria-label="Carregando" />
            </Box>
          )}
    </>
  );
}
