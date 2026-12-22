export type SupabasePublicConfig = {
  url: string;
  publishableKey: string;
};

export type SupabaseConnectionCheck = {
  ok: boolean;
  message: string;
};

function readSupabaseConfig(): SupabasePublicConfig {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL must be a valid URL.');
  }

  if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== 'localhost') {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL must use HTTPS outside localhost.');
  }

  return {
    url: parsedUrl.origin,
    publishableKey,
  };
}

/**
 * Checks that the browser can reach the Supabase Data API and read the
 * development map schema. This uses only the public publishable key.
 */
export async function checkSupabaseConnection(): Promise<SupabaseConnectionCheck> {
  let config: SupabasePublicConfig;

  try {
    config = readSupabaseConfig();
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : 'Supabase configuration is invalid.',
    };
  }

  try {
    const response = await fetch(
      `${config.url}/rest/v1/facilities?select=id&limit=1`,
      {
        method: 'GET',
        headers: {
          apikey: config.publishableKey,
          Authorization: `Bearer ${config.publishableKey}`,
          Accept: 'application/json',
        },
        cache: 'no-store',
      }
    );

    if (!response.ok) {
      const detail = await response.text();
      return {
        ok: false,
        message: `Supabase responded with HTTP ${response.status}.${detail ? ` ${detail.slice(0, 240)}` : ''}`,
      };
    }

    return {
      ok: true,
      message: 'Connected to Supabase. The facilities table is readable.',
    };
  } catch {
    return {
      ok: false,
      message: 'Could not reach Supabase. Check the project URL, network connection, and Data API settings.',
    };
  }
}
