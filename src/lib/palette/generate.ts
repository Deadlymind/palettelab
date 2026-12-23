import { t } from "@/i18n";
import { toast } from "@/kit";
import { palette } from "./store";

/** New colours, from the button or with Space. When there is no place for one, it says why. */
export function newPalette(): void {
  if (palette.generate()) return;
  toast(t("Every colour is locked, so there is nothing to change."), { id: "palette", action: { label: t("Unlock all"), onClick: palette.unlockAll } });
}
