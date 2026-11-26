export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { accessToken?: string | null } = {}
): Promise<T> {
  const { accessToken, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);

  if (accessToken) {
    mergedHeaders.set("Authorization", `Bearer ${accessToken}`);
  }
  if (
    rest.body &&
    !(rest.body instanceof FormData) &&
    !mergedHeaders.has("Content-Type")
  ) {
    mergedHeaders.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: mergedHeaders,
    credentials: "include",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(
      (data as { message?: string }).message ?? "Erreur serveur."
    );
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }

  return data as T;
}
