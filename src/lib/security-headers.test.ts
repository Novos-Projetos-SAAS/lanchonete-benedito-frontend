import { expect, it } from "vitest";
import nextConfig from "../../next.config";

it("aplica proteção de enquadramento e monitora a CSP mantendo o acesso à API", async () => {
  const rules = await nextConfig.headers!();
  const headers = rules.find((rule) => rule.source === "/(.*)")!.headers;
  const value = (key: string) => headers.find((entry) => entry.key === key)?.value;
  expect(value("X-Frame-Options")).toBe("DENY");
  expect(value("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  const csp = value("Content-Security-Policy-Report-Only");
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("connect-src 'self'");
  expect(csp).not.toContain("'unsafe-eval'");
});
