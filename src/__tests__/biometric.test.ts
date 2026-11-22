import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enableBiometric, isBiometricEnabled, isBiometricSupported } from "@/lib/biometric";

const create = vi.fn();
const available = vi.fn();

describe("Biometric enrollment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("PublicKeyCredential", { isUserVerifyingPlatformAuthenticatorAvailable: available });
    Object.defineProperty(navigator, "credentials", { configurable: true, value: { create } });
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("enrolls with required user verification even when the preliminary probe reports false", async () => {
    available.mockResolvedValue(false);
    create.mockResolvedValue({ rawId: new Uint8Array([1, 2, 3]).buffer });
    expect(await isBiometricSupported()).toBe(false);
    await enableBiometric("iphone-user", "George");
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ publicKey: expect.objectContaining({
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
    }) }));
    expect(isBiometricEnabled("iphone-user")).toBe(true);
  });

  it("does not enable the lock when enrollment is cancelled", async () => {
    create.mockRejectedValue(new DOMException("Cancelled", "NotAllowedError"));
    await expect(enableBiometric("iphone-user", "George")).rejects.toMatchObject({ name: "NotAllowedError" });
    expect(isBiometricEnabled("iphone-user")).toBe(false);
  });

  it("does not request credentials outside a secure context", async () => {
    vi.stubGlobal("isSecureContext", false);
    await expect(enableBiometric("iphone-user", "George")).rejects.toThrow();
    expect(create).not.toHaveBeenCalled();
  });
});