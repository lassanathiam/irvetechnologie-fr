/** Abonnement du téléphone aux notifications : à appeler uniquement dans le navigateur (effet ou clic). */
import { VAPID_PUBLIC_KEY } from "@/lib/push-config";

export type EtatPush = "actif" | "inactif" | "non-supporte" | "iphone-installer" | "iframe" | "refuse";
export type AbonnementPush = { endpoint: string; p256dh: string; auth: string; appareil: string };

const versUint8 = (s: string): Uint8Array<ArrayBuffer> => {
  const p = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  return Uint8Array.from(atob(p), (c) => c.charCodeAt(0));
};
const estIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const estInstallee = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

const versAbonnement = (sub: PushSubscription): AbonnementPush | null => {
  const k = sub.toJSON().keys;
  const p256dh = k?.["p256dh"], auth = k?.["auth"];
  if (!p256dh || !auth) return null;
  return { endpoint: sub.endpoint, p256dh, auth, appareil: navigator.userAgent.slice(0, 120) };
};

async function abonnementBrut(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function etatPushNavigateur(): Promise<EtatPush> {
  if (window.top !== window.self) return "iframe";
  if (estIos() && !estInstallee()) return "iphone-installer";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "non-supporte";
  if (Notification.permission === "denied") return "refuse";
  return (await abonnementBrut()) ? "actif" : "inactif";
}

/** Demande l'autorisation (suite à un clic) puis abonne le téléphone. `null` = refusé. */
export async function abonnerNavigateur(): Promise<AbonnementPush | null> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return null;
  const reg = await navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: versUint8(VAPID_PUBLIC_KEY) });
  const a = versAbonnement(sub);
  if (!a) throw new Error("Abonnement incomplet");
  return a;
}

export async function desabonnerNavigateur(): Promise<string | null> {
  const sub = await abonnementBrut();
  if (!sub) return null;
  await sub.unsubscribe();
  return sub.endpoint;
}

/**
 * Téléphone déjà autorisé : retrouve ou recrée l'abonnement sans rien demander,
 * pour qu'un abonnement expiré se répare tout seul à l'ouverture de l'application.
 */
export async function abonnementSiAutorise(): Promise<AbonnementPush | null> {
  if (window.top !== window.self) return null;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return null;
  if (Notification.permission !== "granted") return null;
  const reg = await navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: versUint8(VAPID_PUBLIC_KEY) }));
  return versAbonnement(sub);
}
