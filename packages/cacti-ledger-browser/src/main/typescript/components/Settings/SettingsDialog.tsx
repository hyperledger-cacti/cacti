import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import SettingsBrightnessIcon from "@mui/icons-material/SettingsBrightness";

import {
  UI_PREFERENCES_STORAGE_KEY,
  useUiPreferences,
  type ThemePreference,
} from "../../common/context/UiPreferencesContext";

/**
 * localStorage prefixes of this browser's saved UI state: UI preferences,
 * per-app viewer state (e.g. the SATP inspector's gateways and polling).
 * The config-store connection override is not included: it has its own
 * "Use the deployment default" action.
 */
const LOCAL_PREFERENCE_PREFIXES = [
  UI_PREFERENCES_STORAGE_KEY,
  "cacti.satp.",
  "cacti_satp_",
];

/** Removes this browser's saved preferences; returns how many were removed. */
export function clearLocalPreferences(): number {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && LOCAL_PREFERENCE_PREFIXES.some((p) => key.startsWith(p))) {
        keys.push(key);
      }
    }
    keys.forEach((key) => localStorage.removeItem(key));
    return keys.length;
  } catch {
    return 0;
  }
}

export interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Overall UI preferences of the ledger browser (header gear icon):
 * appearance and this browser's saved state. Application settings (gateway
 * URLs, connections) live in each app's own configuration instead.
 */
export default function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const { theme, colorMode, setTheme, reset } = useUiPreferences();
  const [notice, setNotice] = useState<string | undefined>();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="settings-dialog-title"
    >
      <DialogTitle id="settings-dialog-title" sx={{ pr: 6 }}>
        Settings
        <IconButton
          aria-label="close settings"
          onClick={onClose}
          sx={{ position: "absolute", right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5}>
          <Stack spacing={1} alignItems="flex-start">
            <Typography variant="h6" component="h3">
              Appearance
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={theme}
              onChange={(_, next: ThemePreference | null) =>
                next && setTheme(next)
              }
              aria-label="theme"
            >
              <ToggleButton value="light" aria-label="light theme">
                <LightModeOutlinedIcon fontSize="small" sx={{ mr: 1 }} />
                Light
              </ToggleButton>
              <ToggleButton value="dark" aria-label="dark theme">
                <DarkModeOutlinedIcon fontSize="small" sx={{ mr: 1 }} />
                Dark
              </ToggleButton>
              <ToggleButton value="system" aria-label="system theme">
                <SettingsBrightnessIcon fontSize="small" sx={{ mr: 1 }} />
                System
              </ToggleButton>
            </ToggleButtonGroup>
            <Typography variant="caption" color="text.secondary">
              {theme === "system"
                ? `Following your system setting (currently ${colorMode}).`
                : `Always ${colorMode}.`}{" "}
              Colors follow the Cacti design system.
            </Typography>
          </Stack>

          <Divider />

          <Stack spacing={1} alignItems="flex-start">
            <Typography variant="h6" component="h3">
              Saved preferences
            </Typography>
            <Typography variant="body2" color="text.secondary">
              This browser keeps your theme and each app&apos;s viewer state
              (for example gateways added and live polling settings in the SATP
              inspector). Application settings themselves live in each
              app&apos;s configuration.
            </Typography>
            <Button
              variant="outlined"
              color="error"
              onClick={() => {
                const removed = clearLocalPreferences();
                reset();
                setNotice(
                  removed > 0
                    ? `Removed ${removed} saved preference${removed === 1 ? "" : "s"}. Reload to apply everywhere.`
                    : "Nothing saved in this browser.",
                );
              }}
            >
              Reset saved preferences
            </Button>
            {notice && <Alert severity="info">{notice}</Alert>}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
