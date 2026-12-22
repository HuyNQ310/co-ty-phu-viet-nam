import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAllCustomGlbs,
  clearCustomGlb,
  findGlbCharacter,
  getCustomGlbInfo,
  getCustomGlbUrl,
  getGlbBadgeText,
  getGlbCatalogSnapshot,
  getSeatGlbId,
  initialGlbIds,
  isValidGlbId,
  loadGlbCatalog,
  MAX_CUSTOM_GLB_BYTES,
  parseGlbManifest,
  resetGlbRegistryForTest,
  resolveSeatGlbId,
  setCustomGlbFile,
  setSeatGlbId,
  validateCustomGlbFile,
  validateGlbEntry,
  validateGlbManifest,
} from "./glb-registry.js";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("glb-registry manifest validation", () => {
  it("validates valid GLB IDs and rejects malformed IDs", () => {
    expect(isValidGlbId("yasuo")).toBe(true);
    expect(isValidGlbId("naruto_sage")).toBe(true);
    expect(isValidGlbId("a")).toBe(true);
    expect(isValidGlbId("")).toBe(false);
    expect(isValidGlbId("-leading-dash")).toBe(false);
    expect(isValidGlbId("Uppercase")).toBe(false);
    expect(isValidGlbId("has space")).toBe(false);
    expect(isValidGlbId("a".repeat(65))).toBe(false);
  });

  it("validates manifest entries and skips invalid or duplicate entries", () => {
    const manifest = validateGlbManifest({
      version: 1,
      characters: [
        {
          id: "yasuo",
          name: { vi: "Yasuo", en: "Yasuo", fr: "Yasuo" },
          file: "/models/characters/yasuo.glb",
          targetHeight: 0.85,
          rotationY: 0,
          offsetY: 0.048,
          anchorBone: "C_Buffbone_Glb_GroundVFX_Loc",
          idleClip: "Idle_Base",
          accent: "#38bdf8",
          tags: ["chibi", "glb"],
        },
        {
          id: "gojo",
          name: {
            vi: "Gojo",
            en: "Gojo",
            fr: "Gojo",
          },
          file: "/models/characters/gojo.glb",
          targetHeight: 0.85,
          rotationY: 0,
          offsetY: 0.048,
          accent: "#60a5fa",
          tags: ["anime", "glb"],
        },
        {
          id: "yasuo",
          name: { vi: "Dup", en: "Dup", fr: "Dup" },
          file: "/models/characters/dup.glb",
        },
        {
          id: "bad-file",
          name: { vi: "Bad", en: "Bad", fr: "Bad" },
          file: "https://evil.example/model.glb",
        },
      ],
    });

    expect(manifest).not.toBeNull();
    if (!manifest) throw new Error("expected manifest");
    expect(manifest.characters.map((c) => c.id)).toEqual(["yasuo", "gojo"]);
    expect(findGlbCharacter(manifest.characters, "gojo")?.accent).toBe(
      "#60a5fa",
    );
    expect(getGlbBadgeText(manifest.characters[0])).toBe("YS");
    expect(getGlbBadgeText(manifest.characters[1])).toBe("GJ");
    expect(
      getGlbBadgeText({
        id: "anya",
        name: { vi: "Anya", en: "Anya", fr: "Anya" },
        file: "/models/characters/anya.glb",
      }),
    ).toBe("AN");
    expect(
      getGlbBadgeText({
        id: "beemo",
        name: { vi: "Beemo", en: "Beemo", fr: "Beemo" },
        file: "/models/characters/beemo.glb",
      }),
    ).toBe("BM");
    expect(
      getGlbBadgeText({
        id: "frieren",
        name: { vi: "Frieren", en: "Frieren", fr: "Frieren" },
        file: "/models/characters/frieren.glb",
      }),
    ).toBe("FR");
    expect(
      getGlbBadgeText({
        id: "gojo",
        name: { vi: "Gojo", en: "Gojo", fr: "Gojo" },
        file: "/models/characters/gojo.glb",
      }),
    ).toBe("GJ");
    expect(
      getGlbBadgeText({
        id: "goku",
        name: { vi: "Goku", en: "Goku", fr: "Goku" },
        file: "/models/characters/goku.glb",
      }),
    ).toBe("GK");
    expect(
      getGlbBadgeText({
        id: "luffy",
        name: { vi: "Luffy", en: "Luffy", fr: "Luffy" },
        file: "/models/characters/luffy.glb",
      }),
    ).toBe("LF");
    expect(
      getGlbBadgeText({
        id: "muichiro",
        name: { vi: "Muichiro", en: "Muichiro", fr: "Muichiro" },
        file: "/models/characters/muichiro.glb",
      }),
    ).toBe("MC");
  });

  it("rejects entries with invalid optional numeric fields or wrong version", () => {
    expect(
      validateGlbEntry({
        id: "bad-height",
        name: { vi: "A", en: "A", fr: "A" },
        file: "/models/characters/a.glb",
        targetHeight: 0,
      }),
    ).toBeNull();
    expect(validateGlbManifest({ version: 2, characters: [] })).toBeNull();
    expect(parseGlbManifest("not-an-object")).toEqual([]);
  });
});

describe("glb-registry catalog loading", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createMemoryStorage());
    resetGlbRegistryForTest();
  });

  afterEach(() => {
    resetGlbRegistryForTest();
    vi.unstubAllGlobals();
  });

  it("loads and caches manifest.json once", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        version: 1,
        characters: [
          {
            id: "yasuo",
            name: { vi: "Yasuo", en: "Yasuo", fr: "Yasuo" },
            file: "/models/characters/yasuo.glb",
          },
        ],
      }),
    );

    const first = await loadGlbCatalog(fetchMock as unknown as typeof fetch);
    const second = await loadGlbCatalog(fetchMock as unknown as typeof fetch);
    expect(first).toHaveLength(1);
    expect(second).toBe(first);
    expect(getGlbCatalogSnapshot()).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to an empty array on 404 or network errors and retries on subsequent calls", async () => {
    const validResponse = () =>
      Response.json({
        version: 1,
        characters: [
          {
            id: "yasuo",
            name: { vi: "Yasuo", en: "Yasuo", fr: "Yasuo" },
            file: "/models/characters/yasuo.glb",
          },
        ],
      });

    const notFound = vi.fn(async () => new Response(null, { status: 404 }));
    expect(await loadGlbCatalog(notFound as unknown as typeof fetch)).toEqual(
      [],
    );

    const recoverFrom404 = vi.fn(async () => validResponse());
    const recoveredFrom404 = await loadGlbCatalog(
      recoverFrom404 as unknown as typeof fetch,
    );
    expect(recoveredFrom404.map((c) => c.id)).toEqual(["yasuo"]);
    expect(recoverFrom404).toHaveBeenCalledTimes(1);

    resetGlbRegistryForTest();
    const networkFail = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(
      await loadGlbCatalog(networkFail as unknown as typeof fetch),
    ).toEqual([]);

    const recoverFromNetwork = vi.fn(async () => validResponse());
    const recoveredFromNetwork = await loadGlbCatalog(
      recoverFromNetwork as unknown as typeof fetch,
    );
    expect(recoveredFromNetwork.map((c) => c.id)).toEqual(["yasuo"]);
    expect(recoverFromNetwork).toHaveBeenCalledTimes(1);
  });
});

describe("glb-registry seat GLB IDs and custom local files", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createMemoryStorage());
    resetGlbRegistryForTest();
  });

  afterEach(() => {
    resetGlbRegistryForTest();
    vi.unstubAllGlobals();
  });

  it("persists seat glbIds and honors protocol synced overrides", () => {
    expect(initialGlbIds()).toEqual([null, null, null, null]);
    setSeatGlbId(0, "yasuo");
    setSeatGlbId(2, "naruto");
    expect(getSeatGlbId(0)).toBe("yasuo");
    expect(initialGlbIds()).toEqual(["yasuo", null, "naruto", null]);

    // Synced contract: undefined uses local; null or string uses synced
    expect(resolveSeatGlbId(getSeatGlbId(0), undefined)).toBe("yasuo");
    expect(resolveSeatGlbId(getSeatGlbId(0), null)).toBeNull();
    expect(resolveSeatGlbId(getSeatGlbId(0), "naruto")).toBe("naruto");

    setSeatGlbId(0, "INVALID ID");
    expect(getSeatGlbId(0)).toBeNull();
  });

  it("validates custom .glb files and revokes old object URLs", () => {
    expect(validateCustomGlbFile({ name: "avatar.obj", size: 1024 })).toEqual({
      ok: false,
      reason: "extension",
    });
    expect(
      validateCustomGlbFile({
        name: "huge.glb",
        size: MAX_CUSTOM_GLB_BYTES + 1,
      }),
    ).toEqual({ ok: false, reason: "size" });
    expect(validateCustomGlbFile({ name: "hero.GLB", size: 2048 })).toEqual({
      ok: true,
    });

    let nextId = 1;
    const createObjectURL = vi.fn(() => `blob:test/${nextId++}`);
    const revokeObjectURL = vi.fn();
    const urlApi = { createObjectURL, revokeObjectURL };

    const badFile = new File(["not-glb"], "bad.png", { type: "image/png" });
    expect(setCustomGlbFile(1, badFile, urlApi)).toBeNull();
    expect(createObjectURL).not.toHaveBeenCalled();

    const file1 = new File(["glb-1"], "yasuo.glb", {
      type: "model/gltf-binary",
    });
    const url1 = setCustomGlbFile(1, file1, urlApi);
    expect(url1).toBe("blob:test/1");
    expect(getCustomGlbUrl(1)).toBe("blob:test/1");
    expect(getCustomGlbInfo(1)?.name).toBe("yasuo.glb");

    const file2 = new File(["glb-2"], "naruto.glb", {
      type: "model/gltf-binary",
    });
    const url2 = setCustomGlbFile(1, file2, urlApi);
    expect(url2).toBe("blob:test/2");
    expect(revokeObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test/1");

    clearCustomGlb(1, urlApi);
    expect(getCustomGlbUrl(1)).toBeNull();
    expect(revokeObjectURL).toHaveBeenCalledTimes(2);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test/2");
  });

  it("revokes all active blob URLs and clears all slots with clearAllCustomGlbs", () => {
    let nextId = 1;
    const createObjectURL = vi.fn(() => `blob:test/${nextId++}`);
    const revokeObjectURL = vi.fn();
    const urlApi = { createObjectURL, revokeObjectURL };

    const file0 = new File(["glb-0"], "seat0.glb", {
      type: "model/gltf-binary",
    });
    const file2 = new File(["glb-2"], "seat2.glb", {
      type: "model/gltf-binary",
    });
    setCustomGlbFile(0, file0, urlApi);
    setCustomGlbFile(2, file2, urlApi);

    expect(getCustomGlbUrl(0)).toBe("blob:test/1");
    expect(getCustomGlbUrl(2)).toBe("blob:test/2");

    clearAllCustomGlbs(urlApi);

    expect(revokeObjectURL).toHaveBeenCalledTimes(2);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test/1");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test/2");
    expect(getCustomGlbUrl(0)).toBeNull();
    expect(getCustomGlbUrl(2)).toBeNull();
    expect(getCustomGlbInfo(0)).toBeNull();
    expect(getCustomGlbInfo(2)).toBeNull();

    clearAllCustomGlbs(urlApi);
    expect(revokeObjectURL).toHaveBeenCalledTimes(2);
  });
});
