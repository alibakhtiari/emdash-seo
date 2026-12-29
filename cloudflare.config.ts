export default {
  worker: {
    name: "my-emdash-site",
    entrypoint: "./src/worker.ts",
    compatibilityDate: "2026-11-16",
    compatibilityFlags: ["nodejs_compat"],
    env: {
      DB: {
        type: "d1",
        name: "my-emdash-site",
      },
      MEDIA: {
        type: "r2",
        name: "my-emdash-media",
      },
      // Sandboxed plugins require Worker Loader, available on Workers paid plans. Uncomment to enable:
      // LOADER: { type: "worker-loader" },
    },
    // General maintenance cron trigger (hourly: per-minute burns free-tier CPU/D1 reads)
    triggers: [{ type: "scheduled", schedule: "0 * * * *" }],
  },
};
