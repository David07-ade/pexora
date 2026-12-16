// The Fiber wallet needs SharedArrayBuffer, which browsers only allow on isolated pages.
const isolated = [{ key: "Cross-Origin-Opener-Policy", value: "same-origin" }, { key: "Cross-Origin-Embedder-Policy", value: "credentialless" }];
export default { serverExternalPackages: ["@electric-sql/pglite", "pg"], headers: async () => [{ source: "/app", headers: isolated }, { source: "/fiber-node.js", headers: [...isolated, { key: "Cross-Origin-Resource-Policy", value: "same-origin" }] }] };
