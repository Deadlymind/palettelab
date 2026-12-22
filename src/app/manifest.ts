import { appManifest } from "@/kit/manifest";
import { siteConfig } from "@/lib/site";

export const dynamic = "force-static";

const manifest = () => appManifest("palettelab", { description: siteConfig.description, themeColor: "#ffffff", backgroundColor: "#ffffff" });
export default manifest;
