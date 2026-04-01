const BRAND_TOKEN = /\{\{brand_name\}\}/g;

function titleCaseWords(value) {
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function formatBrandName(hostname) {
  const strippedHostname = hostname.replace(/^www\./i, "");
  const labels = strippedHostname.split(".").filter(Boolean);
  const baseName = labels.length > 1 ? labels.slice(0, -1).join(" ") : "";
  const normalizedBaseName = baseName.replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim();

  if (normalizedBaseName) {
    return titleCaseWords(normalizedBaseName);
  }

  return titleCaseWords(
    strippedHostname.replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim(),
  );
}

export async function handleRequest(request, env) {
  const url = new URL(request.url);

  if (url.pathname !== "/") {
    return new Response("Not Found", { status: 404 });
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: {
        Allow: "GET, HEAD",
      },
    });
  }

  const assetRequest = new Request(new URL("/index.html", url), {
    method: "GET",
    headers: request.headers,
  });
  const assetResponse = await env.ASSETS.fetch(assetRequest);

  if (!assetResponse.ok) {
    return new Response("Template asset unavailable", { status: 500 });
  }

  const htmlTemplate = await assetResponse.text();
  const brandName = formatBrandName(url.hostname);
  const renderedHtml = htmlTemplate.replace(BRAND_TOKEN, brandName);
  const headers = new Headers(assetResponse.headers);

  headers.set("content-type", "text/html; charset=UTF-8");
  headers.delete("content-length");
  headers.delete("etag");

  return new Response(request.method === "HEAD" ? null : renderedHtml, {
    status: 200,
    headers,
  });
}
