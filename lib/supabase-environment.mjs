// Always take the URL and server key from the same pair during the database move.
export function supabaseEnvironment() {
  const url = process.env.TEAM_BOARD_SUPABASE_URL;
  const serviceKey = process.env.TEAM_BOARD_SUPABASE_SECRET_KEY;
  if (url !== undefined || serviceKey !== undefined) return { url, serviceKey };
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };
}
