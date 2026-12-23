import config, { registerOAuth2Reset, type Config } from "./config";

const EXPIRY_BUFFER_SECONDS = 30;
const DEFAULT_LIFETIME_SECONDS = 300;

let tokenCache: CachedToken | undefined;
let pendingTokenRequest: { owner: string; response: Promise<TokenResponse> } | null = null;

// Clear token cache when config is reset (e.g. re-init with different credentials)
registerOAuth2Reset(() => {
    tokenCache = undefined;
    pendingTokenRequest = null;
});

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

interface CachedToken {
    owner: string;
    accessToken: string;
    renewAt: number;
}

function tokenOwner(conf: Config): string {
    return JSON.stringify([conf.api.url, conf.oauth2.url, conf.clientId, conf.clientSecret]);
}

function reusableMs(expiresIn: unknown): number {
    const seconds = Number(expiresIn);
    const lifetime = Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_LIFETIME_SECONDS;

    return (lifetime - Math.min(EXPIRY_BUFFER_SECONDS, lifetime / 2)) * 1000;
}

/**
 * Fetches an OAuth2 access token from the Jamm Identity Provider.
 * The token retrieval process is embedded in each services, therefore
 * developer does not need to call this function directly.
 *
 * @returns OAuth2 access token
 */
async function getAccessToken(): Promise<string> {
    const conf = config.get();
    const owner = tokenOwner(conf);

    if (tokenCache?.owner === owner && Date.now() < tokenCache.renewAt) {
        return tokenCache.accessToken;
    }

    // Prevent concurrent token fetches — reuse the in-flight request
    if (pendingTokenRequest?.owner === owner) {
        return (await pendingTokenRequest.response).access_token;
    }

    const request = { owner, response: fetchNewToken(conf) };
    pendingTokenRequest = request;

    try {
        const token = await request.response;

        if (pendingTokenRequest === request && token.access_token) {
            tokenCache = {
                owner,
                accessToken: token.access_token,
                renewAt: Date.now() + reusableMs(token.expires_in),
            };
        }

        return token.access_token;
    } finally {
        if (pendingTokenRequest === request) {
            pendingTokenRequest = null;
        }
    }
}

async function fetchNewToken(conf: Config): Promise<TokenResponse> {
    const basicAuth = Buffer.from(`${conf.clientId}:${conf.clientSecret}`).toString('base64');

    const body = new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: conf.clientId,
    });

    const response = await fetch(`${conf.oauth2.url}/oauth2/token`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${basicAuth}`,
        },
        body: body.toString(),
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(`Error fetching token, error code: ${response.status}, error message: ${data}`);
    }

    return data as TokenResponse;
}

function reset(): void {
    tokenCache = undefined;
    pendingTokenRequest = null;
}

export default {
    getAccessToken,
    reset,
};
