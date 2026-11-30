// This commit belongs to the separate With Dock review deployment.
export const dockReview = true;

export function dockReviewFetch(input: RequestInfo | URL, init?: RequestInit) {
  const request = new Request(input, init);
  const isRead = request.method === "GET" || request.method === "HEAD";
  const pathname = new URL(request.url).pathname;
  const isSession = request.method === "POST" &&
    (pathname === "/auth/v1/token" || pathname === "/auth/v1/logout");
  if (isRead || isSession) return fetch(request);

  return Promise.resolve(Response.json(
    { code: "READ_ONLY", message: "閲覧用プレビューです。" },
    { status: 403 },
  ));
}
