import { useState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";

import {
  getLedgerBrowserConfig,
  getLedgerBrowserConfigSources,
  getStoredConnectionOverride,
  saveConnectionOverride,
  type LedgerBrowserConfigSource,
} from "../../common/runtime-config";

const SOURCE_LABELS: Record<LedgerBrowserConfigSource, string> = {
  browser: "set in this browser",
  runtime: "from config.js",
  env: "from the build",
  default: "built-in default",
};

export interface ConnectionSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  /** Called after a connection change was saved (defaults to a page reload). */
  onConnectionSaved?: () => void;
}

/**
 * Which configuration store this browser connects to, and where that value
 * came from (built-in default, build, `config.js` or this browser). Reached
 * from the connection error dialog; the deployment sets the store for
 * everyone with `config.js` / `VITE_SUPABASE_URL`, this is a per-browser
 * override for pointing at another store without redeploying.
 */
export default function ConnectionSettingsDialog({
  open,
  onClose,
  onConnectionSaved = () => window.location.reload(),
}: ConnectionSettingsDialogProps) {
  const config = getLedgerBrowserConfig();
  const sources = getLedgerBrowserConfigSources();
  const stored = getStoredConnectionOverride();
  const [url, setUrl] = useState(config.supabaseUrl);
  const [schema, setSchema] = useState(config.supabaseSchema);
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | undefined>();

  const save = () => {
    setError(undefined);
    // An empty key field keeps the key saved earlier in this browser (the
    // override is replaced as a whole, so it has to be carried over).
    const keyToSave = key.trim() || stored.supabaseKey;
    const rejection = saveConnectionOverride({
      supabaseUrl: url.trim(),
      supabaseSchema: schema.trim(),
      ...(keyToSave ? { supabaseKey: keyToSave } : {}),
    });
    if (rejection) {
      setError(rejection);
      return;
    }
    onConnectionSaved();
  };

  const useDeploymentDefault = () => {
    saveConnectionOverride(null);
    onConnectionSaved();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="connection-settings-title"
    >
      <DialogTitle id="connection-settings-title" sx={{ pr: 6 }}>
        Configuration store connection
        <IconButton
          aria-label="close connection settings"
          onClick={onClose}
          sx={{ position: "absolute", right: 8, top: 8 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            The Supabase-compatible REST API that stores the installed apps.
            Currently <code>{config.supabaseUrl}</code>{" "}
            <Chip
              size="small"
              variant="outlined"
              label={SOURCE_LABELS[sources.supabaseUrl]}
            />
          </Typography>
          <TextField
            size="small"
            label="Store URL"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            fullWidth
          />
          <TextField
            size="small"
            label="Schema"
            value={schema}
            onChange={(event) => setSchema(event.target.value)}
            fullWidth
          />
          <TextField
            size="small"
            type="password"
            label="API key (optional)"
            helperText={
              stored.supabaseKey
                ? "Leave empty to keep the key saved in this browser. The key is never shown."
                : "Browser-safe anon key only. Leave empty to keep the current key."
            }
            value={key}
            onChange={(event) => setKey(event.target.value)}
            autoComplete="off"
            fullWidth
          />
          {error && <Alert severity="error">{error}</Alert>}
          <Typography variant="caption" color="text.secondary">
            Saved in this browser only. Deployments set the store for everyone
            with <code>config.js</code> or <code>VITE_SUPABASE_URL</code>.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 1.5, gap: 1 }}>
        {Object.keys(stored).length > 0 && (
          <Button onClick={useDeploymentDefault} sx={{ mr: "auto" }}>
            Use the deployment default
          </Button>
        )}
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={save}>
          Save and reconnect
        </Button>
      </DialogActions>
    </Dialog>
  );
}
