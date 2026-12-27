import { exportJWK, generateKeyPair, type JWTPayload, SignJWT } from "jose";

export const TEST_TEAM_DOMAIN = "https://team.cloudflareaccess.com";
export const TEST_AUDIENCE = "pa-zzle-audience";

const keyId = "test-key";

type AccessTokenIssuer = {
  sign: (claims?: JWTPayload, signedKeyId?: string) => Promise<string>;
  stubPublicKeys: () => void;
};

export async function createAccessTokenIssuer(): Promise<AccessTokenIssuer> {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const publicKeys = {
    keys: [{ ...(await exportJWK(publicKey)), kid: keyId, alg: "RS256" }],
  };
  return {
    sign(claims = {}, signedKeyId = keyId) {
      const issuedAt = Math.floor(Date.now() / 1000);
      return new SignJWT({
        iss: TEST_TEAM_DOMAIN,
        aud: [TEST_AUDIENCE],
        iat: issuedAt,
        exp: issuedAt + 60 * 60,
        type: "app",
        sub: "access-user",
        email: "player@example.com",
        ...claims,
      })
        .setProtectedHeader({ alg: "RS256", kid: signedKeyId })
        .sign(privateKey);
    },
    stubPublicKeys() {
      vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        const url = input instanceof Request ? input.url : String(input);
        if (url !== `${TEST_TEAM_DOMAIN}/cdn-cgi/access/certs`) {
          throw new Error(`Unexpected request: ${url}`);
        }
        return Response.json(publicKeys);
      });
    },
  };
}
