import { fromBuffer, type Entry, type ZipFile } from "yauzl";

const MANIFEST_PATH = "META-INF/MANIFEST.MF";
const MAX_MANIFEST_BYTES = 64 * 1024;
const MAIN_DALF_ATTRIBUTE = "Main-Dalf: ";

/** The DAR is not a ZIP archive with a readable manifest, or does not match. */
export class InvalidDarError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "InvalidDarError";
  }
}

function openZip(dar: Buffer): Promise<ZipFile> {
  return new Promise((resolve, reject) => {
    // validateEntrySizes makes yauzl fail when an entry inflates beyond the
    // size its header declares, which bounds the manifest read below.
    fromBuffer(
      dar,
      { lazyEntries: true, validateEntrySizes: true },
      (error, zip) => (error || !zip ? reject(error) : resolve(zip)),
    );
  });
}

/** Reads the archive's entry names and its manifest entry, if any. */
function readEntries(
  zip: ZipFile,
): Promise<{ names: Set<string>; manifest?: Entry }> {
  return new Promise((resolve, reject) => {
    const names = new Set<string>();
    let manifest: Entry | undefined;
    zip.on("entry", (entry: Entry) => {
      names.add(entry.fileName);
      if (entry.fileName === MANIFEST_PATH) {
        manifest = entry;
      }
      zip.readEntry();
    });
    zip.once("end", () => resolve({ names, manifest }));
    zip.once("error", reject);
    zip.readEntry();
  });
}

function readManifest(zip: ZipFile, entry: Entry): Promise<string> {
  if (entry.uncompressedSize > MAX_MANIFEST_BYTES) {
    return Promise.reject(new Error("manifest too large"));
  }
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (error, stream) => {
      if (error || !stream) {
        reject(error);
        return;
      }
      const chunks: Buffer[] = [];
      stream.on("data", (chunk: Buffer) => chunks.push(chunk));
      stream.once("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      stream.once("error", reject);
    });
  });
}

/**
 * Returns the manifest's `Main-Dalf` value. JAR manifests wrap long values
 * onto continuation lines that start with one space, which damlc emits.
 */
function getMainDalf(manifest: string): string | undefined {
  return manifest
    .replace(/\r?\n /g, "")
    .split(/\r?\n/)
    .find((line) => line.startsWith(MAIN_DALF_ATTRIBUTE))
    ?.slice(MAIN_DALF_ATTRIBUTE.length);
}

/**
 * Confirms that `packageId` is the main package of `dar`. damlc names every
 * DALF in a DAR `<name>-<version>-<packageId>.dalf`, and the manifest's
 * `Main-Dalf` names the main one. Uploading vets every package in the DAR, so
 * the vetting check alone cannot tell the main package from a dependency or
 * from a package vetted earlier. Only the manifest is read; the participant
 * validates the archive itself.
 */
export async function verifyDarMainPackageId(
  dar: Buffer,
  packageId: string,
): Promise<void> {
  let mainDalf: string | undefined;
  let names: Set<string>;
  try {
    const zip = await openZip(dar);
    const entries = await readEntries(zip);
    names = entries.names;
    mainDalf = entries.manifest
      ? getMainDalf(await readManifest(zip, entries.manifest))
      : undefined;
  } catch {
    throw new InvalidDarError(
      "The DAR is not a ZIP archive with a readable META-INF/MANIFEST.MF.",
    );
  }
  if (!mainDalf || !names.has(mainDalf)) {
    throw new InvalidDarError("The DAR manifest has no valid Main-Dalf.");
  }
  if (!mainDalf.endsWith(`-${packageId}.dalf`)) {
    throw new InvalidDarError(
      "packageId is not the main package of the DAR (see its Main-Dalf).",
    );
  }
}
