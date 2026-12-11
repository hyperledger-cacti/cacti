import { useState, useEffect, useRef } from "react";
import { alpha, type Theme } from "@mui/material/styles";
import SettingsDialog from "../Settings/SettingsDialog";
import { useLocation, useNavigate } from "react-router-dom";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Toolbar from "@mui/material/Toolbar";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import Tooltip from "@mui/material/Tooltip";
import InputBase from "@mui/material/InputBase";
import Chip from "@mui/material/Chip";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import SearchIcon from "@mui/icons-material/Search";
import ClearIcon from "@mui/icons-material/Clear";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

import { AppInstanceMenuEntry } from "../../common/types/app";
import { isValidUrl } from "../../common/utils";

export type HeaderBarProps = {
  path?: string;
  menuEntries?: AppInstanceMenuEntry[];
  appDocumentationURL?: string;
  appName?: string;
};

/** Icon buttons on the header bar: header foreground, translucent hover. */
const headerIconSx = {
  color: "header.foreground",
  "&:hover": {
    bgcolor: (theme: Theme) => alpha(theme.palette.header.foreground, 0.15),
  },
};

export default function HeaderBar({
  path,
  menuEntries,
  appDocumentationURL,
  appName,
}: HeaderBarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  // Shortcut key listener: pressing "/" focuses the search bar (Headlamp pattern)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input, textarea, or contentEditable
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Determine breadcrumb label
  const isHome = location.pathname === "/" || location.pathname === "";
  const canGoBack =
    location.pathname.includes("/session/") ||
    location.pathname.split("/").filter(Boolean).length > 2;

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        // Design system top bar: --header-background / --header-foreground
        // (green with white text in light, the dark surface in dark).
        bgcolor: "header.background",
        borderBottom: "1px solid",
        borderColor: (theme: Theme) =>
          theme.palette.mode === "dark" ? theme.palette.divider : "transparent",
        color: "header.foreground",
        // The green focus ring would disappear on the green bar.
        "& :focus-visible, & .Mui-focusVisible": {
          outlineColor: (theme: Theme) => theme.palette.header.foreground,
        },
        zIndex: 1100,
        height: 56,
        justifyContent: "center",
      }}
    >
      <Toolbar
        disableGutters
        sx={{
          minHeight: "56px !important",
          px: { xs: 2, sm: 3 },
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        {/* Left: Breadcrumbs / Back button */}
        <Box
          sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 160 }}
        >
          {canGoBack && (
            <Tooltip title="Go back">
              <IconButton
                size="small"
                onClick={() => navigate(-1)}
                sx={headerIconSx}
              >
                <ArrowBackIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.75 }}>
            <Typography
              variant="body2"
              sx={{
                fontWeight: isHome ? 700 : 600,
                color: (theme: Theme) =>
                  isHome
                    ? theme.palette.header.active
                    : alpha(theme.palette.header.foreground, 0.8),
                fontSize: 14,
              }}
            >
              {isHome ? "Overview" : appName || "Applications"}
            </Typography>
            {!isHome && (
              <>
                <Typography
                  variant="caption"
                  sx={{
                    color: (theme: Theme) =>
                      alpha(theme.palette.header.foreground, 0.6),
                  }}
                >
                  /
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: 700,
                    color: "header.active",
                    fontSize: 14,
                  }}
                >
                  {(() => {
                    if (location.pathname.includes("/session/")) {
                      return "Session Detail";
                    }
                    const activeEntry = menuEntries?.find((entry) => {
                      if (entry.url === "/") {
                        return (
                          location.pathname === path ||
                          location.pathname === path + "/"
                        );
                      }
                      return location.pathname.includes(entry.url);
                    });
                    return activeEntry ? activeEntry.title : "Inspector";
                  })()}
                </Typography>
              </>
            )}
          </Box>
        </Box>

        {/* Center: Headlamp-Style Search Bar */}
        <Box
          sx={{
            flex: "0 1 440px",
            display: { xs: "none", sm: "flex" },
            alignItems: "center",
            // Docs search field: translucent header foreground, md radius.
            bgcolor: (theme: Theme) =>
              alpha(theme.palette.header.foreground, 0.15),
            borderRadius: 1,
            px: 1.5,
            py: 0.25,
            transition: "background-color 0.15s ease",
            "&:hover": {
              bgcolor: (theme: Theme) =>
                alpha(theme.palette.header.foreground, 0.22),
            },
            "&:focus-within": {
              outline: (theme: Theme) =>
                `2px solid ${theme.palette.header.foreground}`,
              outlineOffset: 2,
            },
          }}
        >
          <SearchIcon
            sx={{
              color: (theme: Theme) =>
                alpha(theme.palette.header.foreground, 0.85),
              fontSize: 18,
              mr: 1,
            }}
          />
          <InputBase
            inputRef={searchInputRef}
            placeholder="Search sessions, gateways, ledgers..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            sx={{
              flex: 1,
              fontSize: 14,
              color: "header.foreground",
              "& input::placeholder": {
                color: (theme: Theme) =>
                  alpha(theme.palette.header.foreground, 0.8),
                opacity: 1,
              },
            }}
          />
          {searchValue ? (
            <IconButton
              size="small"
              onClick={() => setSearchValue("")}
              sx={{ p: 0.25 }}
            >
              <ClearIcon sx={{ fontSize: 16, color: "header.foreground" }} />
            </IconButton>
          ) : (
            <Chip
              label="Press / to search"
              size="small"
              variant="outlined"
              sx={{
                height: 20,
                fontSize: 11,
                color: "header.foreground",
                borderColor: (theme: Theme) =>
                  alpha(theme.palette.header.foreground, 0.5),
                bgcolor: "transparent",
                borderRadius: "4px",
                pointerEvents: "none",
              }}
            />
          )}
        </Box>

        {/* Right: Actions (Documentation / Settings) */}
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          {isValidUrl(appDocumentationURL) && (
            <Tooltip title="Documentation">
              <IconButton
                size="small"
                onClick={() =>
                  window.open(
                    appDocumentationURL,
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
                sx={headerIconSx}
                aria-label="app-documentation-link"
              >
                <HelpOutlineIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}

          <Tooltip title="Settings">
            <IconButton
              size="small"
              sx={headerIconSx}
              aria-label="settings-button"
              aria-haspopup="dialog"
              onClick={() => setSettingsOpen(true)}
            >
              <SettingsOutlinedIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <SettingsDialog
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
          />
        </Box>
      </Toolbar>
    </AppBar>
  );
}
