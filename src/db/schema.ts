// drizzle-kit reads this file. Re-export every module's tables here as modules add them:
//   export * from "@/modules/catalog/schema";
// Each module owns its own tables (see docs/architecture/modules.md).
export * from "@/modules/auth/schema";
export * from "@/modules/chat/schema";
export * from "@/modules/leads/schema";
export * from "@/modules/catalog/schema";
export * from "@/modules/commerce/schema";
export * from "@/modules/content/schema";
