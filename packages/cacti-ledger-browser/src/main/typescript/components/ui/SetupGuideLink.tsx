import Button from "@mui/material/Button";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

import { isHttpUrl } from "../../common/utils";

export interface SetupGuideLinkProps {
  /** Full URL of the app setup guide (rendered as nothing when invalid). */
  url?: string;
  /** Button text (defaults to "Setup Guide"). */
  label?: string;
}

/**
 * Button that opens the app setup guide in a new tab, mirroring the pattern
 * used by the Add-Application wizard ("Setup Guide" button next to each app
 * entry). Renders nothing unless the URL is a strict absolute http(s) URL
 * (`isHttpUrl`: no `javascript:`, `data:`, `file:` or embedded
 * credentials), so callers can pass untrusted/optional values directly.
 * The guide opens without `window.opener` access and without a referrer.
 */
export default function SetupGuideLink({ url, label }: SetupGuideLinkProps) {
  if (!url || !isHttpUrl(url)) {
    return null;
  }

  return (
    <Button
      endIcon={<OpenInNewIcon />}
      size="small"
      onClick={() => window.open(url, "_blank", "noopener,noreferrer")}
      sx={{ textTransform: "none" }}
    >
      {label ?? "Setup Guide"}
    </Button>
  );
}
