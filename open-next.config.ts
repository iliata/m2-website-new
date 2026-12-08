/**
 * Настройките на @opennextjs/cloudflare (сборката за Cloudflare Workers, `npm run cf:build`).
 * Готовите страници се пазят сред статичните файлове (само четене): без R2, KV и опашки. Страниците с обновяване
 * през час (блогът, картата на сайта) остават както са при сборката до следващото качване.
 */
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache });
