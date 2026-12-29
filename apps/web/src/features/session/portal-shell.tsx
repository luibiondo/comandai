"use client";

import BarChart from "@mui/icons-material/BarChart";
import Group from "@mui/icons-material/Group";
import History from "@mui/icons-material/History";
import Logout from "@mui/icons-material/Logout";
import Menu from "@mui/icons-material/Menu";
import MenuBook from "@mui/icons-material/MenuBook";
import ReceiptLong from "@mui/icons-material/ReceiptLong";
import Settings from "@mui/icons-material/Settings";
import TableRestaurant from "@mui/icons-material/TableRestaurant";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useRestaurant } from "@/features/settings/use-restaurant";
import { RealtimeProvider } from "@/realtime/realtime-provider";
import { sessionStore } from "@/session/session-store";
import { useSession } from "@/session/use-session";

const WIDTH = 232;
const LINKS = [
  { href: "/comandas", label: "Comandas", icon: <ReceiptLong /> },
  { href: "/historico", label: "Histórico", icon: <History /> },
  { href: "/relatorio", label: "Vendas", icon: <BarChart /> },
  { href: "/cardapio", label: "Cardápio", icon: <MenuBook /> },
  { href: "/mesas", label: "Mesas", icon: <TableRestaurant /> },
  { href: "/equipe", label: "Equipe", icon: <Group /> },
  { href: "/configuracoes", label: "Configurações", icon: <Settings /> },
];

/** Só mostra o conteúdo com sessão confirmada; sem ela, manda para o login. */
export function PortalShell({ children, restoreOnMount = false }: { children: ReactNode; restoreOnMount?: boolean }) {
  const router = useRouter();
  const { status } = useSession();

  useEffect(() => {
    if (restoreOnMount && sessionStore.getState().status !== "signedIn") void sessionStore.restore();
  }, [restoreOnMount]);
  useEffect(() => {
    if (status === "signedOut") router.replace("/entrar");
  }, [status, router]);

  if (status === "signedIn") return (
      <RealtimeProvider>
        <Frame>{children}</Frame>
      </RealtimeProvider>
    );
  return (
    <Stack spacing={2} sx={{ minHeight: "100dvh", alignItems: "center", justifyContent: "center" }}>
      {status === "offline" ? (
        <>
          <Typography>Sem conexão com o servidor.</Typography>
          <Button variant="contained" onClick={() => void sessionStore.restore()}>
            Tentar de novo
          </Button>
        </>
      ) : (
        <CircularProgress aria-label="Carregando" />
      )}
    </Stack>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const { user } = useSession();
  const restaurant = useRestaurant();

  const menu = (
    <Stack component="nav" aria-label="Menu principal" sx={{ height: "100%" }}>
      <Box sx={{ px: 2.5, py: 2.5 }}>
        <Typography sx={{ color: "primary.main", fontWeight: 700 }}>Comandaí</Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
          {restaurant.data?.name ?? "\u00a0"}
        </Typography>
      </Box>
      <List sx={{ flex: 1, px: 1 }}>
        {LINKS.map(({ href, label, icon }) => {
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <ListItemButton key={href} component={NextLink} href={href} selected={current} aria-current={current ? "page" : undefined} onClick={() => setMenuOpen(false)} sx={{ borderRadius: 2, mb: 0.25 }}>
              <ListItemIcon sx={{ minWidth: 40, color: current ? "primary.main" : undefined }}>{icon}</ListItemIcon>
              <ListItemText primary={label} />
            </ListItemButton>
          );
        })}
      </List>
      <Divider />
      <Box sx={{ p: 2 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
          {user?.name}
        </Typography>
        <Button size="small" startIcon={<Logout />} onClick={() => void sessionStore.logout()} sx={{ mt: 0.5, ml: -0.5 }}>
          Sair
        </Button>
      </Box>
    </Stack>
  );

  const paper = { width: WIDTH, boxSizing: "border-box", borderWidth: "0 1px 0 0", borderRadius: 0 } as const;
  return (
    <Box sx={{ display: "flex", minHeight: "100dvh" }}>
      <Drawer variant="permanent" sx={{ display: { xs: "none", md: "block" }, width: WIDTH, flexShrink: 0, "& .MuiDrawer-paper": paper }}>
        {menu}
      </Drawer>
      {menuOpen && (
        <Drawer open onClose={() => setMenuOpen(false)} sx={{ display: { md: "none" }, "& .MuiDrawer-paper": paper }}>
          {menu}
        </Drawer>
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <AppBar position="sticky" color="inherit" sx={{ display: { md: "none" }, borderWidth: "0 0 1px" }}>
          <Toolbar variant="dense">
            <IconButton edge="start" aria-label="Abrir menu" onClick={() => setMenuOpen(true)}>
              <Menu />
            </IconButton>
            <Typography sx={{ ml: 1, fontWeight: 600 }} noWrap>
              {restaurant.data?.name}
            </Typography>
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ p: { xs: 2, md: 4 }, maxWidth: 1200, mx: "auto" }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}
