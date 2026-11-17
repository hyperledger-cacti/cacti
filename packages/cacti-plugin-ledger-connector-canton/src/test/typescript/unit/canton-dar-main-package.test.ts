import { readFileSync } from "fs";
import path from "path";

import {
  InvalidDarError,
  verifyDarMainPackageId,
} from "../../../main/typescript/dar-main-package";
import { ASSET_PACKAGE_ID } from "../canton-test-utilities";

const ASSET_DAR = readFileSync(
  path.join(__dirname, "../../daml/asset/cacti-canton-test-asset.dar"),
);
// A daml-stdlib package bundled in the same DAR: vetted alongside the main
// package, so only the manifest can tell the two apart.
const DEPENDENCY_PACKAGE_ID =
  "3cde94fe9be5c700fc1d9a8ad2277e2c1214609f8c52a5b4db77e466875b8cb7";

/** The CRC-32 checksum that ZIP headers require. */
function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Builds a ZIP archive whose entries are stored without compression. */
function storedZip(entries: Record<string, string | Buffer>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(entries)) {
    const fileName = Buffer.from(name, "utf8");
    const data = Buffer.from(content);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed to extract
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(fileName.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // version made by
    central.writeUInt16LE(20, 6); // version needed to extract
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(fileName.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, fileName, data);
    centrals.push(central, fileName);
    offset += local.length + fileName.length + data.length;
  }
  const centralDirectory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralDirectory, end]);
}

const MANIFEST_PATH = "META-INF/MANIFEST.MF";
const MAIN_DALF = `asset-1.0.0-${"a".repeat(64)}.dalf`;
const manifestFor = (mainDalf: string): string =>
  `Manifest-Version: 1.0\r\nMain-Dalf: ${mainDalf}\r\n`;

describe("Canton connector: DAR main package", () => {
  test("accepts the package ID named by the DAR's Main-Dalf", async () => {
    await expect(
      verifyDarMainPackageId(ASSET_DAR, ASSET_PACKAGE_ID),
    ).resolves.toBeUndefined();
  });

  test.each([
    ["a dependency bundled in the DAR", DEPENDENCY_PACKAGE_ID],
    ["an unrelated package", "0".repeat(64)],
  ])("rejects the ID of %s", async (_, packageId) => {
    await expect(verifyDarMainPackageId(ASSET_DAR, packageId)).rejects.toThrow(
      new InvalidDarError(
        "packageId is not the main package of the DAR (see its Main-Dalf).",
      ),
    );
  });

  test.each([
    ["is not a ZIP archive", Buffer.from("not a zip archive")],
    ["is truncated", ASSET_DAR.subarray(0, ASSET_DAR.length / 2)],
    ["is empty", Buffer.alloc(0)],
  ])("rejects a DAR that %s", async (_, dar) => {
    await expect(
      verifyDarMainPackageId(dar, ASSET_PACKAGE_ID),
    ).rejects.toBeInstanceOf(InvalidDarError);
  });

  test("reads a Main-Dalf wrapped onto continuation lines", async () => {
    const wrapped = `Manifest-Version: 1.0\r\nMain-Dalf: ${MAIN_DALF.slice(
      0,
      40,
    )}\r\n ${MAIN_DALF.slice(40)}\r\n`;
    const dar = storedZip({ [MANIFEST_PATH]: wrapped, [MAIN_DALF]: "dalf" });
    await expect(
      verifyDarMainPackageId(dar, "a".repeat(64)),
    ).resolves.toBeUndefined();
  });

  test.each([
    ["has no manifest", storedZip({ [MAIN_DALF]: "dalf" })],
    [
      "has a manifest without Main-Dalf",
      storedZip({
        [MANIFEST_PATH]: "Manifest-Version: 1.0\r\n",
        [MAIN_DALF]: "dalf",
      }),
    ],
    [
      "names a Main-Dalf that is not in the archive",
      storedZip({ [MANIFEST_PATH]: manifestFor(MAIN_DALF) }),
    ],
  ])("rejects a DAR that %s", async (_, dar) => {
    await expect(verifyDarMainPackageId(dar, "a".repeat(64))).rejects.toThrow(
      new InvalidDarError("The DAR manifest has no valid Main-Dalf."),
    );
  });

  test("rejects a manifest larger than 64 KiB without reading it", async () => {
    const dar = storedZip({
      [MANIFEST_PATH]: manifestFor(MAIN_DALF).padEnd(64 * 1024 + 1, "#"),
      [MAIN_DALF]: "dalf",
    });
    await expect(verifyDarMainPackageId(dar, "a".repeat(64))).rejects.toThrow(
      new InvalidDarError(
        "The DAR is not a ZIP archive with a readable META-INF/MANIFEST.MF.",
      ),
    );
  });
});
