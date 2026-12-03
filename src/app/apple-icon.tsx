import { appIcon } from "@/server/brand/app-icon";

// Apple ana ekranı köşeleri kendisi yuvarlar; zemin tam kare çizilir.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return appIcon(180);
}
