const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000")
  .replace(/\/+$/, "");

interface RequestOptions extends RequestInit {
  params?: Record<string, string>;
}

export const api = {
  async request(endpoint: string, options: RequestOptions = {}) {
    let url = `${BASE_URL}${endpoint}`;
    if (options.params) {
      const searchParams = new URLSearchParams(options.params);
      url += `?${searchParams.toString()}`;
    }

    const headers = new Headers(options.headers);
    if (!(options.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }

    // Attach CSRF token for requests if present in document cookies
    if (typeof document !== "undefined") {
      const csrfCookie = document.cookie
        .split("; ")
        .find((row) => row.startsWith("_csrf="));
      if (csrfCookie) {
        const csrfToken = csrfCookie.split("=")[1];
        if (csrfToken && !headers.has("x-csrf-token")) {
          headers.set("x-csrf-token", decodeURIComponent(csrfToken));
        }
      }
    }

    const config: RequestInit = {
      ...options,
      headers,
      credentials: "include", // Required to forward HTTP-only cookies to port 8000
    };

    const response = await fetch(url, config);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw {
        status: response.status,
        message: errorData.error || `${config.method ?? "GET"} ${url} returned HTTP ${response.status}`,
      };
    }

    return response.json();
  },

  get(endpoint: string, options?: Omit<RequestOptions, "method" | "body">) {
    return this.request(endpoint, { ...options, method: "GET" });
  },

  post(
    endpoint: string,
    body?: any,
    options?: Omit<RequestOptions, "method" | "body">,
  ) {
    return this.request(endpoint, {
      ...options,
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  delete(endpoint: string, options?: Omit<RequestOptions, "method" | "body">) {
    return this.request(endpoint, { ...options, method: "DELETE" });
  },

  patch(
    endpoint: string,
    body?: any,
    options?: Omit<RequestOptions, "method" | "body">,
  ) {
    return this.request(endpoint, {
      ...options,
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },
};
