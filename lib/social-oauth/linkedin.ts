export type LinkedInAccountMode = "personal" | "organization";

export interface LinkedInOrganizationOption {
  id: string;
  name: string;
  vanityName: string | null;
  logoUrl: string | null;
  profileUrl: string | null;
}

const LINKEDIN_ORG_SCOPES = [
  "r_organization_social",
  "w_organization_social",
  "rw_organization_admin",
];

function getLinkedInApiVersion(): string {
  return process.env.LINKEDIN_API_VERSION?.trim() || "202604";
}

function safeJsonParse(raw: string): Record<string, unknown> | null {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getLinkedInScopesForMode(
  mode: LinkedInAccountMode,
  baseScopes: string[]
): string[] {
  const normalized = baseScopes.map((s) => s.trim()).filter(Boolean);
  if (mode !== "organization") {
    return Array.from(new Set(normalized));
  }
  return Array.from(new Set([...normalized, ...LINKEDIN_ORG_SCOPES]));
}

function extractOrgLogoUrl(orgData: Record<string, unknown>): string | null {
  const logoV2 = orgData?.logoV2 as Record<string, unknown> | undefined;
  const original = logoV2?.["original~"] as Record<string, unknown> | undefined;
  const elements = original?.elements as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(elements) && elements.length > 0) {
    const last = elements[elements.length - 1];
    const ids = last?.identifiers as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(ids) && typeof ids[0]?.identifier === "string") {
      return ids[0].identifier;
    }
  }
  return null;
}

async function fetchLinkedInOrgDetails(
  accessToken: string,
  orgId: string
): Promise<LinkedInOrganizationOption> {
  const apiVersion = getLinkedInApiVersion();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "X-Restli-Protocol-Version": "2.0.0",
    "Linkedin-Version": apiVersion,
    Accept: "application/json",
  };

  let res = await fetch(
    `https://api.linkedin.com/rest/organizations/${encodeURIComponent(orgId)}`,
    { headers }
  );

  if (res.status === 426) {
    res = await fetch(
      `https://api.linkedin.com/v2/organizations/${encodeURIComponent(orgId)}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "X-Restli-Protocol-Version": "2.0.0",
          Accept: "application/json",
        },
      }
    );
  }

  if (!res.ok) {
    return {
      id: orgId,
      name: `LinkedIn Organization (${orgId})`,
      vanityName: null,
      logoUrl: null,
      profileUrl: `https://www.linkedin.com/company/${encodeURIComponent(orgId)}`,
    };
  }

  const data = safeJsonParse(await res.text());
  const localizedName =
    typeof data?.localizedName === "string" && data.localizedName.trim()
      ? data.localizedName.trim()
      : `LinkedIn Organization (${orgId})`;
  const vanityName =
    typeof data?.vanityName === "string" && data.vanityName.trim()
      ? data.vanityName.trim()
      : null;

  return {
    id: orgId,
    name: localizedName,
    vanityName,
    logoUrl: data ? extractOrgLogoUrl(data) : null,
    profileUrl: vanityName
      ? `https://www.linkedin.com/company/${encodeURIComponent(vanityName)}`
      : `https://www.linkedin.com/company/${encodeURIComponent(orgId)}`,
  };
}

/**
 * Dynamically fetches LinkedIn Company Pages (organizations) where the authenticated
 * LinkedIn member has an approved ADMINISTRATOR role.
 */
export async function fetchLinkedInOrganizations(
  accessToken: string
): Promise<LinkedInOrganizationOption[]> {
  const apiVersion = getLinkedInApiVersion();
  const restUrl =
    "https://api.linkedin.com/rest/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED";
  const v2Url =
    "https://api.linkedin.com/v2/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED";

  let res = await fetch(restUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "X-Restli-Protocol-Version": "2.0.0",
      "Linkedin-Version": apiVersion,
      Accept: "application/json",
    },
  });

  if (res.status === 426) {
    res = await fetch(v2Url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "X-Restli-Protocol-Version": "2.0.0",
        Accept: "application/json",
      },
    });
  }

  const rawText = await res.text();
  const parsed = safeJsonParse(rawText);

  if (!res.ok) {
    const apiMessage =
      typeof parsed?.message === "string" ? parsed.message : "";
    if (res.status === 403 || res.status === 401) {
      throw new Error(
        "LinkedIn Company Page access requires Community Management API approval (rw_organization_admin, w_organization_social) on your LinkedIn Developer App." +
          (apiMessage ? ` (${apiMessage})` : "")
      );
    }
    throw new Error(
      apiMessage ||
        `Failed to fetch LinkedIn Company Pages (${res.status}): ${rawText}`
    );
  }

  const elements = Array.isArray(parsed?.elements)
    ? (parsed.elements as Array<Record<string, unknown>>)
    : [];

  const orgIds = Array.from(
    new Set(
      elements
        .map((el) => {
          const urn =
            typeof el?.organization === "string"
              ? el.organization
              : typeof el?.organizationTarget === "string"
                ? el.organizationTarget
                : "";
          const match = urn.match(/urn:li:organization:(\d+)/);
          return match?.[1] ?? null;
        })
        .filter((id): id is string => Boolean(id))
    )
  ).slice(0, 25);

  if (orgIds.length === 0) {
    return [];
  }

  return Promise.all(
    orgIds.map((orgId) => fetchLinkedInOrgDetails(accessToken, orgId))
  );
}
