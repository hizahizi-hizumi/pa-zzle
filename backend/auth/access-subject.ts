import { isNonEmptyString } from "@pa-zzle/shared/type-guards";
import {
  createRemoteJWKSet,
  errors,
  type JWTVerifyGetKey,
  jwtVerify,
} from "jose";
import { ApiError } from "../api-response";
import type { WorkerEnv } from "../worker-env";

type AccessSettings = Pick<
  WorkerEnv,
  "ACCESS_TEAM_DOMAIN" | "ACCESS_AUD" | "LOCAL_ACCESS_SUBJECT"
>;

type AccessApplication = { teamDomain: string; audience: string };

const publicKeysByTeamDomain = new Map<string, JWTVerifyGetKey>();

/** jose が公開鍵を使い回せるよう、リクエストをまたいで同じものを返す。 */
function getPublicKeys(teamDomain: string): JWTVerifyGetKey {
  const known = publicKeysByTeamDomain.get(teamDomain);
  if (known) {
    return known;
  }
  const created = createRemoteJWKSet(
    new URL("/cdn-cgi/access/certs", teamDomain),
  );
  publicKeysByTeamDomain.set(teamDomain, created);
  return created;
}

function describeError(error: unknown): string {
  // jose の例外は、メールアドレスの入ったトークンの中身を持つので、符号だけを出す。
  return error instanceof errors.JOSEError ? error.code : "unexpected-error";
}

function isCausedByToken(error: unknown): boolean {
  return (
    error instanceof errors.JWKSNoMatchingKey ||
    error instanceof errors.JWKSMultipleMatchingKeys
  );
}

function createPublicKeyFinder(teamDomain: string): JWTVerifyGetKey {
  const publicKeys = getPublicKeys(teamDomain);
  return async (header, token) => {
    try {
      return await publicKeys(header, token);
    } catch (error) {
      if (isCausedByToken(error)) {
        throw error;
      }
      // 本人の証明は正しいかもしれないので、確かめられなかっただけのときは 401 にしない。
      console.error("access-public-keys-unavailable", describeError(error));
      throw new ApiError(500, "internal-error");
    }
  };
}

async function verifyAccessToken(
  token: string,
  { teamDomain, audience }: AccessApplication,
): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(
      token,
      createPublicKeyFinder(teamDomain),
      {
        issuer: teamDomain,
        audience,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "sub"],
      },
    );
    // 機械用のトークンは sub が空になる。
    return payload.type === "app" && isNonEmptyString(payload.sub)
      ? payload.sub
      : null;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    console.warn("access-token-rejected", describeError(error));
    return null;
  }
}

function findLocalSubject(
  request: Request,
  env: AccessSettings,
): string | null {
  return new URL(request.url).hostname === "localhost"
    ? (env.LOCAL_ACCESS_SUBJECT ?? null)
    : null;
}

async function findAccessSubject(
  request: Request,
  env: AccessSettings,
): Promise<string | null> {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  // audience が undefined だと、jose は宛先を確かめずに通す。
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    return null;
  }
  return verifyAccessToken(token, {
    teamDomain: env.ACCESS_TEAM_DOMAIN,
    audience: env.ACCESS_AUD,
  });
}

export async function authenticateAccessSubject(
  request: Request,
  env: AccessSettings,
): Promise<string> {
  const subject =
    findLocalSubject(request, env) ?? (await findAccessSubject(request, env));
  if (!subject) {
    throw new ApiError(401, "unauthenticated");
  }
  return subject;
}
