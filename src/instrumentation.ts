export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) {
    return;
  }
  const { assertRuntimeRoleIsolated } = await import("@/lib/db/runtimeRole");
  const { getScaleOf } = await import("@/lib/data/cryptoAssets");
  await assertRuntimeRoleIsolated();
  await getScaleOf().catch((error: unknown) => {
    console.error("Could not preload currency scales", error);
  });
}
