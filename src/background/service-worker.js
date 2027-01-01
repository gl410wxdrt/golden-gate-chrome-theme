import { DEFAULT_CONFIG } from "../shared/tokens.js";
import { getConfig, setDomainOverride, updateConfig } from "../shared/storage.js";

async function broadcastConfig(config) {
  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(
    tabs
      .filter((tab) => typeof tab.id === "number")
      .map((tab) =>
        chrome.tabs.sendMessage(tab.id, {
          type: "GG_CONFIG_UPDATED",
          payload: config,
        })
      )
  );
}

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.sync.get(Object.keys(DEFAULT_CONFIG));
  const merged = {
    ...DEFAULT_CONFIG,
    ...existing,
    disabledDomains: Array.isArray(existing.disabledDomains)
      ? existing.disabledDomains
      : [],
  };
  await chrome.storage.sync.set(merged);
});

chrome.storage.onChanged.addListener(async (_changes, areaName) => {
  if (areaName !== "sync") return;
  const config = await getConfig();
  await broadcastConfig(config);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== "string") {
    return false;
  }

  (async () => {
    try {
      switch (message.type) {
        case "GG_GET_CONFIG": {
          const config = await getConfig();
          sendResponse({ ok: true, config });
          break;
        }
        case "GG_UPDATE_CONFIG": {
          const config = await updateConfig(message.payload ?? {});
          sendResponse({ ok: true, config });
          break;
        }
        case "GG_SET_DOMAIN_OVERRIDE": {
          const { hostname, disabled } = message.payload ?? {};
          const config = await setDomainOverride(hostname, Boolean(disabled));
          sendResponse({ ok: true, config });
          break;
        }
        default: {
          sendResponse({ ok: false, error: `Unknown message type: ${message.type}` });
        }
      }
    } catch (error) {
      sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  })();

  return true;
});
